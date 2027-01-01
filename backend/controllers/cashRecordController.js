const db = require("../config/db");

// 1. CREATE CASH DEPOSIT
const createCashDeposit = async (req, res) => {
    try {
        const { branch_id, deposit_amount, remarks } = req.body;

        if (!branch_id || deposit_amount === undefined) {
            return res.status(400).json({
                success: false,
                message: "Branch ID and deposit amount are required"
            });
        }

        const branchId = Number(branch_id);
        const amount = Number(deposit_amount);

        if (!Number.isInteger(branchId) || branchId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid branch ID is required"
            });
        }

        if (!Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Deposit amount must be greater than zero"
            });
        }

        // CHECK BRANCH
        const [branches] = await db.query(
            `SELECT branch_id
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

        // EMPLOYEE CAN ONLY DEPOSIT FOR OWN BRANCH
        if (
            req.user.role === "employee" &&
            Number(req.user.branchId) !== branchId
        ) {
            return res.status(403).json({
                success: false,
                message: "You can only record deposits for your own branch"
            });
        }

        // CHECK AVAILABLE CASH BALANCE
const [collectionRows] = await db.query(
    `SELECT
        COALESCE(SUM(p.amount), 0) AS total_collection
     FROM payments p
     INNER JOIN bookings bk
        ON p.booking_id = bk.booking_id
     WHERE bk.origin_branch_id = ?
     AND p.payment_status = 'successful'
     AND p.payment_method = 'cash'`,
    [branchId]
);

const [depositRows] = await db.query(
    `SELECT
        COALESCE(SUM(deposit_amount), 0) AS total_deposit
     FROM cash_deposits
     WHERE branch_id = ?`,
    [branchId]
);

const totalCollection = Number(
    collectionRows[0].total_collection
);

const totalDeposit = Number(
    depositRows[0].total_deposit
);

const availableCash = totalCollection - totalDeposit;

if (amount > availableCash) {
    return res.status(400).json({
        success: false,
        message: "Deposit amount cannot exceed available cash balance",
        available_cash: Math.max(0, availableCash)
    });
}
        const employeeId =
            req.user.role === "employee" ? req.user.userId : null;

        const adminId =
            req.user.role === "admin" ? req.user.userId : null;

        const [result] = await db.query(
            `INSERT INTO cash_deposits (
                branch_id,
                deposit_amount,
                deposited_by_employee_id,
                deposited_by_admin_id,
                remarks
            )
            VALUES (?, ?, ?, ?, ?)`,
            [
                branchId,
                amount,
                employeeId,
                adminId,
                remarks ? remarks.trim() : null
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Cash deposit recorded successfully",
            deposit_id: result.insertId,
            branch_id: branchId,
            deposit_amount: amount
        });

    } catch (error) {
        console.error("Create Cash Deposit Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to record cash deposit"
        });
    }
};


// 2. GET ALL CASH DEPOSITS
const getAllCashDeposits = async (req, res) => {
    try {
        let query = `
            SELECT
                cd.*,
                b.branch_name,
                e.employee_name,
                a.admin_name
            FROM cash_deposits cd
            INNER JOIN branches b
                ON cd.branch_id = b.branch_id
            LEFT JOIN employees e
                ON cd.deposited_by_employee_id = e.employee_id
            LEFT JOIN admins a
                ON cd.deposited_by_admin_id = a.admin_id
        `;

        const params = [];
        const { start_date, end_date } = req.query;

        // VALIDATE DATE FORMAT
const isValidDate = (date) => {
    return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        !isNaN(Date.parse(date)) &&
        new Date(date).toISOString().slice(0, 10) === date;
};

if (
    (start_date && !isValidDate(start_date)) ||
    (end_date && !isValidDate(end_date))
) {
    return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD"
    });
}

if (start_date && end_date && start_date > end_date) {
    return res.status(400).json({
        success: false,
        message: "Start date cannot be after end date"
    });
}

        if (req.user.role === "employee") {
            query += " WHERE cd.branch_id = ?";
            params.push(req.user.branchId);
        }
        // EMPLOYEE BRANCH FILTER
if (req.user.role === "employee") {
    query += " WHERE cd.branch_id = ?";
    params.push(req.user.branchId);
}

// DATE FILTER
if (start_date) {
    query += query.includes("WHERE") ? " AND" : " WHERE";
    query += " DATE(cd.deposit_date) >= ?";
    params.push(start_date);
}

if (end_date) {
    query += query.includes("WHERE") ? " AND" : " WHERE";
    query += " DATE(cd.deposit_date) <= ?";
    params.push(end_date);
}

        query += " ORDER BY cd.deposit_id DESC";

        const [deposits] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            total: deposits.length,
            deposits
        });

    } catch (error) {
        console.error("Get Cash Deposits Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch cash deposits"
        });
    }
};


// 3. GET CASH DEPOSIT BY ID
const getCashDepositById = async (req, res) => {
    try {
        const depositId = req.params.id;

        if (
            !Number.isInteger(Number(depositId)) ||
            Number(depositId) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid deposit ID is required"
            });
        }

        let query = `
            SELECT
                cd.*,
                b.branch_name,
                e.employee_name,
                a.admin_name
            FROM cash_deposits cd
            INNER JOIN branches b
                ON cd.branch_id = b.branch_id
            LEFT JOIN employees e
                ON cd.deposited_by_employee_id = e.employee_id
            LEFT JOIN admins a
                ON cd.deposited_by_admin_id = a.admin_id
            WHERE cd.deposit_id = ?
        `;

        const params = [depositId];

        if (req.user.role === "employee") {
            query += " AND cd.branch_id = ?";
            params.push(req.user.branchId);
        }

        const [deposits] = await db.query(query, params);

        if (deposits.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Cash deposit not found"
            });
        }

        return res.status(200).json({
            success: true,
            deposit: deposits[0]
        });

    } catch (error) {
        console.error("Get Cash Deposit By ID Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch cash deposit"
        });
    }
};

// 4. GET BRANCH-WISE CASH SUMMARY
const getBranchCashSummary = async (req, res) => {
    try {
        const { branch_id } = req.query;

        let branchFilter = "";
        const params = [];

        if (req.user.role === "employee") {
            branchFilter = " AND b.branch_id = ?";
            params.push(req.user.branchId);
        } else if (branch_id) {
            const branchId = Number(branch_id);

            if (!Number.isInteger(branchId) || branchId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Valid branch ID is required"
                });
            }

            branchFilter = " AND b.branch_id = ?";
            params.push(branchId);
        }

        const [summary] = await db.query(
            `SELECT
                b.branch_id,
                b.branch_name,

                COALESCE((
                    SELECT SUM(p.amount)
                    FROM payments p
                    INNER JOIN bookings bk
                        ON p.booking_id = bk.booking_id
                    WHERE bk.origin_branch_id = b.branch_id
                    AND p.payment_status = 'successful'
                    AND p.payment_method = 'cash'
                ), 0) AS total_collection,

                COALESCE((
                    SELECT SUM(cd.deposit_amount)
                    FROM cash_deposits cd
                    WHERE cd.branch_id = b.branch_id
                ), 0) AS total_deposit

             FROM branches b
             WHERE 1 = 1
             ${branchFilter}
             ORDER BY b.branch_id ASC`,
            params
        );

        const cashSummary = summary.map(branch => {
            const collection = Number(branch.total_collection);
            const deposit = Number(branch.total_deposit);

            return {
                branch_id: branch.branch_id,
                branch_name: branch.branch_name,
                total_collection: collection,
                total_deposit: deposit,
                remaining_cash: collection - deposit
            };
        });

        return res.status(200).json({
            success: true,
            total_branches: cashSummary.length,
            cash_summary: cashSummary
        });

    } catch (error) {
        console.error("Branch Cash Summary Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch branch cash summary"
        });
    }
};

module.exports = {
    createCashDeposit,
    getAllCashDeposits,
    getCashDepositById,
    getBranchCashSummary
};