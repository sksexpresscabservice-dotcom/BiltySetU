const express = require("express");

const router = express.Router();

const {
    createBooking,
    getAllBookings,
    getBookingById,
    updateBooking,
    cancelBooking
} = require("../controllers/bookingController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ADMIN AND EMPLOYEE ACCESS
router.use(
    authenticateToken,
    authorizeRoles("admin", "employee")
);

// GET ALL BOOKINGS
router.get("/", getAllBookings);

// CREATE NEW BOOKING
router.post("/", createBooking);

// GET SINGLE BOOKING
router.get("/:id", getBookingById);

// UPDATE BOOKING
router.put("/:id", updateBooking);

// CANCEL BOOKING
router.patch("/:id/cancel", cancelBooking);

module.exports = router;