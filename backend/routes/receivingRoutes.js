const express = require("express");
const router = express.Router();

const {
    createReceiving,
    getAllReceivings,
    getReceivingById,
    getReceivingItems
} = require("../controllers/receivingController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ADMIN AND EMPLOYEE ACCESS
router.use(authenticateToken, authorizeRoles("admin", "employee"));

// CREATE RECEIVING
router.post("/", createReceiving);
// GET ALL RECEIVINGS
router.get("/", getAllReceivings);
// GET RECEIVING BY ID
router.get("/:id", getReceivingById);
// GET RECEIVING ITEMS
router.get("/:id/items", getReceivingItems);

module.exports = router;