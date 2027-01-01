const express = require("express");
const router = express.Router();

const {
    getSettings,
    updateSettings
} = require("../controllers/settingsController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ADMIN AND EMPLOYEE ACCESS
router.use(
    authenticateToken,
    authorizeRoles("admin", "employee")
);

// GET SETTINGS
router.get("/", getSettings);

// UPDATE SETTINGS - ADMIN ONLY
router.put(
    "/",
    authorizeRoles("admin"),
    updateSettings
);

module.exports = router;