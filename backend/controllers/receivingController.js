const db = require("../config/db");
const crypto = require("crypto");

// GENERATE RECEIVING NUMBER
const generateReceivingNumber = () => {
    return "RCV" + Date.now() + crypto.randomBytes(3).toString("hex").toUpperCase();
};

// CREATE RECEIVING
const createReceiving = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const { dispatch_id, remarks } = req.body;

        if (!dispatch_id || !Number.isInteger(Number(dispatch_id)) || Number(dispatch_id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid dispatch_id is required."
            });
        }

        await connection.beginTransaction();

        const [dispatches] = await connection.query(
            `SELECT *
             FROM dispatch
             WHERE dispatch_id = ?
             FOR UPDATE`,
            [dispatch_id]
        );

        if (dispatches.length === 0) {
            throw new Error("Dispatch not found.");
        }

        const dispatch = dispatches[0];

        if (dispatch.dispatch_status !== "dispatched" &&
            dispatch.dispatch_status !== "in_transit") {
            throw new Error("Only dispatched or in-transit dispatches can be received.");
        }

        if (
            req.user.role === "employee" &&
            Number(dispatch.to_branch_id) !== Number(req.user.branchId)
        ) {
            throw new Error("You can only receive dispatches at your own branch.");
        }

        const [existingReceiving] = await connection.query(
            `SELECT receiving_id
             FROM receiving
             WHERE dispatch_id = ?`,
            [dispatch_id]
        );

        if (existingReceiving.length > 0) {
            throw new Error("Receiving already exists for this dispatch.");
        }

        const [dispatchItems] = await connection.query(
            `SELECT booking_id
             FROM dispatch_items
             WHERE dispatch_id = ?`,
            [dispatch_id]
        );

        if (dispatchItems.length === 0) {
            throw new Error("No bookings found in this dispatch.");
        }

        const receivingNumber = generateReceivingNumber();

        const [receivingResult] = await connection.query(
            `INSERT INTO receiving
            (
                receiving_number,
                dispatch_id,
                received_by_employee_id,
                received_by_admin_id,
                receiving_status,
                remarks
            )
            VALUES (?, ?, ?, ?, 'received', ?)`,
            [
                receivingNumber,
                dispatch_id,
                req.user.role === "employee" ? req.user.userId : null,
                req.user.role === "admin" ? req.user.userId : null,
                remarks || null
            ]
        );

        const receivingId = receivingResult.insertId;

        // INSERT RECEIVING TRACKING HISTORY
for (const item of dispatchItems) {
    const [existingTracking] = await connection.query(
        `SELECT tracking_id
         FROM tracking
         WHERE booking_id = ?
           AND dispatch_id = ?
           AND tracking_status = 'received_at_branch'
         LIMIT 1`,
        [item.booking_id, dispatch_id]
    );

    if (existingTracking.length === 0) {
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
            VALUES (?, ?, ?, 'received_at_branch', ?, ?, ?)`,
            [
                item.booking_id,
                dispatch.to_branch_id,
                dispatch_id,
                "Parcel received at destination branch.",
                req.user.role === "employee" ? req.user.userId : null,
                req.user.role === "admin" ? req.user.userId : null
            ]
        );
    }
}

        for (const item of dispatchItems) {
            await connection.query(
                `INSERT INTO receiving_items
                (receiving_id, booking_id, remarks)
                VALUES (?, ?, ?)`,
                [
                    receivingId,
                    item.booking_id,
                    null
                ]
            );
        }

        await connection.query(
            `UPDATE dispatch
             SET dispatch_status = 'received'
             WHERE dispatch_id = ?`,
            [dispatch_id]
        );

        await connection.query(
            `UPDATE dispatch_items
             SET item_status = 'received'
             WHERE dispatch_id = ?`,
            [dispatch_id]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Receiving created successfully.",
            receiving: {
                receiving_id: receivingId,
                receiving_number: receivingNumber,
                dispatch_id: Number(dispatch_id),
                total_bookings: dispatchItems.length,
                receiving_status: "received"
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

// GET ALL RECEIVINGS
const getAllReceivings = async (req, res) => {
    try {
        let query = `
            SELECT
                r.*,
                d.dispatch_number,
                d.from_branch_id,
                d.to_branch_id,
                fb.branch_name AS from_branch_name,
                tb.branch_name AS to_branch_name
            FROM receiving r
            INNER JOIN dispatch d
                ON d.dispatch_id = r.dispatch_id
            LEFT JOIN branches fb
                ON fb.branch_id = d.from_branch_id
            LEFT JOIN branches tb
                ON tb.branch_id = d.to_branch_id
        `;

        const params = [];

        if (req.user.role === "employee") {
            query += " WHERE d.to_branch_id = ?";
            params.push(req.user.branchId);
        }

        query += " ORDER BY r.received_at DESC";

        const [receivings] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            total: receivings.length,
            receivings
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// GET RECEIVING BY ID
const getReceivingById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid receiving ID is required."
            });
        }

        let query = `
            SELECT
                r.*,
                d.dispatch_number,
                d.from_branch_id,
                d.to_branch_id,
                fb.branch_name AS from_branch_name,
                tb.branch_name AS to_branch_name
            FROM receiving r
            INNER JOIN dispatch d
                ON d.dispatch_id = r.dispatch_id
            LEFT JOIN branches fb
                ON fb.branch_id = d.from_branch_id
            LEFT JOIN branches tb
                ON tb.branch_id = d.to_branch_id
            WHERE r.receiving_id = ?
        `;

        const params = [id];

        if (req.user.role === "employee") {
            query += " AND d.to_branch_id = ?";
            params.push(req.user.branchId);
        }

        const [receivings] = await db.query(query, params);

        if (receivings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Receiving not found."
            });
        }

        return res.status(200).json({
            success: true,
            receiving: receivings[0]
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// GET RECEIVING ITEMS
const getReceivingItems = async (req, res) => {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid receiving ID is required."
            });
        }

        const [receivings] = await db.query(
            `SELECT r.receiving_id, d.to_branch_id
             FROM receiving r
             INNER JOIN dispatch d
                ON d.dispatch_id = r.dispatch_id
             WHERE r.receiving_id = ?`,
            [id]
        );

        if (
            receivings.length === 0 ||
            (req.user.role === "employee" &&
             Number(receivings[0].to_branch_id) !== Number(req.user.branchId))
        ) {
            return res.status(404).json({
                success: false,
                message: "Receiving not found."
            });
        }

        const [items] = await db.query(
            `SELECT
                ri.receiving_item_id,
                ri.receiving_id,
                ri.booking_id,
                ri.remarks,
                ri.created_at,
                b.booking_number
             FROM receiving_items ri
             INNER JOIN bookings b
                ON b.booking_id = ri.booking_id
             WHERE ri.receiving_id = ?
             ORDER BY ri.receiving_item_id ASC`,
            [id]
        );

        return res.status(200).json({
            success: true,
            total: items.length,
            items
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
module.exports = {
    createReceiving,
    getAllReceivings,
    getReceivingById,
    getReceivingItems
};