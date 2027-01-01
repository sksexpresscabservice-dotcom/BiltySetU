const db = require("../config/db");

// GET TRACKING HISTORY BY BOOKING ID
const getTrackingByBookingId = async (req, res) => {
    try {
        const { bookingId } = req.params;

        if (
            !Number.isInteger(Number(bookingId)) ||
            Number(bookingId) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid booking ID is required."
            });
        }

        let query = `
            SELECT
                t.tracking_id,
                t.booking_id,
                b.booking_number,
                t.branch_id,
                br.branch_name,
                t.dispatch_id,
                d.dispatch_number,
                t.tracking_status,
                t.tracking_note,
                t.created_at
            FROM tracking t
            INNER JOIN bookings b
                ON b.booking_id = t.booking_id
            LEFT JOIN branches br
                ON br.branch_id = t.branch_id
            LEFT JOIN dispatch d
                ON d.dispatch_id = t.dispatch_id
            WHERE t.booking_id = ?
        `;

        const params = [bookingId];

        if (req.user.role === "employee") {
            query += `
                AND (
                    b.origin_branch_id = ?
                    OR b.destination_branch_id = ?
                )
            `;
            params.push(req.user.branchId, req.user.branchId);
        }

        query += " ORDER BY t.created_at ASC, t.tracking_id ASC";

        const [history] = await db.query(query, params);

        if (history.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No tracking history found for this booking."
            });
        }

        return res.status(200).json({
            success: true,
            booking_id: Number(bookingId),
            booking_number: history[0].booking_number,
            total_updates: history.length,
            current_status: history[history.length - 1].tracking_status,
            tracking_history: history
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// GET TRACKING BY BOOKING NUMBER
const getTrackingByBookingNumber = async (req, res) => {
    try {
        const { bookingNumber } = req.params;

        if (!bookingNumber || !bookingNumber.trim()) {
            return res.status(400).json({
                success: false,
                message: "Valid booking number is required."
            });
        }

        const [bookings] = await db.query(
            `SELECT booking_id
             FROM bookings
             WHERE booking_number = ?`,
            [bookingNumber.trim()]
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        req.params.bookingId = bookings[0].booking_id;

        return getTrackingByBookingId(req, res);

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    getTrackingByBookingId,
    getTrackingByBookingNumber
};