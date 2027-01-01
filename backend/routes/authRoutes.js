const express = require("express");

const router = express.Router();

const {
    adminLogin,
    employeeLogin,
    getMe
} = require("../controllers/authController");

const {
    authenticateToken
} = require("../middleware/authMiddleware");

// ADMIN LOGIN API
router.post("/admin/login", adminLogin);

// EMPLOYEE LOGIN API
router.post("/employee/login", employeeLogin);

// GET LOGGED-IN USER API
router.get("/me", authenticateToken, getMe);

module.exports = router;