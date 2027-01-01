const express = require("express");

const router = express.Router();

const {
    getAdminDashboard
} = require("../controllers/dashboardController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ADMIN DASHBOARD API
router.get(
    "/",
    authenticateToken,
    authorizeRoles("admin"),
    getAdminDashboard
);

module.exports = router;