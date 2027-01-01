const express = require("express");
const router = express.Router();

const {
    getAllAuditLogs,
    getAuditLogById
} = require("../controllers/auditLogController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Admin Authentication Only
router.use(
    authenticateToken,
    authorizeRoles("admin")
);

// Get All Audit Logs
router.get("/", getAllAuditLogs);

// Get Audit Log By ID
router.get("/:id", getAuditLogById);

module.exports = router;