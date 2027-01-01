const express = require("express");
const router = express.Router();

const {
    getTrackingByBookingId,
    getTrackingByBookingNumber
} = require("../controllers/trackingController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken, authorizeRoles("admin", "employee"));

// GET TRACKING BY BOOKING NUMBER
router.get("/number/:bookingNumber", getTrackingByBookingNumber);

// GET TRACKING BY BOOKING ID
router.get("/:bookingId", getTrackingByBookingId);

module.exports = router;