const express = require("express");

const router = express.Router();

const {
    getAllBranches,
    getBranchById,
    createBranch,
    updateBranch,
    updateBranchStatus
} = require("../controllers/branchController");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ALL ROUTES ARE ADMIN ONLY
router.use(authenticateToken, authorizeRoles("admin"));

// GET ALL BRANCHES
router.get("/", getAllBranches);

// GET SINGLE BRANCH
router.get("/:id", getBranchById);

// ADD NEW BRANCH
router.post("/", createBranch);

// UPDATE BRANCH
router.put("/:id", updateBranch);

// ACTIVATE / DEACTIVATE BRANCH
router.patch("/:id/status", updateBranchStatus);

module.exports = router;