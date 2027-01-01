const db = require("../config/db");
const { recordAuditLog } = require("./auditLogController");

// 1. GET ALL BRANCHES
const getAllBranches = async (req, res) => {
    try {

        let branches;

        // EMPLOYEE: ONLY ACTIVE BRANCHES
        if (req.user.role === "employee") {

            const [rows] = await db.query(
                `SELECT
                    branch_id,
                    branch_code,
                    branch_name,
                    phone,
                    address,
                    city,
                    state,
                    pincode,
                    country,
                    status
                 FROM branches
                 WHERE status = 'active'
                 ORDER BY branch_id DESC`
            );

            branches = rows;

        } else {

            // ADMIN: ALL BRANCHES
            const [rows] = await db.query(
                `SELECT *
                 FROM branches
                 ORDER BY branch_id DESC`
            );

            branches = rows;
        }

        return res.status(200).json({
            success: true,
            total: branches.length,
            branches
        });

    } catch (error) {

        console.error("Get Branches Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch branches"
        });
    }
};
// =====================================
// GET ACTIVE BRANCHES FOR EMPLOYEE
// =====================================

const getActiveBranchesForEmployee = async (req, res) => {
    try {

        const [branches] = await db.query(
            `SELECT
                branch_id,
                branch_code,
                branch_name,
                city,
                state
             FROM branches
             WHERE status = 'active'
             ORDER BY branch_name ASC`
        );

        return res.status(200).json({
            success: true,
            total: branches.length,
            branches
        });

    } catch (error) {

        console.error(
            "Get Employee Branches Error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to fetch destination branches"
        });
    }
};

// 2. GET SINGLE BRANCH
const getBranchById = async (req, res) => {
    try {
        const branchId = req.params.id;

        const [branches] = await db.query(
            `SELECT *
             FROM branches
             WHERE branch_id = ?
             LIMIT 1`,
            [branchId]
        );

        if (branches.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Branch not found"
            });
        }

        return res.status(200).json({
            success: true,
            branch: branches[0]
        });

    } catch (error) {
        console.error("Get Branch Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch branch"
        });
    }
};


// 3. ADD NEW BRANCH
// GENERATE UNIQUE BRANCH CODE
const generateBranchCode = async (connection, city) => {
    const cityPrefix = city
        .trim()
        .replace(/[^a-zA-Z]/g, "")
        .substring(0, 3)
        .toUpperCase();

    if (cityPrefix.length !== 3) {
        throw new Error("City name must contain at least 3 letters");
    }

    // Create sequence row if it does not exist
    await connection.query(
        `INSERT INTO branch_code_sequences
         (city_prefix, last_number)
         VALUES (?, 0)
         ON DUPLICATE KEY UPDATE city_prefix = city_prefix`,
        [cityPrefix]
    );

    // Lock sequence row
    const [rows] = await connection.query(
        `SELECT last_number
         FROM branch_code_sequences
         WHERE city_prefix = ?
         FOR UPDATE`,
        [cityPrefix]
    );

    // Check existing branch codes
    const [branches] = await connection.query(
        `SELECT branch_code
         FROM branches
         WHERE branch_code LIKE ?`,
        [`${cityPrefix}%`]
    );

    let highestNumber = 0;

    branches.forEach((branch) => {
        const match = branch.branch_code.match(
            new RegExp(`^${cityPrefix}(\\d{3})$`)
        );

        if (match) {
            highestNumber = Math.max(
                highestNumber,
                Number(match[1])
            );
        }
    });

    const nextNumber = Math.max(
        rows[0].last_number,
        highestNumber
    ) + 1;

    await connection.query(
        `UPDATE branch_code_sequences
         SET last_number = ?
         WHERE city_prefix = ?`,
        [nextNumber, cityPrefix]
    );

    return `${cityPrefix}${String(nextNumber).padStart(3, "0")}`;
};
const createBranch = async (req, res) => {
    const connection = await db.getConnection();
    let transactionStarted = false;

    try {
        const {
            branch_name,
            phone,
            email,
            address,
            city,
            state,
            pincode,
            country
        } = req.body;

        if (
            !branch_name ||
            !phone ||
            !address ||
            !city ||
            !state
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required branch details"
            });
        }
await connection.beginTransaction();
transactionStarted = true;

const normalizedCode = await generateBranchCode(connection, city);

       const [result] = await connection.query(
    `INSERT INTO branches
     (branch_code, branch_name, phone, email,
      address, city, state, pincode, country, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
            [
                normalizedCode,
                branch_name.trim(),
                phone.trim(),
                email ? email.trim() : null,
                address.trim(),
                city.trim(),
                state.trim(),
                pincode ? pincode.trim() : null,
                country ? country.trim() : "India"
            ]
        );
await connection.commit();
        await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "CREATE",
    entityType: "BRANCH",
    entityId: result.insertId,
    newData: {
        branch_code: normalizedCode,
        branch_name: branch_name.trim(),
        city: city.trim(),
        state: state.trim(),
        status: "active"
    },
    ipAddress: req.ip
});
      return res.status(201).json({
    success: true,
    message: "Branch created successfully",
    branch_id: result.insertId,
    branch_code: normalizedCode
});

} catch (error) {
    if (transactionStarted) {
        await connection.rollback();
    }

    console.error("Create Branch Error:", error.message);

    if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
            success: false,
            message: "Branch code or email already exists"
        });
    }

    return res.status(500).json({
        success: false,
        message: "Unable to create branch"
    });

} finally {
    connection.release();
}
};


// 4. UPDATE BRANCH
const updateBranch = async (req, res) => {
    try {
        const branchId = req.params.id;

        const {
            branch_code,
            branch_name,
            phone,
            email,
            address,
            city,
            state,
            pincode,
            country
        } = req.body;

        if (
            !branch_code ||
            !branch_name ||
            !phone ||
            !address ||
            !city ||
            !state
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required branch details"
            });
        }

   const [existing] = await db.query(
    `SELECT branch_code, branch_name, phone, email,
            address, city, state, pincode, country, status
     FROM branches
     WHERE branch_id = ?
     LIMIT 1`,
    [branchId]
);

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Branch not found"
            });
        }

        const [result] = await db.query(
            `UPDATE branches
             SET branch_code = ?,
                 branch_name = ?,
                 phone = ?,
                 email = ?,
                 address = ?,
                 city = ?,
                 state = ?,
                 pincode = ?,
                 country = ?
             WHERE branch_id = ?`,
            [
                branch_code.trim().toUpperCase(),
                branch_name.trim(),
                phone.trim(),
                email ? email.trim() : null,
                address.trim(),
                city.trim(),
                state.trim(),
                pincode ? pincode.trim() : null,
                country ? country.trim() : "India",
                branchId
            ]
        );

        await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "UPDATE",
    entityType: "BRANCH",
    entityId: branchId,
    oldData: existing[0],
    newData: {
        branch_code: branch_code.trim().toUpperCase(),
        branch_name: branch_name.trim(),
        phone: phone.trim(),
        email: email ? email.trim() : null,
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        pincode: pincode ? pincode.trim() : null,
        country: country ? country.trim() : "India"
    },
    ipAddress: req.ip
});
        return res.status(200).json({
            success: true,
            message: "Branch updated successfully"
        });

    } catch (error) {
        console.error("Update Branch Error:", error.message);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Branch code or email already exists"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to update branch"
        });
    }
};


// 5. ACTIVATE / DEACTIVATE BRANCH
const updateBranchStatus = async (req, res) => {
    try {
        const branchId = req.params.id;
        const { status } = req.body;

        if (!["active", "inactive"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be active or inactive"
            });
        }
const [oldBranches] = await db.query(
    `SELECT status
     FROM branches
     WHERE branch_id = ?
     LIMIT 1`,
    [branchId]
);
        const [result] = await db.query(
            `UPDATE branches
             SET status = ?
             WHERE branch_id = ?`,
            [status, branchId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Branch not found"
            });
        }
await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "STATUS_UPDATE",
    entityType: "BRANCH",
    entityId: branchId,
    oldData: {
        status: oldBranches[0].status
    },
    newData: {
        status
    },
    ipAddress: req.ip
});
        return res.status(200).json({
            success: true,
            message: `Branch ${status} successfully`
        });

    } catch (error) {
        console.error("Branch Status Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update branch status"
        });
    }
};


module.exports = {
    getAllBranches,
    getActiveBranchesForEmployee,
    getBranchById,
    createBranch,
    updateBranch,
    updateBranchStatus
};