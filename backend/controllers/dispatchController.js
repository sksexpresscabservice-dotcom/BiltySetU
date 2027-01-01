const db = require("../config/db");
const crypto = require("crypto");

// Generate unique Dispatch Number
const generateDispatchNumber = () => {
    return "DSP" + Date.now() + crypto.randomBytes(3).toString("hex").toUpperCase();
};

// Check employee access to dispatch
const checkDispatchAccess = (dispatch, user) => {
    if (user.role === "admin") {
        return true;
    }

    if (user.role === "employee") {
        return Number(dispatch.from_branch_id) === Number(user.branchId);
    }

    return false;
};

// CREATE DISPATCH
const createDispatch = async (req, res) => {
    const connection = await db.getConnection();

    try {
        console.log("LOGIN USER DATA:", req.user);

        const {
            from_branch_id,
            to_branch_id,
            transport_mode,
            vehicle_number,
            driver_name,
            driver_phone,
            expected_arrival,
            booking_ids,
            remarks
        } = req.body;

        if (!to_branch_id || !Array.isArray(booking_ids) || booking_ids.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Destination branch and at least one booking are required."
            });
        }

        const fromBranchId = req.user.role === "employee"
            ? req.user.branchId
            : from_branch_id;

        if (!fromBranchId) {
            return res.status(400).json({
                success: false,
                message: "Origin branch is required."
            });
        }

        if (Number(fromBranchId) === Number(to_branch_id)) {
            return res.status(400).json({
                success: false,
                message: "Origin and destination branches cannot be same."
            });
        }

        const uniqueBookingIds = [...new Set(booking_ids.map(Number))];

        if (
            uniqueBookingIds.some(id => !Number.isInteger(id) || id <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking IDs."
            });
        }

        await connection.beginTransaction();

        const [branches] = await connection.query(
            `SELECT branch_id
             FROM branches
             WHERE branch_id IN (?, ?)`,
            [fromBranchId, to_branch_id]
        );

        if (branches.length !== 2) {
            throw new Error("Invalid origin or destination branch.");
        }

        const placeholders = uniqueBookingIds.map(() => "?").join(",");

        const [bookings] = await connection.query(
            `SELECT booking_id, origin_branch_id, destination_branch_id,
                    booking_status
             FROM bookings
             WHERE booking_id IN (${placeholders})
             FOR UPDATE`,
            uniqueBookingIds
        );

        if (bookings.length !== uniqueBookingIds.length) {
            throw new Error("One or more bookings were not found.");
        }

        for (const booking of bookings) {
            if (Number(booking.origin_branch_id) !== Number(fromBranchId)) {
                throw new Error(
                    `Booking ${booking.booking_id} does not belong to the origin branch.`
                );
            }

            if (Number(booking.destination_branch_id) !== Number(to_branch_id)) {
                throw new Error(
                    `Booking ${booking.booking_id} has a different destination branch.`
                );
            }

            if (booking.booking_status !== "booked") {
                throw new Error(
                    `Booking ${booking.booking_id} is not available for dispatch.`
                );
            }

            const [existing] = await connection.query(
                `SELECT di.dispatch_item_id
                 FROM dispatch_items di
                 INNER JOIN dispatch d ON d.dispatch_id = di.dispatch_id
                 WHERE di.booking_id = ?
                 AND d.dispatch_status NOT IN ('received', 'cancelled')
                 LIMIT 1`,
                [booking.booking_id]
            );

            if (existing.length > 0) {
                throw new Error(
                    `Booking ${booking.booking_id} is already in an active dispatch.`
                );
            }
        }

        console.log("LOGIN USER DATA:", req.user);
        const dispatchNumber = generateDispatchNumber();

        const [dispatchResult] = await connection.query(
            `INSERT INTO dispatch
            (
                dispatch_number,
                from_branch_id,
                to_branch_id,
                transport_mode,
                vehicle_number,
                driver_name,
                driver_phone,
                dispatch_status,
                dispatched_by_employee_id,
                dispatched_by_admin_id,
                expected_arrival,
                remarks
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 'prepared', ?, ?, ?, ?)`,
            [
                dispatchNumber,
                fromBranchId,
                to_branch_id,
                transport_mode || "road",
                vehicle_number || null,
                driver_name || null,
                driver_phone || null,
                req.user.role === "employee" ? req.user.userId : null,
                req.user.role === "admin" ? req.user.userId : null,
                expected_arrival || null,
                remarks || null
            ]
        );

        const dispatchId = dispatchResult.insertId;

        for (const bookingId of uniqueBookingIds) {
            await connection.query(
                `INSERT INTO dispatch_items
                (dispatch_id, booking_id, item_status)
                VALUES (?, ?, 'added')`,
                [dispatchId, bookingId]
            );
        }

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Dispatch created successfully.",
            dispatch: {
                dispatch_id: dispatchId,
                dispatch_number: dispatchNumber,
                from_branch_id: fromBranchId,
                to_branch_id,
                dispatch_status: "prepared",
                total_bookings: uniqueBookingIds.length
            }
        });

    } catch (error) {
        await connection.rollback();

        return res.status(400).json({
            success: false,
            message: error.message
        });

    } finally {
        connection.release();
    }
};


// GET ALL DISPATCHES
const getAllDispatches = async (req, res) => {
    try {
        let query = `
            SELECT
                d.*,
                fb.branch_name AS from_branch_name,
                tb.branch_name AS to_branch_name,
                COUNT(di.dispatch_item_id) AS total_bookings
            FROM dispatch d
            LEFT JOIN branches fb ON fb.branch_id = d.from_branch_id
            LEFT JOIN branches tb ON tb.branch_id = d.to_branch_id
            LEFT JOIN dispatch_items di ON di.dispatch_id = d.dispatch_id
        `;

        const params = [];

        if (req.user.role === "employee") {
            query += " WHERE d.from_branch_id = ?";
            params.push(req.user.branchId);
        }

        query += `
            GROUP BY d.dispatch_id
            ORDER BY d.created_at DESC
        `;

        const [dispatches] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            total: dispatches.length,
            dispatches
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// GET DISPATCH BY ID
const getDispatchById = async (req, res) => {
    try {
        const [dispatches] = await db.query(
            `SELECT
                d.*,
                fb.branch_name AS from_branch_name,
                tb.branch_name AS to_branch_name
             FROM dispatch d
             LEFT JOIN branches fb ON fb.branch_id = d.from_branch_id
             LEFT JOIN branches tb ON tb.branch_id = d.to_branch_id
             WHERE d.dispatch_id = ?`,
            [req.params.id]
        );

        if (dispatches.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Dispatch not found."
            });
        }

        const dispatch = dispatches[0];

        if (!checkDispatchAccess(dispatch, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to this dispatch."
            });
        }

        const [items] = await db.query(
            `SELECT
                di.*,
                b.booking_number,
                b.sender_name,
                b.sender_phone,
                b.total_charges,
                b.payment_terms
             FROM dispatch_items di
             INNER JOIN bookings b ON b.booking_id = di.booking_id
             WHERE di.dispatch_id = ?
             ORDER BY di.dispatch_item_id ASC`,
            [req.params.id]
        );

        return res.status(200).json({
            success: true,
            dispatch,
            items
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// ADD BOOKING TO DISPATCH
const addBookingToDispatch = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const { booking_id } = req.body;

        if (!booking_id || !Number.isInteger(Number(booking_id)) || Number(booking_id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid booking_id is required."
            });
        }

        await connection.beginTransaction();

        const [dispatches] = await connection.query(
            `SELECT *
             FROM dispatch
             WHERE dispatch_id = ?
             FOR UPDATE`,
            [req.params.id]
        );

        if (dispatches.length === 0) {
            throw new Error("Dispatch not found.");
        }

        const dispatch = dispatches[0];

        if (!checkDispatchAccess(dispatch, req.user)) {
            throw new Error("You do not have access to this dispatch.");
        }

        if (dispatch.dispatch_status !== "prepared") {
            throw new Error("Bookings can only be added to prepared dispatches.");
        }

        const [bookings] = await connection.query(
            `SELECT *
             FROM bookings
             WHERE booking_id = ?
             FOR UPDATE`,
            [booking_id]
        );

        if (bookings.length === 0) {
            throw new Error("Booking not found.");
        }

        const booking = bookings[0];

        if (
            Number(booking.origin_branch_id) !== Number(dispatch.from_branch_id) ||
            Number(booking.destination_branch_id) !== Number(dispatch.to_branch_id) ||
            booking.booking_status !== "booked"
        ) {
            throw new Error("Booking does not match this dispatch route or is unavailable.");
        }

        const [existing] = await connection.query(
            `SELECT di.dispatch_item_id
             FROM dispatch_items di
             INNER JOIN dispatch d ON d.dispatch_id = di.dispatch_id
             WHERE di.booking_id = ?
             AND d.dispatch_status NOT IN ('received', 'cancelled')
             LIMIT 1`,
            [booking_id]
        );

        if (existing.length > 0) {
            throw new Error("Booking is already in an active dispatch.");
        }

        await connection.query(
            `INSERT INTO dispatch_items
             (dispatch_id, booking_id, item_status)
             VALUES (?, ?, 'added')`,
            [req.params.id, booking_id]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Booking added to dispatch successfully."
        });

    } catch (error) {
        await connection.rollback();

        return res.status(400).json({
            success: false,
            message: error.message
        });

    } finally {
        connection.release();
    }
};


// UPDATE DISPATCH STATUS
const updateDispatchStatus = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const { dispatch_status } = req.body;

        const allowedStatuses = [
            "prepared",
            "dispatched",
            "in_transit",
            "received",
            "cancelled"
        ];

        if (!allowedStatuses.includes(dispatch_status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid dispatch status."
            });
        }

        await connection.beginTransaction();

        const [dispatches] = await connection.query(
            `SELECT *
             FROM dispatch
             WHERE dispatch_id = ?
             FOR UPDATE`,
            [req.params.id]
        );

        if (dispatches.length === 0) {
            throw new Error("Dispatch not found.");
        }

        const dispatch = dispatches[0];

        if (!checkDispatchAccess(dispatch, req.user)) {
            throw new Error("You do not have access to this dispatch.");
        }

        if (dispatch.dispatch_status === "cancelled" || dispatch.dispatch_status === "received") {
            throw new Error("This dispatch can no longer be updated.");
        }

        if (dispatch_status === "dispatched" || dispatch_status === "in_transit" || dispatch_status === "received") {
            if (dispatch.dispatch_status === "prepared" && dispatch_status !== "dispatched") {
                throw new Error("Dispatch must be marked dispatched first.");
            }
        }

        const dispatchedAt = dispatch_status === "dispatched"
            ? new Date()
            : dispatch.dispatched_at;

        await connection.query(
            `UPDATE dispatch
             SET dispatch_status = ?, dispatched_at = ?
             WHERE dispatch_id = ?`,
            [dispatch_status, dispatchedAt, req.params.id]
        );

        let itemStatus = null;

        if (dispatch_status === "dispatched" || dispatch_status === "in_transit") {
            itemStatus = "dispatched";
        } else if (dispatch_status === "received") {
            itemStatus = "received";
        }

        if (itemStatus) {
            await connection.query(
                `UPDATE dispatch_items
                 SET item_status = ?
                 WHERE dispatch_id = ?`,
                [itemStatus, req.params.id]
            );
        }
// INSERT TRACKING HISTORY
if (
    ["dispatched", "in_transit"].includes(dispatch_status) &&
    dispatch.dispatch_status !== dispatch_status
) {
    const trackingStatusMap = {
        dispatched: "dispatched",
        in_transit: "in_transit",
        received: "received_at_branch"
    };

    const trackingBranchId =
        dispatch_status === "dispatched"
            ? dispatch.from_branch_id
            : dispatch_status === "received"
                ? dispatch.to_branch_id
                : null;

    const [dispatchItems] = await connection.query(
        `SELECT booking_id
         FROM dispatch_items
         WHERE dispatch_id = ?`,
        [req.params.id]
    );

    for (const item of dispatchItems) {
        await connection.query(
            `INSERT INTO tracking (
                booking_id,
                branch_id,
                dispatch_id,
                tracking_status,
                tracking_note,
                updated_by_employee_id,
                updated_by_admin_id
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                item.booking_id,
                trackingBranchId,
                req.params.id,
                trackingStatusMap[dispatch_status],
                "Dispatch status updated to " + dispatch_status,
                req.user.role === "employee" ? req.user.userId : null,
                req.user.role === "admin" ? req.user.userId : null
            ]
        );
    }
}

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: "Dispatch status updated successfully.",
            dispatch_status
        });

    } catch (error) {
        await connection.rollback();

        return res.status(400).json({
            success: false,
            message: error.message
        });

    } finally {
        connection.release();
    }
};


// CANCEL DISPATCH
const cancelDispatch = async (req, res) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [dispatches] = await connection.query(
            `SELECT *
             FROM dispatch
             WHERE dispatch_id = ?
             FOR UPDATE`,
            [req.params.id]
        );

        if (dispatches.length === 0) {
            throw new Error("Dispatch not found.");
        }

        const dispatch = dispatches[0];

        if (!checkDispatchAccess(dispatch, req.user)) {
            throw new Error("You do not have access to this dispatch.");
        }

        if (dispatch.dispatch_status !== "prepared") {
            throw new Error("Only prepared dispatches can be cancelled.");
        }

        await connection.query(
            `UPDATE dispatch
             SET dispatch_status = 'cancelled'
             WHERE dispatch_id = ?`,
            [req.params.id]
        );

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: "Dispatch cancelled successfully."
        });

    } catch (error) {
        await connection.rollback();

        return res.status(400).json({
            success: false,
            message: error.message
        });

    } finally {
        connection.release();
    }
};


// GET DISPATCH BOOKINGS
const getDispatchBookings = async (req, res) => {
    try {
        const [dispatches] = await db.query(
            `SELECT *
             FROM dispatch
             WHERE dispatch_id = ?`,
            [req.params.id]
        );

        if (dispatches.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Dispatch not found."
            });
        }

        if (!checkDispatchAccess(dispatches[0], req.user)) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to this dispatch."
            });
        }

        const [items] = await db.query(
            `SELECT
                di.*,
                b.booking_number,
                b.sender_name,
                b.sender_phone,
                b.total_charges
             FROM dispatch_items di
             INNER JOIN bookings b ON b.booking_id = di.booking_id
             WHERE di.dispatch_id = ?
             ORDER BY di.dispatch_item_id ASC`,
            [req.params.id]
        );

        return res.status(200).json({
            success: true,
            total: items.length,
            bookings: items
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


module.exports = {
    createDispatch,
    getAllDispatches,
    getDispatchById,
    addBookingToDispatch,
    updateDispatchStatus,
    cancelDispatch,
    getDispatchBookings
};