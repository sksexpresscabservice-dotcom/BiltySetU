require("dotenv").config();

const db = require("./config/db");
const bcrypt = require("bcryptjs");

const createAdmin = async () => {
    try {
        const adminName = process.env.ADMIN_NAME;
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;

        if (!adminName || !email || !password) {
            throw new Error(
                "Please set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in .env"
            );
        }

        if (password.length < 12) {
            throw new Error(
                "Admin password must be at least 12 characters long"
            );
        }

        const normalizedEmail = email.trim().toLowerCase();

        const [existingAdmin] = await db.query(
            "SELECT admin_id FROM admins WHERE email = ? LIMIT 1",
            [normalizedEmail]
        );

        if (existingAdmin.length > 0) {
            throw new Error("An admin account with this email already exists");
        }

        const passwordHash = await bcrypt.hash(password, 12);

        await db.query(
            `INSERT INTO admins
             (admin_name, email, password_hash, status)
             VALUES (?, ?, ?, 'active')`,
            [adminName.trim(), normalizedEmail, passwordHash]
        );

        console.log("Admin account created successfully!");

    } catch (error) {
        console.error("Admin Creation Error:", error.message);

    } finally {
        await db.end();
    }
};

createAdmin();