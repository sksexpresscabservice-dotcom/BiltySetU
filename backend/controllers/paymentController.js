const db = require("../config/db");

// CHECK BOOKING ACCESS
const checkBookingAccess = (booking, user) => {
    if (user.role === "admin") {
        return true;
    }

    return (
        user.role === "employee" &&
        Number(booking.origin_branch_id) === Number(user.branchId)
    );
};

// 1. CREATE CASH PAYMENT
const createPayment = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const { booking_id, amount, remarks } = req.body;

        if (!booking_id || amount === undefined) {
            return res.status(400).json({
                success: false,
                message: "Booking ID and amount are required"
            });
        }

        const paymentAmount = Number(amount);

        if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Payment amount must be greater than zero"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // FIND AND LOCK BOOKING
        const [bookings] = await connection.query(
            `SELECT *
             FROM bookings
             WHERE booking_id = ?
             FOR UPDATE`,
            [booking_id]
        );

        if (bookings.length === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];

        if (!checkBookingAccess(booking, req.user)) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this booking"
            });
        }

        if (booking.booking_status !== "booked") {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Payment cannot be collected for this booking"
            });
        }

        // GET PREVIOUS SUCCESSFUL PAYMENTS
        const [previousPayments] = await connection.query(
            `SELECT COALESCE(SUM(amount), 0) AS total_paid
             FROM payments
             WHERE booking_id = ?
             AND payment_status = 'successful'`,
            [booking_id]
        );

        const alreadyPaid = Number(previousPayments[0].total_paid);
        const totalCharges = Number(booking.total_charges);
        const balance = totalCharges - alreadyPaid;

        if (paymentAmount > balance) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Payment amount cannot exceed remaining balance",
                remaining_balance: balance
            });
        }

        // COLLECTOR DETAILS
        const employeeId =
            req.user.role === "employee" ? req.user.userId : null;

        const adminId =
            req.user.role === "admin" ? req.user.userId : null;

        // INSERT CASH PAYMENT
        const [paymentResult] = await connection.query(
            `INSERT INTO payments (
                booking_id,
                amount,
                payment_method,
                payment_status,
                collected_by_employee_id,
                collected_by_admin_id,
                remarks
            )
            VALUES (?, ?, 'cash', 'successful', ?, ?, ?)`,
            [
                booking_id,
                paymentAmount,
                employeeId,
                adminId,
                remarks ? remarks.trim() : null
            ]
        );

        const newTotalPaid = alreadyPaid + paymentAmount;

        let bookingPaymentStatus = "partial";

        if (newTotalPaid >= totalCharges) {
            bookingPaymentStatus = "paid";
        }

        if (totalCharges === 0) {
            bookingPaymentStatus = "paid";
        }

        // UPDATE BOOKING PAYMENT STATUS
        await connection.query(
            `UPDATE bookings
             SET payment_status = ?
             WHERE booking_id = ?`,
            [bookingPaymentStatus, booking_id]
        );

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Cash payment recorded successfully",
            payment_id: paymentResult.insertId,
            booking_id: Number(booking_id),
            payment_amount: paymentAmount,
            total_paid: newTotalPaid,
            remaining_balance: Math.max(0, totalCharges - newTotalPaid),
            payment_status: bookingPaymentStatus
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Create Payment Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to record payment"
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// 2. GET ALL PAYMENTS
const getAllPayments = async (req, res) => {
    try {
        let query = `
            SELECT
                p.*,
                b.booking_number,
                b.origin_branch_id,
                b.destination_branch_id,
                b.total_charges
            FROM payments p
            INNER JOIN bookings b
                ON p.booking_id = b.booking_id
        `;

        const params = [];

        if (req.user.role === "employee") {
            query += " WHERE b.origin_branch_id = ?";
            params.push(req.user.branchId);
        }

        query += " ORDER BY p.payment_id DESC";

        const [payments] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            total: payments.length,
            payments
        });

    } catch (error) {
        console.error("Get All Payments Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch payments"
        });
    }
};


// 3. GET PAYMENT BY ID
const getPaymentById = async (req, res) => {
    try {
        const paymentId = req.params.id;

        const [payments] = await db.query(
            `SELECT
                p.*,
                b.booking_number,
                b.origin_branch_id,
                b.destination_branch_id,
                b.total_charges
             FROM payments p
             INNER JOIN bookings b
                ON p.booking_id = b.booking_id
             WHERE p.payment_id = ?
             LIMIT 1`,
            [paymentId]
        );

        if (payments.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        const payment = payments[0];

        if (!checkBookingAccess(payment, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this payment"
            });
        }

        return res.status(200).json({
            success: true,
            payment
        });

    } catch (error) {
        console.error("Get Payment By ID Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch payment"
        });
    }
};


// 4. GET PAYMENTS BY BOOKING ID
const getPaymentsByBooking = async (req, res) => {
    try {
        const bookingId = req.params.bookingId;

        const [bookings] = await db.query(
            `SELECT *
             FROM bookings
             WHERE booking_id = ?
             LIMIT 1`,
            [bookingId]
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        if (!checkBookingAccess(bookings[0], req.user)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this booking"
            });
        }

        const [payments] = await db.query(
            `SELECT *
             FROM payments
             WHERE booking_id = ?
             ORDER BY payment_id DESC`,
            [bookingId]
        );

        return res.status(200).json({
            success: true,
            booking_id: Number(bookingId),
            total: payments.length,
            payments
        });

    } catch (error) {
        console.error("Get Payments By Booking Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch booking payments"
        });
    }
};


module.exports = {
    createPayment,
    getAllPayments,
    getPaymentById,
    getPaymentsByBooking
};