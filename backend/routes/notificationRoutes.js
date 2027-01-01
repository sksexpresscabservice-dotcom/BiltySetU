const express = require("express");
const router = express.Router();

const {
    createNotification,
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification
} = require("../controllers/notificationController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Admin and Employee Authentication
router.use(
    authenticateToken,
    authorizeRoles("admin", "employee")
);

// Create Notification (Admin only)
router.post(
    "/",
    authorizeRoles("admin"),
    createNotification
);

// Get My Notifications
router.get("/", getMyNotifications);

// Mark All Notifications as Read
router.patch("/read-all", markAllNotificationsAsRead);

// Mark Single Notification as Read
router.patch("/:id/read", markNotificationAsRead);

// Delete Notification
router.delete("/:id", deleteNotification);

module.exports = router;