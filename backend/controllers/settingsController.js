const db = require("../config/db");
const { recordAuditLog } = require("./auditLogController");

// ALL SETTINGS FIELDS
const allowedFields = [
    // COMPANY PROFILE
    "company_name",
    "company_logo_path",
    "phone",
    "email",
    "company_gstin",
    "address",
    "city",
    "state",
    "pincode",
    "country",

    // PDF SETTINGS
    "pdf_terms_conditions",
    "pdf_footer_text",
    "authorized_signatory",
    "show_company_name",
    "show_company_address",
    "show_company_phone",
    "show_company_email",

    // BILTY SETTINGS
    "bilty_prefix",
    "starting_bilty_number",
    "automatic_bilty_numbering",
    "bilty_pdf_format",
    "show_bilty_logo",
    "show_bilty_contact",
    "show_gstin_field",
    "show_eway_bill_field",

    // BRANCH SETTINGS
    "head_office_branch_id",
    "default_booking_branch_id",

    // GENERAL SETTINGS
    "date_format",
    "time_zone",
    "currency",
    "default_unit_type",

    // NOTIFICATION SETTINGS
    "notify_new_booking",
    "notify_new_bilty",
    "notify_dispatch",
    "notify_receiving",
    "notify_cash_record"
];

const booleanFields = [
    "show_company_name",
    "show_company_address",
    "show_company_phone",
    "show_company_email",
    "automatic_bilty_numbering",
    "show_bilty_logo",
    "show_bilty_contact",
    "show_gstin_field",
    "show_eway_bill_field",
    "notify_new_booking",
    "notify_new_bilty",
    "notify_dispatch",
    "notify_receiving",
    "notify_cash_record"
];

const integerFields = [
    "starting_bilty_number",
    "head_office_branch_id",
    "default_booking_branch_id"
];

const stringFields = allowedFields.filter(
    field =>
        !booleanFields.includes(field) &&
        !integerFields.includes(field)
);

// GET ALL SETTINGS
const getSettings = async (req, res) => {
    try {
        const [settings] = await db.query(
            "SELECT * FROM settings WHERE setting_id = 1"
        );

        if (settings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Settings not found. Please configure settings first."
            });
        }

        return res.status(200).json({
            success: true,
            settings: settings[0]
        });

    } catch (error) {
        console.error("Get Settings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch settings."
        });
    }
};

// UPDATE ALL SETTINGS
const updateSettings = async (req, res) => {
    try {
        const updates = {};

        for (const field of allowedFields) {
            if (!Object.prototype.hasOwnProperty.call(req.body, field)) {
                continue;
            }

            const value = req.body[field];

            // BOOLEAN VALIDATION
            if (booleanFields.includes(field)) {
                if (![0, 1, true, false, "0", "1"].includes(value)) {
                    return res.status(400).json({
                        success: false,
                        message: `${field} must be 0 or 1.`
                    });
                }

                updates[field] = Number(value);
            }

            // INTEGER VALIDATION
            else if (integerFields.includes(field)) {
                if (value === null && (
                    field === "head_office_branch_id" ||
                    field === "default_booking_branch_id"
                )) {
                    updates[field] = null;
                } else {
                    const number = Number(value);

                    if (!Number.isSafeInteger(number) || number < 1) {
                        return res.status(400).json({
                            success: false,
                            message: `${field} must be a positive integer.`
                        });
                    }

                    updates[field] = number;
                }
            }

            // STRING VALIDATION
            else if (stringFields.includes(field)) {
                if (value !== null && typeof value !== "string") {
                    return res.status(400).json({
                        success: false,
                        message: `${field} must be a string or null.`
                    });
                }

                updates[field] = value === null ? null : value.trim();
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide at least one valid setting to update."
            });
        }

        // EMAIL VALIDATION
        if (
            updates.email &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid company email."
            });
        }

        // GSTIN VALIDATION
        if (
            updates.company_gstin &&
            !/^[0-9A-Z]{15}$/.test(updates.company_gstin)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid 15-character GSTIN."
            });
        }

        // PDF FORMAT VALIDATION
        if (
            updates.bilty_pdf_format &&
            !["A4", "A5", "THERMAL"].includes(
                updates.bilty_pdf_format.toUpperCase()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid Bilty PDF format."
            });
        }

        // STARTING NUMBER VALIDATION
        if (
            updates.starting_bilty_number !== undefined &&
            updates.starting_bilty_number < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Starting Bilty Number must be at least 1."
            });
        }

        // GET OLD SETTINGS
        const [existing] = await db.query(
            "SELECT * FROM settings WHERE setting_id = 1"
        );

        const oldData = existing.length > 0
            ? existing[0]
            : null;

        // UPDATE OR INSERT
        if (oldData) {
            const fields = Object.keys(updates);

            const setClause = fields
                .map(field => `\`${field}\` = ?`)
                .join(", ");

            const values = fields.map(field => updates[field]);

            await db.query(
                `UPDATE settings
                 SET ${setClause}, updated_by_admin_id = ?
                 WHERE setting_id = 1`,
                [...values, req.user.userId]
            );

        } else {
            const fields = Object.keys(updates);

            const columns = [
                "setting_id",
                ...fields,
                "updated_by_admin_id"
            ];

            const values = [
                1,
                ...fields.map(field => updates[field]),
                req.user.userId
            ];

            const placeholders = columns.map(() => "?").join(", ");

            await db.query(
                `INSERT INTO settings (${columns.join(", ")})
                 VALUES (${placeholders})`,
                values
            );
        }

        // GET UPDATED SETTINGS
        const [updated] = await db.query(
            "SELECT * FROM settings WHERE setting_id = 1"
        );

        // AUDIT LOG
        await recordAuditLog({
            user: {
                userId: req.user.userId,
                role: req.user.role
            },
            action: oldData ? "UPDATE" : "CREATE",
            entityType: "SETTINGS",
            entityId: 1,
            oldData,
            newData: updates,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "All settings updated successfully.",
            settings: updated[0]
        });

    } catch (error) {
        console.error("Update Settings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update settings."
        });
    }
};

module.exports = {
    getSettings,
    updateSettings
};