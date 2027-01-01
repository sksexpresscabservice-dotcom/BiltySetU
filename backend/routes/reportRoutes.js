const express = require("express");
const router = express.Router();

const {
    getBookingReport,
    getBiltyReport,
    getCashCollectionReport,
    getCashDepositReport,
    getDispatchReport,
    getReceivingReport
} = require("../controllers/reportController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ADMIN AND EMPLOYEE ACCESS
router.use(
    authenticateToken,
    authorizeRoles("admin", "employee")
);

// 1. BOOKING REPORT
router.get("/bookings", getBookingReport);

// 2. BILTY / LR REPORT
router.get("/bilties", getBiltyReport);

// 3. CASH COLLECTION REPORT
router.get("/cash-collections", getCashCollectionReport);

// 4. CASH DEPOSIT REPORT
router.get("/cash-deposits", getCashDepositReport);

// 5. DISPATCH REPORT
router.get("/dispatches", getDispatchReport);

// 6. RECEIVING REPORT
router.get("/receivings", getReceivingReport);

module.exports = router;