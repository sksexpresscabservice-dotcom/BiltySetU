const db = require("../config/db");
const crypto = require("crypto");
const { recordAuditLog } = require("./auditLogController");

// ALLOWED CONSIGNMENT TYPES
const ALLOWED_CONSIGNMENT_TYPES = ["Bag", "Box", "FTL", "Nag"];

// GENERATE UNIQUE BOOKING NUMBER
const generateBookingNumber = () => {
    return "BS" + Date.now() +
        crypto.randomBytes(3).toString("hex").toUpperCase();
};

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

// NORMALIZE CONSIGNMENT TYPE
const getConsignmentType = (item) => {
    const type = item.consignment_type ?? item.item_description;

    if (typeof type !== "string") {
        return null;
    }

    const normalized = type.trim().toLowerCase();

    const matchedType = ALLOWED_CONSIGNMENT_TYPES.find(
        allowed => allowed.toLowerCase() === normalized
    );

    return matchedType || null;
};


// 1. CREATE NEW BOOKING
const createBooking = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const {
            origin_branch_id,
            destination_branch_id,
            sender_name,
            sender_phone,
            sender_address,
            receiver_name,
            receiver_phone,
            receiver_address,
            total_charges,
            hamali,
            payment_terms,
            remarks,
            items
        } = req.body;

        if (
            !origin_branch_id ||
            !destination_branch_id ||
            !sender_name ||
            !sender_phone ||
            !sender_address ||
            !Array.isArray(items) ||
            items.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required booking details and consignment items"
            });
        }

        if (
            Number(origin_branch_id) === Number(destination_branch_id)
        ) {
            return res.status(400).json({
                success: false,
                message: "Origin and destination branches must be different"
            });
        }

      if (
    payment_terms &&
    !["paid", "to_pay", "to_be_billed"].includes(payment_terms)
) {
    return res.status(400).json({
        success: false,
        message: "Payment terms must be paid, to_pay or to_be_billed"
    });
}

        const charges = Number(total_charges ?? 0);

        if (!Number.isFinite(charges) || charges < 0) {
            return res.status(400).json({
                success: false,
                message: "Total charges must be a valid non-negative amount"
            });
        }
        const hamaliAmount = Number(hamali ?? 0);

if (!Number.isFinite(hamaliAmount) || hamaliAmount < 0) {
    return res.status(400).json({
        success: false,
        message: "Hamali must be a valid non-negative amount"
    });
}

// VALIDATE ALL CONSIGNMENT ITEMS
const consignmentItems = [];

for (const item of items) {
    const consignmentType = getConsignmentType(item);

    const quantity = Number(item.quantity);
    const rate = Number(item.rate);
    const declaredValue = Number(item.declared_value ?? 0);

    if (!consignmentType) {
        return res.status(400).json({
            success: false,
            message: "Consignment Type must be Bag, Box, FTL or Nag"
        });
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({
            success: false,
            message: "Quantity must be a positive whole number"
        });
    }

    if (!Number.isFinite(rate) || rate < 0) {
        return res.status(400).json({
            success: false,
            message: "Rate must be a valid non-negative amount"
        });
    }

    if (!Number.isFinite(declaredValue) || declaredValue < 0) {
        return res.status(400).json({
            success: false,
            message: "Declared Value must be a valid non-negative amount"
        });
    }

    const amount = (quantity * rate) + hamaliAmount;

    consignmentItems.push({
        consignmentType,
        quantity,
        rate,
        declaredValue,
        amount
    });
}

        // EMPLOYEE CAN BOOK ONLY FROM OWN BRANCH
        if (
            req.user.role === "employee" &&
            Number(origin_branch_id) !== Number(req.user.branchId)
        ) {
            return res.status(403).json({
                success: false,
                message: "You can only create bookings from your assigned branch"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // CHECK BOTH BRANCHES
        const [branches] = await connection.query(
            `SELECT branch_id, status
             FROM branches
             WHERE branch_id IN (?, ?)
             FOR UPDATE`,
            [origin_branch_id, destination_branch_id]
        );

        if (
            branches.length !== 2 ||
            branches.some(branch => branch.status !== "active")
        ) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Both origin and destination branches must exist and be active"
            });
        }

        const bookingNumber = generateBookingNumber();

        const bookedByEmployee =
            req.user.role === "employee" ? req.user.userId : null;

        const bookedByAdmin =
            req.user.role === "admin" ? req.user.userId : null;

        // INSERT BOOKING
        const [bookingResult] = await connection.query(
            `INSERT INTO bookings (
                booking_number,
                origin_branch_id,
                destination_branch_id,
                booked_by_employee_id,
                booked_by_admin_id,
                sender_name,
                sender_phone,
                sender_address,
                receiver_name,
                receiver_phone,
                receiver_address,
                total_charges,
                hamali,
                payment_terms,
                payment_status,
                booking_status,
                remarks
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'booked', ?)`,
            [
                bookingNumber,
                origin_branch_id,
                destination_branch_id,
                bookedByEmployee,
                bookedByAdmin,
                sender_name.trim(),
                sender_phone.trim(),
                sender_address.trim(),
                receiver_name ? receiver_name.trim() : null,
                receiver_phone ? receiver_phone.trim() : null,
                receiver_address ? receiver_address.trim() : null,
                charges,
                hamaliAmount,
                payment_terms || "paid",
                remarks ? remarks.trim() : null
            ]
        );

        const bookingId = bookingResult.insertId;

        // INSERT INITIAL TRACKING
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
    VALUES (?, ?, NULL, 'booked', ?, ?, ?)`,
    [
        bookingId,
        origin_branch_id,
        "Booking created successfully.",
        req.user.role === "employee" ? req.user.userId : null,
        req.user.role === "admin" ? req.user.userId : null
    ]
);

  // INSERT MULTIPLE CONSIGNMENT ITEMS
for (const item of consignmentItems) {
    await connection.query(
        `INSERT INTO booking_items (
            booking_id,
            item_description,
            quantity,
            rate,
            amount,
            weight_kg,
            declared_value,
            packaging_type
        )
        VALUES (?, ?, ?, ?, ?, 0, ?, NULL)`,
        [
            bookingId,
            item.consignmentType,
            item.quantity,
            item.rate,
            item.amount,
            item.declaredValue
        ]
    );
}
        await connection.commit();
        transactionStarted = false;

await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "CREATE",
    entityType: "BOOKING",
    entityId: bookingId,
    newData: {
        booking_number: bookingNumber,
        origin_branch_id,
        destination_branch_id,
        total_charges: charges,
        hamali: hamaliAmount,
        payment_terms: payment_terms || "paid",
        total_consignment_items: consignmentItems.length,
        booking_status: "booked"
    },
    ipAddress: req.ip
});
        return res.status(201).json({
            success: true,
            message: "Booking created successfully",
            booking_id: bookingId,
            booking_number: bookingNumber,
            total_consignment_items: consignmentItems.length,
            consignment_items: consignmentItems
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Create Booking Error:", error.message);
        console.error("Tracking/Booking Error Details:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// 2. GET ALL BOOKINGS
const getAllBookings = async (req, res) => {
    try {
        let query = `
            SELECT
                b.*,
                ob.branch_name AS origin_branch_name,
                db.branch_name AS destination_branch_name
            FROM bookings b
            INNER JOIN branches ob
                ON b.origin_branch_id = ob.branch_id
            INNER JOIN branches db
                ON b.destination_branch_id = db.branch_id
        `;

        const params = [];

        if (req.user.role === "employee") {
            query += " WHERE b.origin_branch_id = ?";
            params.push(req.user.branchId);
        }

        query += " ORDER BY b.booking_id DESC";

        const [bookings] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            total: bookings.length,
            bookings
        });

    } catch (error) {
        console.error("Get Bookings Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch bookings"
        });
    }
};


// 3. GET SINGLE BOOKING
const getBookingById = async (req, res) => {
    try {
        const bookingId = req.params.id;

        const [bookings] = await db.query(
            `SELECT
                b.*,
                ob.branch_name AS origin_branch_name,
                db.branch_name AS destination_branch_name
             FROM bookings b
             INNER JOIN branches ob
                ON b.origin_branch_id = ob.branch_id
             INNER JOIN branches db
                ON b.destination_branch_id = db.branch_id
             WHERE b.booking_id = ?
             LIMIT 1`,
            [bookingId]
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];

        if (!checkBookingAccess(booking, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this booking"
            });
        }

        const [items] = await db.query(
            `SELECT
                item_id,
                booking_id,
                item_description,
                item_description AS consignment_type,
                quantity,
                rate,
                amount,
                created_at
             FROM booking_items
             WHERE booking_id = ?
             ORDER BY item_id ASC`,
            [bookingId]
        );

        return res.status(200).json({
            success: true,
            booking,
            total_consignment_items: items.length,
            items
        });

    } catch (error) {
        console.error("Get Single Booking Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch booking"
        });
    }
};


// 4. UPDATE BOOKING
const updateBooking = async (req, res) => {
    try {
        const bookingId = req.params.id;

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

        const booking = bookings[0];

        if (!checkBookingAccess(booking, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to update this booking"
            });
        }

        if (booking.booking_status !== "booked") {
            return res.status(400).json({
                success: false,
                message: "Only booked records can be updated"
            });
        }

        const allowedFields = [
            "sender_name",
            "sender_phone",
            "sender_address",
            "receiver_name",
            "receiver_phone",
            "receiver_address",
            "total_charges",
            "payment_terms",
            "remarks"
        ];

        const updates = [];
        const values = [];

        for (const field of allowedFields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                updates.push(`${field} = ?`);

                values.push(
                    typeof req.body[field] === "string"
                        ? (req.body[field].trim() || null)
                        : req.body[field]
                );
            }
        }

        if (updates.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid booking details provided for update"
            });
        }

  if (
    req.body.payment_terms !== undefined &&
    !["paid", "to_pay", "to_be_billed"].includes(req.body.payment_terms)
) {
    return res.status(400).json({
        success: false,
        message: "Payment terms must be paid, to_pay or to_be_billed"
    });
}

        if (req.body.total_charges !== undefined) {
            const charges = Number(req.body.total_charges);

            if (!Number.isFinite(charges) || charges < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Total charges must be a valid non-negative amount"
                });
            }
        }

        values.push(bookingId);

        await db.query(
            `UPDATE bookings
             SET ${updates.join(", ")}
             WHERE booking_id = ?`,
            values
        );
const newData = {};

if (req.body.total_charges !== undefined) {
    newData.total_charges = Number(req.body.total_charges);
}

if (req.body.payment_terms !== undefined) {
    newData.payment_terms = req.body.payment_terms;
}

await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "UPDATE",
    entityType: "BOOKING",
    entityId: bookingId,
    oldData: {
        total_charges: booking.total_charges,
        payment_terms: booking.payment_terms,
        booking_status: booking.booking_status
    },
    newData,
    ipAddress: req.ip
});

        return res.status(200).json({
            success: true,
            message: "Booking updated successfully"
        });

    } catch (error) {
        console.error("Update Booking Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update booking"
        });
    }
};


// 5. CANCEL BOOKING
const cancelBooking = async (req, res) => {
    try {
        const bookingId = req.params.id;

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

        const booking = bookings[0];

        if (!checkBookingAccess(booking, req.user)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to cancel this booking"
            });
        }

        if (booking.booking_status !== "booked") {
            return res.status(400).json({
                success: false,
                message: "Only booked records can be cancelled"
            });
        }

        await db.query(
            `UPDATE bookings
             SET booking_status = 'cancelled'
             WHERE booking_id = ?`,
            [bookingId]
        );
        await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "CANCEL",
    entityType: "BOOKING",
    entityId: bookingId,
    oldData: {
        booking_status: booking.booking_status
    },
    newData: {
        booking_status: "cancelled"
    },
    ipAddress: req.ip
});

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully"
        });

    } catch (error) {
        console.error("Cancel Booking Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to cancel booking"
        });
    }
};


module.exports = {
    createBooking,
    getAllBookings,
    getBookingById,
    updateBooking,
    cancelBooking
};