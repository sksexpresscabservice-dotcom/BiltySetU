const { recordAuditLog } = require("./auditLogController");
const db = require("../config/db");
const crypto = require("crypto");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");
const fs = require("fs");
const path = require("path");

// ALLOWED CONSIGNMENT TYPES
const ALLOWED_CONSIGNMENT_TYPES = ["Bag", "Box", "FTL", "Nag"];

// BACKEND UPLOAD DIRECTORY
const BACKEND_DIR = path.resolve(__dirname, "..");
const BILTY_UPLOAD_DIR = path.join(
    BACKEND_DIR,
    "uploads",
    "bilties"
);


// GET CURRENT FINANCIAL YEAR
const getFinancialYear = () => {
    const now = new Date();

    const year = now.getFullYear();
    const month = now.getMonth();

    const startYear = month >= 3 ? year : year - 1;
    const endYear = startYear + 1;

    return `${startYear}-${String(endYear).slice(-2)}`;
};

// GENERATE FINANCIAL YEAR LR NUMBER
const generateLRNumber = (financialYear, serialNumber) => {
    return `LR/${financialYear}/${String(serialNumber).padStart(4, "0")}`;
};


// CHECK BOOKING ACCESS
const checkBookingAccess = (booking, user) => {
    if (user.role === "admin") {
        return true;
    }

    return (
        user.role === "employee" &&
        Number(booking.origin_branch_id) === Number(user.branchId)
    );
};


// CHECK BILTY ACCESS
const checkBiltyAccess = (bilty, user) => {
    if (user.role === "admin") {
        return true;
    }

    return (
        user.role === "employee" &&
        Number(bilty.origin_branch_id) === Number(user.branchId)
    );
};


// GENERATE BILTY PDF
const generateBiltyPDF = async (biltyData, pdfAbsolutePath) => {
    // GET COMPANY AND PDF SETTINGS
    const [settingsRows] = await db.query(
        `SELECT
            company_name,
            company_logo_path,
            phone,
            email,
            address,
            city,
            state,
            pincode,
            country,
            pdf_terms_conditions,
pdf_footer_text,
authorized_signatory,
show_company_name,
show_company_address,
show_company_phone,
show_company_email
         FROM settings
         WHERE setting_id = 1`
    );

    const companySettings = settingsRows[0] || {};

    await fs.promises.mkdir(BILTY_UPLOAD_DIR, {
        recursive: true
    });

    const qrText = `BILTYSETU:LR:${biltyData.lr_number}`;

    const qrDataURL = await QRCode.toDataURL(qrText, {
        errorCorrectionLevel: "H",
        width: 300,
        margin: 2
    });

    const qrBuffer = Buffer.from(
        qrDataURL.split(",")[1],
        "base64"
    );

    return new Promise((resolve, reject) => {

        const doc = new PDFDocument({
            size: "A4",
            margin: 45
        });

        const writeStream = fs.createWriteStream(pdfAbsolutePath);

        doc.on("error", reject);
        writeStream.on("error", reject);
        writeStream.on("finish", resolve);

        doc.pipe(writeStream);

// COMPANY LOGO
const logoPath = path.resolve(
    __dirname,
    "..",
    "..",
    "assets",
    "logo.png.jpeg"
);

// LOGO
doc.image(logoPath, 45, 35, {
    fit: [190, 75]
});
// COMPANY DETAILS BELOW QR CODE

let companyDetailsY = 125;

// COMPANY ADDRESS
if (Number(companySettings.show_company_address) === 1) {
    const companyAddress = [
        companySettings.address,
        companySettings.city,
        companySettings.state,
        companySettings.pincode,
        companySettings.country
    ].filter(Boolean).join(", ");

    if (companyAddress) {
        doc.fontSize(11)
           .font("Helvetica")
           .text(
               companyAddress,
               390,
               companyDetailsY,
               {
                   width: 170,
                   align: "center"
               }
           );

        companyDetailsY = doc.y + 2;
    }
}

// COMPANY PHONE
if (
    Number(companySettings.show_company_phone) === 1 &&
    companySettings.phone
) {
    doc.fontSize(12)
       .font("Helvetica")
       .text(
           `Phone: ${companySettings.phone}`,
           390,
           companyDetailsY,
           {
               width: 170,
               align: "center"
           }
       );

    companyDetailsY = doc.y + 2;
}

// COMPANY EMAIL
if (
    Number(companySettings.show_company_email) === 1 &&
    companySettings.email
) {
    doc.fontSize(12)
       .font("Helvetica")
       .text(
           `Email: ${companySettings.email}`,
           390,
           companyDetailsY,
           {
               width: 170,
               align: "center"
           }
       );
}

// QR CODE
doc.image(qrBuffer, 455, 35, {
    fit: [85, 85]
});

// LR DETAILS
doc.fontSize(11)
    .font("Helvetica-Bold")
    .text(
        `LR Number: ${biltyData.lr_number}`,
        45,
        125
    );

doc.font("Helvetica")
    .text(
        `Booking Number: ${biltyData.booking_number}`,
        45,
        142
    );

doc.text(
    `Generated At: ${new Date().toLocaleString("en-IN")}`,
    45,
    159
);

// HORIZONTAL LINE
doc.moveTo(45, 180)
    .lineTo(550, 180)
    .stroke();

// CONTINUE PDF BELOW HEADER
doc.y = 195;

      // SENDER AND RECEIVER DETAILS - SIDE BY SIDE

const leftX = 45;
const rightX = 310;
const columnWidth = 240;
const detailsY = doc.y;

// SENDER DETAILS - LEFT SIDE
doc.fontSize(13)
    .font("Helvetica-Bold")
    .text("SENDER DETAILS", leftX, detailsY);

doc.fontSize(10)
    .font("Helvetica");

const senderName = `Name: ${biltyData.sender_name}`;
const senderPhone = `Phone: ${biltyData.sender_phone}`;
const senderAddress = `Address: ${biltyData.sender_address}`;

doc.text(senderName, leftX, detailsY + 20, {
    width: columnWidth
});

doc.text(senderPhone, leftX, detailsY + 36, {
    width: columnWidth
});

const senderAddressY = detailsY + 52;

doc.text(senderAddress, leftX, senderAddressY, {
    width: columnWidth
});

const senderEndY = senderAddressY +
    doc.heightOfString(senderAddress, {
        width: columnWidth
    });

// RECEIVER DETAILS - RIGHT SIDE
doc.fontSize(13)
    .font("Helvetica-Bold")
    .text("RECEIVER DETAILS", rightX, detailsY);

doc.fontSize(10)
    .font("Helvetica");

const receiverName =
    `Name: ${biltyData.receiver_name || "N/A"}`;

const receiverPhone =
    `Phone: ${biltyData.receiver_phone || "N/A"}`;

const receiverAddress =
    `Address: ${biltyData.receiver_address || "N/A"}`;

doc.text(receiverName, rightX, detailsY + 20, {
    width: columnWidth
});

doc.text(receiverPhone, rightX, detailsY + 36, {
    width: columnWidth
});

const receiverAddressY = detailsY + 52;

doc.text(receiverAddress, rightX, receiverAddressY, {
    width: columnWidth
});

const receiverEndY = receiverAddressY +
    doc.heightOfString(receiverAddress, {
        width: columnWidth
    });

// MOVE BELOW BOTH COLUMNS
doc.y = Math.max(senderEndY, receiverEndY) + 20;

     // CONSIGNMENT DETAILS
doc.fontSize(13)
    .font("Helvetica-Bold")
    .text("CONSIGNMENT DETAILS", 45, doc.y);

doc.moveDown(0.5);

const tableTop = doc.y;
const rowHeight = 25;

const columns = [
    { title: "Consignment", x: 45, width: 115 },
    { title: "Quantity", x: 160, width: 75 },
    { title: "Rate", x: 235, width: 75 },
    { title: "Hamali", x: 310, width: 75 },
    { title: "Amount", x: 385, width: 100 }
];

// TABLE HEADER
doc.fontSize(9)
    .font("Helvetica-Bold");

columns.forEach(column => {
    doc.text(
        column.title,
        column.x,
        tableTop,
        { width: column.width, align: "center" }
    );
});

doc.moveTo(45, tableTop + 18)
    .lineTo(485, tableTop + 18)
    .stroke();

// TABLE ROWS
let rowY = tableTop + 25;

doc.font("Helvetica")
    .fontSize(9);

biltyData.items.forEach(item => {

    doc.text(
        item.consignment_type,
        45,
        rowY,
        { width: 115, align: "center" }
    );

    doc.text(
        String(item.quantity),
        160,
        rowY,
        { width: 75, align: "center" }
    );

    doc.text(
        `Rs. ${Number(item.rate).toFixed(2)}`,
        235,
        rowY,
        { width: 75, align: "center" }
    );

    doc.text(
        `Rs. ${Number(biltyData.hamali || 0).toFixed(2)}`,
        310,
        rowY,
        { width: 75, align: "center" }
    );

    doc.text(
        `Rs. ${Number(item.amount).toFixed(2)}`,
        385,
        rowY,
        { width: 100, align: "center" }
    );

    rowY += rowHeight;
});

doc.y = rowY + 5;
doc.moveDown(1);

        // PAYMENT DETAILS
        doc.fontSize(13)
            .font("Helvetica-Bold")
            .text("CHARGES DETAILS", 45, doc.y);

        doc.moveDown(0.5);

        doc.fontSize(10)
            .font("Helvetica");

        doc.text(
            `Total Charges: Rs. ${Number(biltyData.total_charges).toFixed(2)}`
        );

        doc.text(
            `Payment Terms: ${biltyData.payment_terms}`
        );

        doc.text(
            `Payment Status: ${biltyData.payment_status}`
        );

doc.moveDown(2);

// TERMS AND CONDITIONS FROM SETTINGS
if (companySettings.pdf_terms_conditions) {
    doc.moveDown(1);

    doc.fontSize(8)
       .font("Helvetica-Bold")
       .text("Terms & Conditions:");

    doc.fontSize(8)
       .font("Helvetica")
       .text(companySettings.pdf_terms_conditions, {
           width: 500,
           align: "left"
       });
}
// AUTHORIZED SIGNATORY FROM SETTINGS
if (companySettings.authorized_signatory) {
    doc.moveDown(1);

    doc.fontSize(9)
       .font("Helvetica-Bold")
       .text(
           `Authorized Signatory: ${companySettings.authorized_signatory}`,
           {
               width: 510,
               align: "right"
           }
       );
}
doc.fontSize(8)
    .font("Helvetica")
    .text(
       companySettings.pdf_footer_text ||
"This is a computer-generated Bilty / LR document. QR Code contains the LR reference only.",
        45,
        doc.y,
        {
            width: 510,
            align: "center",
            lineBreak: false
        }
    );

        doc.end();
    });
};


// 1. GENERATE NEW BILTY / LR
const createBilty = async (req, res) => {

    let connection;
    let transactionStarted = false;
    let pdfAbsolutePath = null;

    try {

        const bookingId = req.body.booking_id;

        if (
            !bookingId ||
            !Number.isInteger(Number(bookingId)) ||
            Number(bookingId) < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid booking_id is required"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // GET AND LOCK BOOKING
        const [bookings] = await connection.query(
            `SELECT
                b.*,
                ob.branch_name AS origin_branch_name,
                ob.city AS origin_city,
                db.branch_name AS destination_branch_name,
                db.city AS destination_city
             FROM bookings b
             INNER JOIN branches ob
                ON b.origin_branch_id = ob.branch_id
             INNER JOIN branches db
                ON b.destination_branch_id = db.branch_id
             WHERE b.booking_id = ?
             FOR UPDATE`,
            [bookingId]
        );

        if (bookings.length === 0) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const booking = bookings[0];

        // CHECK ACCESS
        if (!checkBookingAccess(booking, req.user)) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(403).json({
                success: false,
                message: "You do not have permission to generate this Bilty"
            });
        }

        // CHECK BOOKING STATUS
        if (booking.booking_status !== "booked") {

            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Bilty can only be generated for active bookings"
            });
        }

        // CHECK EXISTING BILTY
        const [existingBilty] = await connection.query(
            `SELECT bilty_id
             FROM bilty
             WHERE booking_id = ?
             LIMIT 1`,
            [bookingId]
        );

        if (existingBilty.length > 0) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                success: false,
                message: "Bilty already exists for this booking"
            });
        }

        // GET CONSIGNMENT ITEMS
        const [items] = await connection.query(
            `SELECT
                item_id,
                item_description AS consignment_type,
                quantity,
                rate,
                amount
             FROM booking_items
             WHERE booking_id = ?
             ORDER BY item_id ASC`,
            [bookingId]
        );

        if (items.length === 0) {

            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "No consignment items found for this booking"
            });
        }

        // VALIDATE CONSIGNMENT TYPES
        for (const item of items) {

            if (
                !ALLOWED_CONSIGNMENT_TYPES.includes(
                    item.consignment_type
                )
            ) {

                await connection.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: "Invalid consignment type found. Only Bag, Box, FTL and Nag are allowed."
                });
            }
        }

// GET CURRENT FINANCIAL YEAR
const financialYear = getFinancialYear();

// CREATE OR LOCK FINANCIAL YEAR SEQUENCE
await connection.query(
    `INSERT INTO bilty_sequences (
        financial_year,
        last_number
    )
    VALUES (?, 0)
    ON DUPLICATE KEY UPDATE
        financial_year = VALUES(financial_year)`,
    [financialYear]
);

// GET CURRENT SERIAL NUMBER WITH LOCK
const [sequences] = await connection.query(
    `SELECT last_number
     FROM bilty_sequences
     WHERE financial_year = ?
     FOR UPDATE`,
    [financialYear]
);

// INCREMENT SERIAL NUMBER
const serialNumber = Number(sequences[0].last_number) + 1;

await connection.query(
    `UPDATE bilty_sequences
     SET last_number = ?
     WHERE financial_year = ?`,
    [serialNumber, financialYear]
);

// GENERATE FINAL LR NUMBER
const lrNumber = generateLRNumber(
    financialYear,
    serialNumber
);

const fileName = `${lrNumber.replace(/\//g, "-")}.pdf`;

pdfAbsolutePath = path.join(
    BILTY_UPLOAD_DIR,
    fileName
);

const relativePdfPath = path.relative(
    BACKEND_DIR,
    pdfAbsolutePath
).replace(/\\/g, "/");

const biltyData = {
    ...booking,
    lr_number: lrNumber,
    items
};

// GENERATE PDF
await generateBiltyPDF(
    biltyData,
    pdfAbsolutePath
);

// INSERT FINAL BILTY RECORD
const [biltyResult] = await connection.query(
    `INSERT INTO bilty (
        booking_id,
        lr_number,
        pdf_path,
        bilty_status
    )
    VALUES (?, ?, ?, 'active')`,
    [
        bookingId,
        lrNumber,
        relativePdfPath
    ]
);

        await connection.commit();
        transactionStarted = false;
        await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "CREATE",
    entityType: "BILTY",
    entityId: biltyResult.insertId,
    newData: {
        booking_id: bookingId,
        lr_number: lrNumber,
        bilty_status: "active",
        total_consignment_items: items.length
    },
    ipAddress: req.ip
});

        return res.status(201).json({
            success: true,
            message: "Bilty / LR generated successfully",
            bilty_id: biltyResult.insertId,
            booking_id: bookingId,
            lr_number: lrNumber,
            total_consignment_items: items.length,
            consignment_items: items.map(
                item => item.consignment_type
            ),
            pdf_path: relativePdfPath
        });

    } catch (error) {

        if (connection && transactionStarted) {
            await connection.rollback();
        }

        if (pdfAbsolutePath) {
            await fs.promises.unlink(pdfAbsolutePath).catch(() => {});
        }

        console.error("Create Bilty Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate Bilty / LR"
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
};


const getAllBilties = async (req, res) => {
    try {
        let sql = `
            SELECT
                bi.bilty_id,
                bi.booking_id,
                bi.lr_number,
                bi.generated_at,
                bi.pdf_path,
                bi.bilty_status,

                b.booking_number,
                b.created_at AS booking_date,
                b.origin_branch_id,
                b.destination_branch_id,
                b.sender_name,
                b.sender_phone,
                b.total_charges,
                b.booking_status,

                ob.branch_name AS origin_branch_name,
                db.branch_name AS destination_branch_name,

                COALESCE(items.total_units, 0) AS total_units,

                dispatch_info.dispatch_date,
                receiving_info.receiving_date,

                CASE
                    WHEN bi.bilty_status = 'cancelled'
                         OR b.booking_status = 'cancelled'
                        THEN 'Cancelled'

                    WHEN dispatch_info.dispatch_count > 0
                         AND dispatch_info.received_dispatch_count =
                             dispatch_info.dispatch_count
                        THEN 'Received'

                    WHEN dispatch_info.has_in_transit = 1
                        THEN 'In Transit'

                    WHEN dispatch_info.has_dispatched = 1
                        THEN 'Dispatched'

                    ELSE 'Pending Dispatch'
                END AS status

            FROM bilty bi

            INNER JOIN bookings b
                ON bi.booking_id = b.booking_id

            LEFT JOIN branches ob
                ON b.origin_branch_id = ob.branch_id

            LEFT JOIN branches db
                ON b.destination_branch_id = db.branch_id

            LEFT JOIN (
                SELECT
                    booking_id,
                    SUM(quantity) AS total_units
                FROM booking_items
                GROUP BY booking_id
            ) items
                ON b.booking_id = items.booking_id

            LEFT JOIN (
                SELECT
                    di.booking_id,
                    MAX(d.dispatched_at) AS dispatch_date,
                    COUNT(DISTINCT d.dispatch_id) AS dispatch_count,

                    COUNT(DISTINCT CASE
                        WHEN d.dispatch_status = 'received'
                        THEN d.dispatch_id
                    END) AS received_dispatch_count,

                    MAX(CASE
                        WHEN d.dispatch_status = 'in_transit'
                        THEN 1 ELSE 0
                    END) AS has_in_transit,

                    MAX(CASE
                        WHEN d.dispatch_status = 'dispatched'
                        THEN 1 ELSE 0
                    END) AS has_dispatched

                FROM dispatch_items di

                INNER JOIN dispatch d
                    ON di.dispatch_id = d.dispatch_id

                GROUP BY di.booking_id
            ) dispatch_info
                ON b.booking_id = dispatch_info.booking_id

            LEFT JOIN (
                SELECT
                    ri.booking_id,
                    MAX(r.received_at) AS receiving_date

                FROM receiving_items ri

                INNER JOIN receiving r
                    ON ri.receiving_id = r.receiving_id

                GROUP BY ri.booking_id
            ) receiving_info
                ON b.booking_id = receiving_info.booking_id
        `;

        const params = [];

        // Employee can see only their own branch's records.
        if (req.user.role === "employee") {
            sql += ` WHERE b.origin_branch_id = ?`;
            params.push(req.user.branchId);
        }

        sql += ` ORDER BY bi.bilty_id DESC`;

        const [bilties] = await db.query(sql, params);

        return res.status(200).json({
            success: true,
            total: bilties.length,
            bilties
        });

    } catch (error) {
        console.error("Get All Bilties Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch bilty records."
        });
    }
};


// 3. GET SINGLE BILTY
const getBiltyById = async (req, res) => {

    try {

        const biltyId = req.params.id;

        const [bilties] = await db.query(
            `SELECT
                bi.*,
                b.booking_number,
                b.origin_branch_id,
                b.destination_branch_id,
                b.sender_name,
                b.sender_phone,
                b.sender_address,
                b.receiver_name,
                b.receiver_phone,
                b.receiver_address,
                b.total_charges,
                b.payment_terms,
                b.payment_status,
                b.remarks,
                ob.branch_name AS origin_branch_name,
                db.branch_name AS destination_branch_name
             FROM bilty bi
             INNER JOIN bookings b
                ON bi.booking_id = b.booking_id
             INNER JOIN branches ob
                ON b.origin_branch_id = ob.branch_id
             INNER JOIN branches db
                ON b.destination_branch_id = db.branch_id
             WHERE bi.bilty_id = ?
             LIMIT 1`,
            [biltyId]
        );

        if (bilties.length === 0) {

            return res.status(404).json({
                success: false,
                message: "Bilty not found"
            });
        }

        const bilty = bilties[0];

        if (!checkBiltyAccess(bilty, req.user)) {

            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this Bilty"
            });
        }

        const [items] = await db.query(
            `SELECT
                item_id,
                item_description AS consignment_type,
                quantity,
                rate,
                amount,
                created_at
             FROM booking_items
             WHERE booking_id = ?
             ORDER BY item_id ASC`,
            [bilty.booking_id]
        );

        return res.status(200).json({
            success: true,
            bilty,
            total_consignment_items: items.length,
            items
        });

    } catch (error) {

        console.error("Get Single Bilty Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch Bilty"
        });
    }
};


// 4. CANCEL BILTY
const cancelBilty = async (req, res) => {

    try {

        const biltyId = req.params.id;

        const [bilties] = await db.query(
            `SELECT
                bi.bilty_id,
                bi.bilty_status,
                b.origin_branch_id
             FROM bilty bi
             INNER JOIN bookings b
                ON bi.booking_id = b.booking_id
             WHERE bi.bilty_id = ?
             LIMIT 1`,
            [biltyId]
        );

        if (bilties.length === 0) {

            return res.status(404).json({
                success: false,
                message: "Bilty not found"
            });
        }

        const bilty = bilties[0];

        if (!checkBiltyAccess(bilty, req.user)) {

            return res.status(403).json({
                success: false,
                message: "You do not have permission to cancel this Bilty"
            });
        }

        if (bilty.bilty_status !== "active") {

            return res.status(400).json({
                success: false,
                message: "Only active Bilties can be cancelled"
            });
        }

        await db.query(
            `UPDATE bilty
             SET bilty_status = 'cancelled'
             WHERE bilty_id = ?`,
            [biltyId]
        );
        await recordAuditLog({
    user: {
        userId: req.user.userId,
        role: req.user.role
    },
    action: "CANCEL",
    entityType: "BILTY",
    entityId: biltyId,
    oldData: {
        bilty_status: bilty.bilty_status
    },
    newData: {
        bilty_status: "cancelled"
    },
    ipAddress: req.ip
});

        return res.status(200).json({
            success: true,
            message: "Bilty cancelled successfully"
        });

    } catch (error) {

        console.error("Cancel Bilty Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to cancel Bilty"
        });
    }
};


// 5. DOWNLOAD BILTY PDF
const downloadBiltyPDF = async (req, res) => {

    try {

        const biltyId = req.params.id;

        const [bilties] = await db.query(
         `SELECT
    bi.bilty_id,
    bi.pdf_path,
    bi.lr_number,
    b.*,
    ob.branch_name AS origin_branch_name,
    ob.city AS origin_city,
    db.branch_name AS destination_branch_name,
    db.city AS destination_city
 FROM bilty bi
 INNER JOIN bookings b
    ON bi.booking_id = b.booking_id
 INNER JOIN branches ob
    ON b.origin_branch_id = ob.branch_id
 INNER JOIN branches db
    ON b.destination_branch_id = db.branch_id
 WHERE bi.bilty_id = ?
 LIMIT 1`,
            [biltyId]
        );

        if (bilties.length === 0) {

            return res.status(404).json({
                success: false,
                message: "Bilty not found"
            });
        }

        const bilty = bilties[0];

        if (!checkBiltyAccess(bilty, req.user)) {

            return res.status(403).json({
                success: false,
                message: "You do not have permission to download this Bilty"
            });
        }

        if (!bilty.pdf_path) {

            return res.status(404).json({
                success: false,
                message: "Bilty PDF path not found"
            });
        }

        const pdfAbsolutePath = path.resolve(
            BACKEND_DIR,
            bilty.pdf_path
        );

        // PREVENT PATH TRAVERSAL
        if (
            !pdfAbsolutePath.startsWith(BACKEND_DIR + path.sep)
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid PDF path"
            });
        }

   // GET CONSIGNMENT ITEMS
const [items] = await db.query(
    `SELECT
        item_id,
        item_description AS consignment_type,
        quantity,
        rate,
        amount
     FROM booking_items
     WHERE booking_id = ?
     ORDER BY item_id ASC`,
    [bilty.booking_id]
);

// REGENERATE PDF WITH UPDATED LOGO
const biltyData = {
    ...bilty,
    items
};

await generateBiltyPDF(
    biltyData,
    pdfAbsolutePath
);

        return res.download(
            pdfAbsolutePath,
            `${bilty.lr_number}.pdf`
        );

    } catch (error) {

        console.error("Download Bilty PDF Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to download Bilty PDF"
        });
    }
};


module.exports = {
    createBilty,
    getAllBilties,
    getBiltyById,
    cancelBilty,
    downloadBiltyPDF
};