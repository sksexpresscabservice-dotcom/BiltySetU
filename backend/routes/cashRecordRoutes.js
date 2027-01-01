const express = require("express");
const router = express.Router();

const {
    createCashDeposit,
    getAllCashDeposits,
    getCashDepositById,
    getBranchCashSummary
} = require("../controllers/cashRecordController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ADMIN AND EMPLOYEE ACCESS
router.use(
    authenticateToken,
    authorizeRoles("admin", "employee")
);

// GET ALL CASH DEPOSITS
router.get("/", getAllCashDeposits);

// CREATE CASH DEPOSIT
router.post("/", createCashDeposit);

// GET BRANCH-WISE CASH SUMMARY
router.get("/summary", getBranchCashSummary);

// GET SINGLE CASH DEPOSIT
router.get("/:id", getCashDepositById);


module.exports = router;