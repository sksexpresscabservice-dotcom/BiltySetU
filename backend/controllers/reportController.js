const db = require("../config/db");

// COMMON DATE VALIDATION
const isValidDate = (date) => {
    if (!date) return true;

    return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        !isNaN(Date.parse(date)) &&
        new Date(date).toISOString().slice(0, 10) === date;
};

// COMMON REPORT FILTER
const getReportFilters = (req) => {
    const { start_date, end_date, branch_id } = req.query;

    if (
        !isValidDate(start_date) ||
        !isValidDate(end_date)
    ) {
        return {
            error: "Invalid date format. Use YYYY-MM-DD"
        };
    }

    if (start_date && end_date && start_date > end_date) {
        return {
            error: "Start date cannot be after end date"
        };
    }

    let branchId = null;

    if (req.user.role === "employee") {
        branchId = Number(req.user.branchId);
    } else if (branch_id) {
        branchId = Number(branch_id);

        if (!Number.isInteger(branchId) || branchId <= 0) {
            return {
                error: "Valid branch ID is required"
            };
        }
    }

    return {
        start_date,
        end_date,
        branchId
    };
};

// 1. BOOKING REPORT
const getBookingReport = async (req, res) => {
    try {
        const filters = getReportFilters(req);

        if (filters.error) {
            return res.status(400).json({
                success: false,
                message: filters.error
            });
        }

        let query = `
            SELECT
                b.booking_id,
                b.booking_number,
                b.created_at,
                b.sender_name,
                b.sender_phone,
                b.receiver_name,
                b.receiver_phone,
                b.total_charges,
                b.payment_terms,
                b.payment_status,
                b.booking_status,
                origin.branch_name AS origin_branch,
                destination.branch_name AS destination_branch
            FROM bookings b
            INNER JOIN branches origin
                ON b.origin_branch_id = origin.branch_id
            INNER JOIN branches destination
                ON b.destination_branch_id = destination.branch_id
            WHERE 1 = 1
        `;

        const params = [];

        if (filters.branchId) {
            query += " AND (b.origin_branch_id = ? OR b.destination_branch_id = ?)";
            params.push(filters.branchId, filters.branchId);
        }

        if (filters.start_date) {
            query += " AND b.created_at >= ?";
            params.push(filters.start_date + " 00:00:00");
        }

        if (filters.end_date) {
            query += " AND b.created_at < DATE_ADD(?, INTERVAL 1 DAY)";
            params.push(filters.end_date);
        }

        query += " ORDER BY b.created_at DESC";

        const [rows] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            report: "Booking Report",
            total: rows.length,
            bookings: rows
        });

    } catch (error) {
        console.error("Booking Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate booking report"
        });
    }
};

// 2. BILTY / LR REPORT
const getBiltyReport = async (req, res) => {
    try {
        const filters = getReportFilters(req);

        if (filters.error) {
            return res.status(400).json({
                success: false,
                message: filters.error
            });
        }

        let query = `
            SELECT
                bt.bilty_id,
                bt.lr_number,
                bt.generated_at,
                bt.pdf_path,
                bt.bilty_status,
                b.booking_id,
                b.booking_number,
                b.total_charges,
                origin.branch_name AS origin_branch,
                destination.branch_name AS destination_branch
            FROM bilty bt
            INNER JOIN bookings b
                ON bt.booking_id = b.booking_id
            INNER JOIN branches origin
                ON b.origin_branch_id = origin.branch_id
            INNER JOIN branches destination
                ON b.destination_branch_id = destination.branch_id
            WHERE 1 = 1
        `;

        const params = [];

        if (filters.branchId) {
            query += " AND (b.origin_branch_id = ? OR b.destination_branch_id = ?)";
            params.push(filters.branchId, filters.branchId);
        }

        if (filters.start_date) {
            query += " AND bt.generated_at >= ?";
            params.push(filters.start_date + " 00:00:00");
        }

        if (filters.end_date) {
            query += " AND bt.generated_at < DATE_ADD(?, INTERVAL 1 DAY)";
            params.push(filters.end_date);
        }

        query += " ORDER BY bt.generated_at DESC";

        const [rows] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            report: "Bilty / LR Report",
            total: rows.length,
            biltys: rows
        });

    } catch (error) {
        console.error("Bilty Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate bilty report"
        });
    }
};

// 3. CASH COLLECTION REPORT
const getCashCollectionReport = async (req, res) => {
    try {
        const filters = getReportFilters(req);

        if (filters.error) {
            return res.status(400).json({
                success: false,
                message: filters.error
            });
        }

        let query = `
            SELECT
                p.payment_id,
                p.booking_id,
                b.booking_number,
                p.amount,
                p.payment_method,
                p.payment_status,
                p.payment_date,
                p.remarks,
                br.branch_name
            FROM payments p
            INNER JOIN bookings b
                ON p.booking_id = b.booking_id
            INNER JOIN branches br
                ON b.origin_branch_id = br.branch_id
            WHERE p.payment_method = 'cash'
        `;

        const params = [];

        if (filters.branchId) {
            query += " AND b.origin_branch_id = ?";
            params.push(filters.branchId);
        }

        if (filters.start_date) {
            query += " AND p.payment_date >= ?";
            params.push(filters.start_date + " 00:00:00");
        }

        if (filters.end_date) {
            query += " AND p.payment_date < DATE_ADD(?, INTERVAL 1 DAY)";
            params.push(filters.end_date);
        }

        query += " ORDER BY p.payment_date DESC";

        const [rows] = await db.query(query, params);

        const totalCollection = rows
            .filter(row => row.payment_status === "successful")
            .reduce((sum, row) => sum + Number(row.amount), 0);

        return res.status(200).json({
            success: true,
            report: "Cash Collection Report",
            total_records: rows.length,
            total_collection: totalCollection,
            payments: rows
        });

    } catch (error) {
        console.error("Cash Collection Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate cash collection report"
        });
    }
};

// 4. CASH DEPOSIT REPORT
const getCashDepositReport = async (req, res) => {
    try {
        const filters = getReportFilters(req);

        if (filters.error) {
            return res.status(400).json({
                success: false,
                message: filters.error
            });
        }

        let query = `
            SELECT
                cd.deposit_id,
                cd.branch_id,
                br.branch_name,
                cd.deposit_amount,
                cd.deposit_date,
                cd.remarks,
                e.employee_name,
                a.admin_name
            FROM cash_deposits cd
            INNER JOIN branches br
                ON cd.branch_id = br.branch_id
            LEFT JOIN employees e
                ON cd.deposited_by_employee_id = e.employee_id
            LEFT JOIN admins a
                ON cd.deposited_by_admin_id = a.admin_id
            WHERE 1 = 1
        `;

        const params = [];

        if (filters.branchId) {
            query += " AND cd.branch_id = ?";
            params.push(filters.branchId);
        }

        if (filters.start_date) {
            query += " AND cd.deposit_date >= ?";
            params.push(filters.start_date + " 00:00:00");
        }

        if (filters.end_date) {
            query += " AND cd.deposit_date < DATE_ADD(?, INTERVAL 1 DAY)";
            params.push(filters.end_date);
        }

        query += " ORDER BY cd.deposit_date DESC";

        const [rows] = await db.query(query, params);

        const totalDeposit = rows.reduce(
            (sum, row) => sum + Number(row.deposit_amount),
            0
        );

        return res.status(200).json({
            success: true,
            report: "Cash Deposit Report",
            total_records: rows.length,
            total_deposit: totalDeposit,
            deposits: rows
        });

    } catch (error) {
        console.error("Cash Deposit Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate cash deposit report"
        });
    }
};

// 5. DISPATCH REPORT
const getDispatchReport = async (req, res) => {
    try {
        const filters = getReportFilters(req);

        if (filters.error) {
            return res.status(400).json({
                success: false,
                message: filters.error
            });
        }

        let query = `
            SELECT
                d.dispatch_id,
                d.dispatch_number,
                d.from_branch_id,
                d.to_branch_id,
                origin.branch_name AS from_branch,
                destination.branch_name AS to_branch,
                d.transport_mode,
                d.vehicle_number,
                d.driver_name,
                d.dispatch_status,
                d.dispatched_at,
                d.expected_arrival,
                d.created_at,
                COUNT(di.booking_id) AS total_bookings
            FROM dispatch d
            INNER JOIN branches origin
                ON d.from_branch_id = origin.branch_id
            INNER JOIN branches destination
                ON d.to_branch_id = destination.branch_id
            LEFT JOIN dispatch_items di
                ON d.dispatch_id = di.dispatch_id
            WHERE 1 = 1
        `;

        const params = [];

        if (filters.branchId) {
            query += " AND (d.from_branch_id = ? OR d.to_branch_id = ?)";
            params.push(filters.branchId, filters.branchId);
        }

        if (filters.start_date) {
            query += " AND d.created_at >= ?";
            params.push(filters.start_date + " 00:00:00");
        }

        if (filters.end_date) {
            query += " AND d.created_at < DATE_ADD(?, INTERVAL 1 DAY)";
            params.push(filters.end_date);
        }

        query += `
            GROUP BY d.dispatch_id
            ORDER BY d.created_at DESC
        `;

        const [rows] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            report: "Dispatch Report",
            total: rows.length,
            dispatches: rows
        });

    } catch (error) {
        console.error("Dispatch Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate dispatch report"
        });
    }
};

// 6. RECEIVING REPORT
const getReceivingReport = async (req, res) => {
    try {
        const filters = getReportFilters(req);

        if (filters.error) {
            return res.status(400).json({
                success: false,
                message: filters.error
            });
        }

        let query = `
            SELECT
                r.receiving_id,
                r.receiving_number,
                r.dispatch_id,
                d.dispatch_number,
                d.from_branch_id,
                d.to_branch_id,
                origin.branch_name AS from_branch,
                destination.branch_name AS to_branch,
                r.receiving_status,
                r.received_at,
                r.remarks,
                COUNT(ri.booking_id) AS total_bookings
            FROM receiving r
            INNER JOIN dispatch d
                ON r.dispatch_id = d.dispatch_id
            INNER JOIN branches origin
                ON d.from_branch_id = origin.branch_id
            INNER JOIN branches destination
                ON d.to_branch_id = destination.branch_id
            LEFT JOIN receiving_items ri
                ON r.receiving_id = ri.receiving_id
            WHERE 1 = 1
        `;

        const params = [];

        if (filters.branchId) {
            query += " AND (d.from_branch_id = ? OR d.to_branch_id = ?)";
            params.push(filters.branchId, filters.branchId);
        }

        if (filters.start_date) {
            query += " AND r.received_at >= ?";
            params.push(filters.start_date + " 00:00:00");
        }

        if (filters.end_date) {
            query += " AND r.received_at < DATE_ADD(?, INTERVAL 1 DAY)";
            params.push(filters.end_date);
        }

        query += `
            GROUP BY r.receiving_id
            ORDER BY r.received_at DESC
        `;

        const [rows] = await db.query(query, params);

        return res.status(200).json({
            success: true,
            report: "Receiving Report",
            total: rows.length,
            receivings: rows
        });

    } catch (error) {
        console.error("Receiving Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate receiving report"
        });
    }
};

module.exports = {
    getBookingReport,
    getBiltyReport,
    getCashCollectionReport,
    getCashDepositReport,
    getDispatchReport,
    getReceivingReport
};