const db = require("../config/db");
const bcrypt = require("bcryptjs");
const { recordAuditLog } = require("./auditLogController");

// 1. GET ALL EMPLOYEES
const getAllEmployees = async (req, res) => {
    try {
        const [employees] = await db.query(
            `SELECT
                e.employee_id,
                e.employee_code,
                e.branch_id,
                e.employee_name,
                e.email,
                e.phone,
                e.status,
                e.created_at,
                e.updated_at,
                b.branch_name,
                b.branch_code
             FROM employees e
             INNER JOIN branches b
             ON e.branch_id = b.branch_id
             ORDER BY e.employee_id DESC`
        );

        return res.status(200).json({
            success: true,
            total: employees.length,
            employees
        });

    } catch (error) {
        console.error("Get Employees Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch employees"
        });
    }
};


// 2. GET SINGLE EMPLOYEE
const getEmployeeById = async (req, res) => {
    try {
        const employeeId = req.params.id;

        const [employees] = await db.query(
            `SELECT
                e.employee_id,
                e.employee_code,
                e.branch_id,
                e.employee_name,
                e.email,
                e.phone,
                e.status,
                e.created_at,
                e.updated_at,
                b.branch_name
             FROM employees e
             INNER JOIN branches b
             ON e.branch_id = b.branch_id
             WHERE e.employee_id = ?
             LIMIT 1`,
            [employeeId]
        );

        if (employees.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Employee not found"
            });
        }

        return res.status(200).json({
            success: true,
            employee: employees[0]
        });

    } catch (error) {
        console.error("Get Employee Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch employee"
        });
    }
};


// 3. ADD NEW EMPLOYEE
const createEmployee = async (req, res) => {
    try {
        const {
            employee_code,
            branch_id,
            employee_name,
            email,
            phone,
            password
        } = req.body;

        if (
            !employee_code ||
            !branch_id ||
            !employee_name ||
            !phone ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required employee details"
            });
        }

        if (password.length < 12) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 12 characters"
            });
        }

        const normalizedCode = employee_code.trim().toUpperCase();

        const [branch] = await db.query(
            `SELECT branch_id
             FROM branches
             WHERE branch_id = ?
             AND status = 'active'
             LIMIT 1`,
            [branch_id]
        );

        if (branch.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Active branch not found"
            });
        }

        const [existing] = await db.query(
            `SELECT employee_id
             FROM employees
             WHERE employee_code = ?
             LIMIT 1`,
            [normalizedCode]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Employee code already exists"
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const [result] = await db.query(
            `INSERT INTO employees
             (employee_code, branch_id, employee_name,
              email, phone, password_hash, status)
             VALUES (?, ?, ?, ?, ?, ?, 'active')`,
            [
                normalizedCode,
                branch_id,
                employee_name.trim(),
                email ? email.trim() : null,
                phone.trim(),
                passwordHash
            ]
        );

        await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "CREATE",
    entityType: "EMPLOYEE",
    entityId: result.insertId,
    newData: {
        employee_code: normalizedCode,
        employee_name: employee_name.trim(),
        branch_id: branch_id,
        email: email || null,
        status: "active"
    },
    ipAddress: req.ip
});
        return res.status(201).json({
            success: true,
            message: "Employee created successfully",
            employee_id: result.insertId
        });

    } catch (error) {
        console.error("Create Employee Error:", error.message);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Employee code or email already exists"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to create employee"
        });
    }
};

// 4. UPDATE EMPLOYEE
const updateEmployee = async (req, res) => {
    try {
        const employeeId = req.params.id;

        const {
            employee_code,
            branch_id,
            employee_name,
            email,
            phone
        } = req.body;

        if (
            !employee_code ||
            !branch_id ||
            !employee_name ||
            !phone
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required employee details"
            });
        }

        const [existing] = await db.query(
            `SELECT employee_id
             FROM employees
             WHERE employee_id = ?
             LIMIT 1`,
            [employeeId]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Employee not found"
            });
        }

        const [branch] = await db.query(
            `SELECT branch_id
             FROM branches
             WHERE branch_id = ?
             AND status = 'active'
             LIMIT 1`,
            [branch_id]
        );

        if (branch.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Active branch not found"
            });
        }
const [oldEmployees] = await db.query(
    `SELECT employee_code, branch_id, employee_name,
            email, phone, status
     FROM employees
     WHERE employee_id = ?
     LIMIT 1`,
    [employeeId]
);
        await db.query(
            `UPDATE employees
             SET employee_code = ?,
                 branch_id = ?,
                 employee_name = ?,
                 email = ?,
                 phone = ?
             WHERE employee_id = ?`,
            [
                employee_code.trim().toUpperCase(),
                branch_id,
                employee_name.trim(),
                email ? email.trim() : null,
                phone.trim(),
                employeeId
            ]
        );
await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "UPDATE",
    entityType: "EMPLOYEE",
    entityId: employeeId,
    oldData: oldEmployees[0],
    newData: {
        employee_code: employee_code.trim().toUpperCase(),
        branch_id,
        employee_name: employee_name.trim(),
        email: email || null,
        phone: phone.trim()
    },
    ipAddress: req.ip
});
        return res.status(200).json({
            success: true,
            message: "Employee updated successfully"
        });

    } catch (error) {
        console.error("Update Employee Error:", error.message);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Employee code or email already exists"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to update employee"
        });
    }
};


// 5. ACTIVATE / DEACTIVATE EMPLOYEE
const updateEmployeeStatus = async (req, res) => {
    try {
        const employeeId = req.params.id;
        const { status } = req.body;

        if (!["active", "inactive"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be active or inactive"
            });
        }

        const [existing] = await db.query(
            `SELECT employee_id
             FROM employees
             WHERE employee_id = ?
             LIMIT 1`,
            [employeeId]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Employee not found"
            });
        }
const [oldEmployees] = await db.query(
    `SELECT status
     FROM employees
     WHERE employee_id = ?
     LIMIT 1`,
    [employeeId]
);
        await db.query(
            `UPDATE employees
             SET status = ?
             WHERE employee_id = ?`,
            [status, employeeId]
        );
await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "STATUS_UPDATE",
    entityType: "EMPLOYEE",
    entityId: employeeId,
    oldData: {
        status: oldEmployees[0].status
    },
    newData: {
        status
    },
    ipAddress: req.ip
});
        return res.status(200).json({
            success: true,
            message: `Employee ${status} successfully`
        });

    } catch (error) {
        console.error("Employee Status Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update employee status"
        });
    }
};

// 6. RESET EMPLOYEE PASSWORD AND USERNAME
const resetEmployeePassword = async (req, res) => {
    try {
        const employeeId = req.params.id;
        const { employee_code, newPassword } = req.body;

        if (!/^[1-9]\d*$/.test(employeeId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee ID"
            });
        }

        if (!employee_code || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Username and new password are required"
            });
        }

        if (newPassword.length < 12) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 12 characters"
            });
        }

        const normalizedCode = employee_code.trim().toUpperCase();

        const [employees] = await db.query(
            `SELECT employee_id, employee_code
             FROM employees
             WHERE employee_id = ?
             LIMIT 1`,
            [employeeId]
        );

        if (employees.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Employee not found"
            });
        }

        const [existing] = await db.query(
            `SELECT employee_id
             FROM employees
             WHERE employee_code = ?
             AND employee_id != ?
             LIMIT 1`,
            [normalizedCode, employeeId]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Username already exists"
            });
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);

        await db.query(
            `UPDATE employees
             SET employee_code = ?,
                 password_hash = ?
             WHERE employee_id = ?`,
            [normalizedCode, passwordHash, employeeId]
        );

        await recordAuditLog({
            user: {
                userId: req.user.userId,
                role: req.user.role
            },
            action: "PASSWORD_RESET",
            entityType: "EMPLOYEE",
            entityId: employeeId,
            oldData: {
                employee_code: employees[0].employee_code
            },
            newData: {
                employee_code: normalizedCode,
                password_reset: true
            },
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Employee username and password reset successfully"
        });

    } catch (error) {
        console.error("Reset Employee Password Error:", error.message);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Username already exists"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to reset employee credentials"
        });
    }
};

// 7. DELETE EMPLOYEE (DEACTIVATE ACCOUNT)
const deleteEmployee = async (req, res) => {
    try {
        const employeeId = req.params.id;

        if (!/^[1-9]\d*$/.test(employeeId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid employee ID"
            });
        }

        const [employees] = await db.query(
            `SELECT employee_id, employee_code, employee_name, status
             FROM employees
             WHERE employee_id = ?
             LIMIT 1`,
            [employeeId]
        );

        if (employees.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Employee not found"
            });
        }

        const oldEmployee = employees[0];

        if (oldEmployee.status === "inactive") {
            return res.status(400).json({
                success: false,
                message: "Employee account is already inactive"
            });
        }

        await db.query(
            `UPDATE employees
             SET status = 'inactive'
             WHERE employee_id = ?`,
            [employeeId]
        );

        await recordAuditLog({
            user: {
                userId: req.user.userId,
                role: req.user.role
            },
            action: "DELETE",
            entityType: "EMPLOYEE",
            entityId: employeeId,
            oldData: oldEmployee,
            newData: {
                status: "inactive"
            },
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Employee account deactivated successfully"
        });

    } catch (error) {
        console.error("Delete Employee Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to delete employee"
        });
    }
};

module.exports = {
    getAllEmployees,
    getEmployeeById,
    createEmployee,
    updateEmployee,
    updateEmployeeStatus,
    resetEmployeePassword,
    deleteEmployee
};