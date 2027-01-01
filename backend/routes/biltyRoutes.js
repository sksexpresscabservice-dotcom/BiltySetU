const express = require("express");
const router = express.Router();

const {
    createBilty,
    getAllBilties,
    getBiltyById,
    cancelBilty,
    downloadBiltyPDF
} = require("../controllers/biltyController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ADMIN AND EMPLOYEE ACCESS
router.use(
    authenticateToken,
    authorizeRoles("admin", "employee")
);

// 1. GENERATE NEW BILTY
router.post("/", createBilty);

// 2. GET ALL BILTIES
router.get("/", getAllBilties);

// 3. DOWNLOAD BILTY PDF
router.get("/:id/pdf", downloadBiltyPDF);

// 4. CANCEL BILTY
router.patch("/:id/cancel", cancelBilty);

// 5. GET SINGLE BILTY
router.get("/:id", getBiltyById);

module.exports = router;