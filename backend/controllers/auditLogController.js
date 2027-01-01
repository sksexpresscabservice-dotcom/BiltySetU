const db = require("../config/db");

// 1. RECORD AUDIT LOG
const recordAuditLog = async ({
    user,
    action,
    entityType,
    entityId = null,
    oldData = null,
    newData = null,
    ipAddress = null
}) => {
    try {
        if (!user || !["admin", "employee"].includes(user.role)) {
            throw new Error("Invalid audit log user");
        }

        if (!action || !entityType) {
            throw new Error("Action and entity type are required");
        }

        const adminId =
            user.role === "admin" ? user.userId : null;

        const employeeId =
            user.role === "employee" ? user.userId : null;

        await db.query(
            `INSERT INTO audit_logs
            (
                actor_type,
                admin_id,
                employee_id,
                action,
                entity_type,
                entity_id,
                old_data,
                new_data,
                ip_address
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                user.role,
                adminId,
                employeeId,
                action,
                entityType,
                entityId,
                oldData ? JSON.stringify(oldData) : null,
                newData ? JSON.stringify(newData) : null,
                ipAddress
            ]
        );

        return true;

    } catch (error) {
        console.error("Record Audit Log Error:", error.message);
        return false;
    }
};

// 2. GET ALL AUDIT LOGS (ADMIN ONLY)
const getAllAuditLogs = async (req, res) => {
    try {
        const {
            action,
            entity_type,
            start_date,
            end_date
        } = req.query;

        const isValidDate = (date) => {
            if (!date) return true;

            return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
                !isNaN(Date.parse(date)) &&
                new Date(date).toISOString().slice(0, 10) === date;
        };

        if (!isValidDate(start_date) || !isValidDate(end_date)) {
            return res.status(400).json({
                success: false,
                message: "Invalid date format. Use YYYY-MM-DD"
            });
        }

        if (start_date && end_date && start_date > end_date) {
            return res.status(400).json({
                success: false,
                message: "Start date cannot be after end date"
            });
        }

        let query = `
            SELECT
                al.*,
                a.admin_name,
                e.employee_name
            FROM audit_logs al
            LEFT JOIN admins a
                ON al.admin_id = a.admin_id
            LEFT JOIN employees e
                ON al.employee_id = e.employee_id
            WHERE 1 = 1
        `;

        const params = [];

        if (action) {
            query += " AND al.action = ?";
            params.push(action);
        }

        if (entity_type) {
            query += " AND al.entity_type = ?";
            params.push(entity_type);
        }

        if (start_date) {
            query += " AND al.created_at >= ?";
            params.push(start_date + " 00:00:00");
        }

        if (end_date) {
            query += " AND al.created_at < DATE_ADD(?, INTERVAL 1 DAY)";
            params.push(end_date);
        }

        query += " ORDER BY al.created_at DESC";

        const [rows] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            report: "Audit Logs",
            total: rows.length,
            audit_logs: rows
        });

    } catch (error) {
        console.error("Get Audit Logs Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch audit logs"
        });
    }
};

// 3. GET AUDIT LOG BY ID (ADMIN ONLY)
const getAuditLogById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid audit log ID"
            });
        }

        const [rows] = await db.query(
            `SELECT
                al.*,
                a.admin_name,
                e.employee_name
             FROM audit_logs al
             LEFT JOIN admins a
                ON al.admin_id = a.admin_id
             LEFT JOIN employees e
                ON al.employee_id = e.employee_id
             WHERE al.audit_id = ?`,
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Audit log not found"
            });
        }

        return res.status(200).json({
            success: true,
            audit_log: rows[0]
        });

    } catch (error) {
        console.error("Get Audit Log Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch audit log"
        });
    }
};

module.exports = {
    recordAuditLog,
    getAllAuditLogs,
    getAuditLogById
};