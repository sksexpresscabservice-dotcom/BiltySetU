const db = require("../config/db");

// 1. CREATE NOTIFICATION
const createNotification = async (req, res) => {
    try {
        const { title, message, notification_type, employee_id } = req.body;

        if (!title || !message) {
            return res.status(400).json({
                success: false,
                message: "Title and message are required"
            });
        }

        let adminId = null;
        let employeeId = null;

        if (req.user.role === "admin") {
            if (employee_id) {
                const [employees] = await db.query(
                    "SELECT employee_id FROM employees WHERE employee_id = ?",
                    [employee_id]
                );

                if (employees.length === 0) {
                    return res.status(404).json({
                        success: false,
                        message: "Employee not found"
                    });
                }

                employeeId = employee_id;
            } else {
                adminId = req.user.userId;
            }
        } else {
            return res.status(403).json({
                success: false,
                message: "Only admin can create notifications"
            });
        }

        const [result] = await db.query(
            `INSERT INTO notifications
            (admin_id, employee_id, title, message, notification_type)
            VALUES (?, ?, ?, ?, ?)`,
            [
                adminId,
                employeeId,
                title,
                message,
                notification_type || "general"
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Notification created successfully",
            notification_id: result.insertId
        });

    } catch (error) {
        console.error("Create Notification Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to create notification"
        });
    }
};

// 2. GET MY NOTIFICATIONS
const getMyNotifications = async (req, res) => {
    try {
        let query = `
            SELECT *
            FROM notifications
            WHERE
        `;

        const params = [];

        if (req.user.role === "admin") {
            query += " admin_id = ?";
            params.push(req.user.userId);
        } else {
            query += " employee_id = ?";
            params.push(req.user.userId);
        }

        query += " ORDER BY created_at DESC";

        const [rows] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            total: rows.length,
            notifications: rows
        });

    } catch (error) {
        console.error("Get Notifications Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch notifications"
        });
    }
};

// 3. MARK SINGLE NOTIFICATION AS READ
const markNotificationAsRead = async (req, res) => {
    try {
        const { id } = req.params;

        let query = `
            UPDATE notifications
            SET is_read = 1
            WHERE notification_id = ?
        `;

        const params = [id];

        if (req.user.role === "admin") {
            query += " AND admin_id = ?";
        } else {
            query += " AND employee_id = ?";
        }

        params.push(req.user.userId);

        const [result] = await db.query(query, params);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read"
        });

    } catch (error) {
        console.error("Mark Notification Read Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update notification"
        });
    }
};

// 4. MARK ALL NOTIFICATIONS AS READ
const markAllNotificationsAsRead = async (req, res) => {
    try {
        let query = `
            UPDATE notifications
            SET is_read = 1
            WHERE
        `;

        const params = [];

        if (req.user.role === "admin") {
            query += " admin_id = ?";
        } else {
            query += " employee_id = ?";
        }

        params.push(req.user.userId);

        const [result] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read",
            updated_records: result.affectedRows
        });

    } catch (error) {
        console.error("Mark All Notifications Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update notifications"
        });
    }
};

// 5. DELETE NOTIFICATION
const deleteNotification = async (req, res) => {
    try {
        const { id } = req.params;

        let query = `
            DELETE FROM notifications
            WHERE notification_id = ?
        `;

        const params = [id];

        if (req.user.role === "admin") {
            query += " AND admin_id = ?";
        } else {
            query += " AND employee_id = ?";
        }

        params.push(req.user.userId);

        const [result] = await db.query(query, params);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted successfully"
        });

    } catch (error) {
        console.error("Delete Notification Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to delete notification"
        });
    }
};

module.exports = {
    createNotification,
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification
};