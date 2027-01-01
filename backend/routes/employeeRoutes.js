const express = require("express");

const router = express.Router();

const {
    getAllEmployees,
    getEmployeeById,
    createEmployee,
    updateEmployee,
    updateEmployeeStatus,
    resetEmployeePassword,
    deleteEmployee
} = require("../controllers/employeeController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    getActiveBranchesForEmployee
} = require("../controllers/branchController");

// EMPLOYEE DESTINATION BRANCH API
router.get(
    "/branches",
    authenticateToken,
    authorizeRoles("employee"),
    getActiveBranchesForEmployee
);

// ALL EMPLOYEE MANAGEMENT ROUTES ARE ADMIN ONLY
router.use(authenticateToken, authorizeRoles("admin"));

// GET ALL EMPLOYEES
router.get("/", getAllEmployees);

// GET SINGLE EMPLOYEE
router.get("/:id", getEmployeeById);

// ADD NEW EMPLOYEE
router.post("/", createEmployee);

// UPDATE EMPLOYEE
router.put("/:id", updateEmployee);

// ACTIVATE / DEACTIVATE EMPLOYEE
router.patch("/:id/status", updateEmployeeStatus);

// RESET EMPLOYEE PASSWORD
router.patch("/:id/reset-password", resetEmployeePassword);

// DELETE EMPLOYEE (DEACTIVATE ACCOUNT)
router.delete("/:id", deleteEmployee);

module.exports = router;