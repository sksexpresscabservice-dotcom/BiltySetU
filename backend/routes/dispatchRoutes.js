const express = require("express");
const router = express.Router();

const {
    createDispatch,
    getAllDispatches,
    getDispatchById,
    addBookingToDispatch,
    updateDispatchStatus,
    cancelDispatch,
    getDispatchBookings
} = require("../controllers/dispatchController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Admin and Employee Authentication
router.use(
    authenticateToken,
    authorizeRoles("admin", "employee")
);

// Create Dispatch
router.post("/", createDispatch);

// Get All Dispatches
router.get("/", getAllDispatches);

// Get Dispatch Bookings
router.get("/:id/bookings", getDispatchBookings);

// Add Booking to Dispatch
router.post("/:id/bookings", addBookingToDispatch);

// Update Dispatch Status
router.put("/:id/status", updateDispatchStatus);

// Cancel Dispatch
router.put("/:id/cancel", cancelDispatch);

// Get Dispatch By ID
router.get("/:id", getDispatchById);

module.exports = router;