const express = require("express");
const cors = require("cors");
require("dotenv").config();

const db = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const branchRoutes = require("./routes/branchRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const biltyRoutes = require("./routes/biltyRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const dispatchRoutes = require("./routes/dispatchRoutes");
const receivingRoutes = require("./routes/receivingRoutes");
const trackingRoutes = require("./routes/trackingRoutes");
const cashRecordRoutes = require("./routes/cashRecordRoutes");
const reportRoutes = require("./routes/reportRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const auditLogRoutes = require("./routes/auditLogRoutes");
const settingsRoutes = require("./routes/settingsRoutes");

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/admin/dashboard", dashboardRoutes);
app.use("/api/admin/branches", branchRoutes);
app.use("/api/admin/employees", employeeRoutes);
app.use("/api/employee", employeeRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/bilty", biltyRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/dispatch", dispatchRoutes);
app.use("/api/receiving", receivingRoutes);
app.use("/api/tracking", trackingRoutes);
app.use("/api/cash-records", cashRecordRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/audit-logs", auditLogRoutes);
app.use("/api/settings", settingsRoutes);

// Backend Test
app.get("/", (req, res) => {
    res.send("BiltySetu Backend is Running Successfully!");
});

// MySQL Database Test
app.get("/test-db", async (req, res) => {
    try {
        const [result] = await db.query("SELECT DATABASE() AS databaseName");

        res.json({
            success: true,
            message: "MySQL Connected Successfully!",
            database: result[0].databaseName
        });

    } catch (error) {
        console.error("Database Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Database Connection Failed"
        });
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`BiltySetu Backend running on port ${PORT}`);
});