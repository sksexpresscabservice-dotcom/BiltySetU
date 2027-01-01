const db = require("../config/db");

// ADMIN DASHBOARD
const getAdminDashboard = async (req, res) => {
    try {
        const [
            [bookingResult],
            [biltyResult],
            [branchResult],
            [employeeResult],
            [parcelResult]
        ] = await Promise.all([

            // TOTAL BOOKINGS
            db.query(
                `SELECT COUNT(*) AS totalBookings
                 FROM bookings`
            ),

            // TOTAL BILTIES GENERATED
            db.query(
                `SELECT COUNT(*) AS totalBilties
                 FROM bilty
                 WHERE bilty_status = 'active'`
            ),

            // TOTAL BRANCHES
            db.query(
                `SELECT COUNT(*) AS totalBranches
                 FROM branches`
            ),

            // TOTAL EMPLOYEES
            db.query(
                `SELECT COUNT(*) AS totalEmployees
                 FROM employees`
            ),

            // TOTAL PARCELS
            db.query(
                `SELECT COALESCE(SUM(bi.quantity), 0) AS totalParcels
                 FROM booking_items bi
                 INNER JOIN bookings b
                 ON bi.booking_id = b.booking_id
                 WHERE b.booking_status != 'cancelled'`
            )
        ]);

        return res.status(200).json({
            success: true,
            message: "Admin Dashboard Data Retrieved Successfully",

            dashboard: {
                totalBookings: bookingResult[0].totalBookings,
                totalBilties: biltyResult[0].totalBilties,
                totalBranches: branchResult[0].totalBranches,
                totalEmployees: employeeResult[0].totalEmployees,
                totalParcels: parcelResult[0].totalParcels
            }
        });

    } catch (error) {
        console.error("Admin Dashboard Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch Admin Dashboard Data"
        });
    }
};

module.exports = {
    getAdminDashboard
};