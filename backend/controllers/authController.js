const db = require("../config/db");
const bcrypt = require("bcryptjs");
const generateToken = require("../utils/generateToken");
const { recordAuditLog } = require("./auditLogController");

// ADMIN LOGIN
const adminLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const [admins] = await db.query(
            `SELECT admin_id, admin_name, email, password_hash, status
             FROM admins
             WHERE email = ?
             LIMIT 1`,
            [email.trim()]
        );

        if (admins.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const admin = admins[0];

        if (admin.status !== "active") {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive"
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            admin.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = generateToken({
            id: admin.admin_id,
            role: "admin"
        });
        await recordAuditLog({
    user: {
        userId: admin.admin_id,
        role: "admin"
    },
    action: "LOGIN",
    entityType: "AUTH",
    entityId: admin.admin_id,
    newData: {
        role: "admin",
        email: admin.email
    },
    ipAddress: req.ip
});

        return res.status(200).json({
            success: true,
            message: "Admin login successful",
            token,
            user: {
                id: admin.admin_id,
                name: admin.admin_name,
                email: admin.email,
                role: "admin"
            }
        });

    } catch (error) {
        console.error("Admin Login Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


// EMPLOYEE LOGIN
const employeeLogin = async (req, res) => {
    try {
        const { branch_code, employee_code, password } = req.body;

        // Validate required fields
        if (!branch_code || !employee_code || !password) {
            return res.status(400).json({
                success: false,
                message: "Branch Code, Employee ID and Password are required"
            });
        }

        // Verify Branch Code
        const [branches] = await db.query(
            `SELECT branch_id, branch_code, status
             FROM branches
             WHERE branch_code = ?
             LIMIT 1`,
            [branch_code.trim()]
        );

        if (branches.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid Branch Code"
            });
        }

        const branch = branches[0];

        if (branch.status !== "active") {
            return res.status(403).json({
                success: false,
                message: "This branch is inactive"
            });
        }

        // Verify Employee ID and Branch
        const [employees] = await db.query(
            `SELECT employee_id, employee_code, employee_name,
                    branch_id, password_hash, status
             FROM employees
             WHERE employee_code = ?
             AND branch_id = ?
             LIMIT 1`,
            [employee_code.trim(), branch.branch_id]
        );

        if (employees.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid Employee ID or Password"
            });
        }

        const employee = employees[0];

        if (employee.status !== "active") {
            return res.status(403).json({
                success: false,
                message: "Your employee account is inactive"
            });
        }

        // Verify Password
        const passwordMatch = await bcrypt.compare(
            password,
            employee.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid Employee ID or Password"
            });
        }

        // Generate Token
        const token = generateToken({
            id: employee.employee_id,
            role: "employee",
            branchId: employee.branch_id
        });

        // Audit Log
        await recordAuditLog({
            user: {
                userId: employee.employee_id,
                role: "employee"
            },
            action: "LOGIN",
            entityType: "AUTH",
            entityId: employee.employee_id,
            newData: {
                role: "employee",
                employee_code: employee.employee_code,
                branch_id: employee.branch_id
            },
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Employee login successful",
            token,
            user: {
                id: employee.employee_id,
                employee_code: employee.employee_code,
                name: employee.employee_name,
                branch_id: employee.branch_id,
                branch_code: branch.branch_code,
                role: "employee"
            }
        });

    } catch (error) {
        console.error("Employee Login Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const getMe = async (req, res) => {
    try {
        const { userId, role } = req.user;

        // ADMIN DETAILS
        if (role === "admin") {
            const [admins] = await db.query(
                `SELECT admin_id, admin_name, email, status
                 FROM admins
                 WHERE admin_id = ?
                 LIMIT 1`,
                [userId]
            );

            if (admins.length === 0 || admins[0].status !== "active") {
                return res.status(401).json({
                    success: false,
                    message: "Admin account is unavailable"
                });
            }

            return res.status(200).json({
                success: true,
                user: {
                    id: admins[0].admin_id,
                    name: admins[0].admin_name,
                    email: admins[0].email,
                    role: "admin"
                }
            });
        }

        // EMPLOYEE DETAILS
        if (role === "employee") {
            const [employees] = await db.query(
                `SELECT
                    e.employee_id,
                    e.employee_code,
                    e.employee_name,
                    e.branch_id,
                    e.status,
                    b.branch_code,
                    b.branch_name,
                    b.city
                 FROM employees e
                 INNER JOIN branches b
                    ON e.branch_id = b.branch_id
                 WHERE e.employee_id = ?
                 LIMIT 1`,
                [userId]
            );

            if (employees.length === 0 || employees[0].status !== "active") {
                return res.status(401).json({
                    success: false,
                    message: "Employee account is unavailable"
                });
            }

            const employee = employees[0];

            if (Number(employee.branch_id) !== Number(req.user.branchId)) {
                return res.status(403).json({
                    success: false,
                    message: "Invalid branch access"
                });
            }

            return res.status(200).json({
                success: true,
                user: {
                    id: employee.employee_id,
                    employee_code: employee.employee_code,
                    name: employee.employee_name,
                    branch_id: employee.branch_id,
                    branch_code: employee.branch_code,
                    branch_name: employee.branch_name,
                    city: employee.city,
                    role: "employee"
                }
            });
        }

        return res.status(403).json({
            success: false,
            message: "Invalid user role"
        });

    } catch (error) {
        console.error("Get Me Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = {
    adminLogin,
    employeeLogin,
    getMe
};