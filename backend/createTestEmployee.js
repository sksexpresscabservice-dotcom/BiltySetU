require("dotenv").config();

const db = require("./config/db");
const bcrypt = require("bcryptjs");

const createTestEmployee = async () => {
    try {
        const employeeCode = "TEST-EMP-001";
        const employeeName = "Test Employee";
        const branchId = 1;
        const email = "testemployee@biltysetu.local";
        const phone = "0000000001";

        const employeePassword = "TestEmployee@2026";

        const [existing] = await db.query(
            `SELECT employee_id
             FROM employees
             WHERE employee_code = ? OR email = ?
             LIMIT 1`,
            [employeeCode, email]
        );

        if (existing.length > 0) {
            throw new Error("Test Employee already exists");
        }

        const [branches] = await db.query(
            `SELECT branch_id
             FROM branches
             WHERE branch_id = ? AND status = 'active'`,
            [branchId]
        );

        if (branches.length === 0) {
            throw new Error("Active Test Branch not found");
        }

        const passwordHash = await bcrypt.hash(
            employeePassword,
            12
        );

        await db.query(
            `INSERT INTO employees
             (employee_code, branch_id, employee_name,
              email, phone, password_hash, status)
             VALUES (?, ?, ?, ?, ?, ?, 'active')`,
            [
                employeeCode,
                branchId,
                employeeName,
                email,
                phone,
                passwordHash
            ]
        );

        console.log("Test Employee created successfully!");
        console.log("Employee Code:", employeeCode);

    } catch (error) {
        console.error("Employee Creation Error:", error.message);

    } finally {
        await db.end();
    }
};

createTestEmployee();