const express = require("express");
const router = express.Router();

const {
    createPayment,
    getAllPayments,
    getPaymentById,
    getPaymentsByBooking
} = require("../controllers/paymentController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ADMIN AND EMPLOYEE ACCESS
router.use(
    authenticateToken,
    authorizeRoles("admin", "employee")
);

// GET ALL PAYMENTS
router.get("/", getAllPayments);

// CREATE CASH PAYMENT
router.post("/", createPayment);

// GET PAYMENTS BY BOOKING ID
router.get("/booking/:bookingId", getPaymentsByBooking);

// GET SINGLE PAYMENT
router.get("/:id", getPaymentById);

module.exports = router;