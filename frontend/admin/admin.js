const API_URL = "http://localhost:5000/api";

// GET ELEMENTS
const loginForm = document.getElementById("loginForm");
const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("password");
const message = document.getElementById("message");

// PASSWORD SHOW / HIDE
if (togglePassword && passwordInput) {
    togglePassword.addEventListener("click", () => {
        if (passwordInput.type === "password") {
            passwordInput.type = "text";
        } else {
            passwordInput.type = "password";
        }
    });
}

// ADMIN LOGIN
if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

     const email = document.getElementById("email").value.trim();
        const password = passwordInput.value;
        const remember = document.getElementById("remember").checked;

        if (!email || !password) {
            message.textContent = "Please enter email and password.";
            return;
        }

        try {
            message.textContent = "Please wait...";

            const response = await fetch(`${API_URL}/auth/admin/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                message.textContent = data.message || "Login failed.";
                return;
            }

            // CLEAR OLD LOGIN DATA
            localStorage.removeItem("adminToken");
            sessionStorage.removeItem("adminToken");
            localStorage.removeItem("adminUser");
            sessionStorage.removeItem("adminUser");

            // SAVE LOGIN DATA
            const storage = remember ? localStorage : sessionStorage;

            storage.setItem("adminToken", data.token);
            storage.setItem("adminUser", JSON.stringify(data.user));

            message.textContent = "Login successful!";

            // OPEN ADMIN DASHBOARD
            window.location.href = "dashboard.html";

        } catch (error) {
            console.error("Admin Login Error:", error);
            message.textContent = "Unable to connect to server.";
        }
    });
}

// ADMIN LOGOUT
const logoutLink = document.querySelector('.sidebar a[href="index.html"]');

if (logoutLink) {
    logoutLink.addEventListener("click", () => {
        localStorage.removeItem("adminToken");
        sessionStorage.removeItem("adminToken");
        localStorage.removeItem("adminUser");
        sessionStorage.removeItem("adminUser");
    });
}
// ==================================
// ADMIN DASHBOARD API
// ==================================

async function loadAdminDashboard() {

    const token =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    if (!token) {
        window.location.href = "index.html";
        return;
    }

    try {

        const response = await fetch(
            `${API_URL}/admin/dashboard/`,
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (response.status === 401 || response.status === 403) {
            alert("Session expired or access denied. Please login again.");

            localStorage.removeItem("adminToken");
            sessionStorage.removeItem("adminToken");

            window.location.href = "index.html";
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Dashboard data could not load.");
        }

        const dashboard = data.dashboard;

        document.getElementById("totalBookings").textContent =
            dashboard.totalBookings ?? 0;

        document.getElementById("totalBilties").textContent =
            dashboard.totalBilties ?? 0;

        document.getElementById("totalBranches").textContent =
            dashboard.totalBranches ?? 0;

        document.getElementById("totalEmployees").textContent =
            dashboard.totalEmployees ?? 0;

        document.getElementById("totalParcels").textContent =
            dashboard.totalParcels ?? 0;

    } catch (error) {

        console.error("Dashboard Error:", error);

        alert("Unable to load Dashboard data. Please check the server.");

    }
}


// RUN ONLY ON ADMIN DASHBOARD
if (document.getElementById("totalBookings")) {
    loadAdminDashboard();
}
// BRANCH MANAGEMENT - LOAD ALL BRANCHES
async function loadBranches() {

    const token =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    const tableBody = document.getElementById("branchTableBody");
    const totalBranches = document.getElementById("totalBranches");

    if (!tableBody) return;

    if (!token) {
        window.location.href = "index.html";
        return;
    }

    try {

        const response = await fetch(`${API_URL}/admin/branches/`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load branches.");
        }

        tableBody.innerHTML = "";

        totalBranches.textContent =
            data.total ?? data.branches.length;

        if (data.branches.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6">No branches found.</td>
                </tr>
            `;
            return;
        }

        data.branches.forEach(branch => {

            const row = document.createElement("tr");

            row.dataset.branchId = branch.branch_id;

            const values = [
                branch.branch_name,
                branch.branch_code,
                `${branch.address}, ${branch.city}, ${branch.state}`,
                branch.phone,
                branch.email || "N/A"
            ];

            values.forEach(value => {

                const cell = document.createElement("td");
                cell.textContent = value || "N/A";
                row.appendChild(cell);

            });

           // ACTION CELL
const actionCell = document.createElement("td");
actionCell.className = "action-cell";

// DELETE BUTTON
const deleteButton = document.createElement("button");

deleteButton.textContent = "Delete";
deleteButton.className = "delete";

deleteButton.addEventListener("click", function () {
    deleteEmployee(
        employee.employee_id,
        employee.employee_name
    );
});

actionCell.appendChild(deleteButton);

row.appendChild(actionCell);

            tableBody.appendChild(row);

        });

    } catch (error) {

        console.error("Load Branches Error:", error);

        tableBody.innerHTML = `
            <tr>
                <td colspan="6">Unable to load branches.</td>
            </tr>
        `;

    }
}
// LOAD BRANCHES WHEN BRANCH MANAGEMENT PAGE OPENS
if (document.getElementById("branchTableBody")) {
    loadBranches();
}

// ADD NEW BRANCH
const branchForm = document.getElementById("branchForm");

if (branchForm) {

    branchForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const token =
            localStorage.getItem("adminToken") ||
            sessionStorage.getItem("adminToken");

        const branchData = {
            branch_name: document.getElementById("branchName").value.trim(),
            phone: document.getElementById("branchPhone").value.trim(),
            email: document.getElementById("branchEmail").value.trim() || null,
            address: document.getElementById("branchAddress").value.trim(),
            city: document.getElementById("branchCity").value.trim(),
            state: document.getElementById("branchState").value.trim(),
            pincode: document.getElementById("branchPincode").value.trim() || null,
            country: "India"
        };

        const saveButton = document.getElementById("saveBranchBtn");

        try {

            saveButton.disabled = true;
            saveButton.textContent = "Saving...";

            const response = await fetch(`${API_URL}/admin/branches/`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(branchData)
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to save branch.");
            }

            alert(
    `Branch saved successfully! Branch Code: ${data.branch_code}`
);

            branchForm.reset();

            loadBranches();

        } catch (error) {

            console.error("Save Branch Error:", error);
            alert(error.message || "Unable to save branch.");

        } finally {

            saveButton.disabled = false;
            saveButton.textContent = "Save Branch";

        }

    });

}
// LOAD BRANCHES IN EMPLOYEE FORM
async function loadEmployeeBranches() {

    const token =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    const branchSelect = document.getElementById("employeeBranch");

    if (!branchSelect) return;

    try {

        const response = await fetch(`${API_URL}/admin/branches/`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load branches.");
        }

        branchSelect.innerHTML = '<option value="">Select Branch</option>';

        data.branches
            .filter(branch => branch.status === "active")
            .forEach(branch => {

                const option = document.createElement("option");

                option.value = branch.branch_id;
                option.textContent =
                    `${branch.branch_name} (${branch.branch_code})`;

                option.dataset.code = branch.branch_code;

                branchSelect.appendChild(option);

            });

    } catch (error) {

        console.error("Employee Branch Loading Error:", error);

        branchSelect.innerHTML =
            '<option value="">Unable to load branches</option>';

    }
}

// DELETE EMPLOYEE (DEACTIVATE ACCOUNT)
async function deleteEmployee(employeeId, employeeName) {

    const token =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    const confirmDelete = confirm(
        `Are you sure you want to delete ${employeeName}?\n\nTheir account will be deactivated and they will no longer be able to log in.`
    );

    if (!confirmDelete) return;

    try {

        const response = await fetch(
            `${API_URL}/admin/employees/${employeeId}`,
            {
                method: "DELETE",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to delete employee.");
        }

        alert("Employee account deactivated successfully!");

        loadEmployees();

    } catch (error) {

        console.error("Delete Employee Error:", error);

        alert(error.message || "Unable to delete employee.");

    }
}
// RUN ONLY ON EMPLOYEE MANAGEMENT PAGE
if (document.getElementById("employeeBranch")) {
    loadEmployeeBranches();
}

// EMPLOYEE SEARCH
const employeeSearch = document.getElementById("employeeSearch");
const clearEmployeeSearch = document.getElementById("clearEmployeeSearch");

if (employeeSearch) {

    employeeSearch.addEventListener("input", function () {

        const searchValue = this.value.trim().toLowerCase();

        const rows = document.querySelectorAll(
            "#employeeTableBody tr"
        );

        rows.forEach(row => {

            const employeeName =
                row.cells[0]?.textContent.toLowerCase() || "";

            row.style.display =
                employeeName.includes(searchValue) ? "" : "none";

        });

    });
}

if (clearEmployeeSearch) {

    clearEmployeeSearch.addEventListener("click", function () {

        employeeSearch.value = "";

        employeeSearch.dispatchEvent(
            new Event("input")
        );

    });

}

// SHOW / HIDE EMPLOYEE PASSWORD
const toggleEmployeePassword =
    document.getElementById("toggleEmployeePassword");

const employeePasswordInput =
    document.getElementById("employeePassword");

if (toggleEmployeePassword && employeePasswordInput) {

    toggleEmployeePassword.addEventListener("click", function () {

        const isHidden =
            employeePasswordInput.type === "password";

        employeePasswordInput.type =
            isHidden ? "text" : "password";

        this.textContent =
            isHidden ? "Hide" : "Show";

    });

}

// OPEN / CLOSE ADD EMPLOYEE FORM
const addEmployeeBtn = document.querySelector(
    'a[href="#add-employee"]'
);

const addEmployeePanel = document.getElementById("add-employee");

if (addEmployeeBtn && addEmployeePanel) {

    addEmployeePanel.style.display = "none";

    addEmployeeBtn.addEventListener("click", function (event) {
        event.preventDefault();

        if (addEmployeePanel.style.display === "none") {
            addEmployeePanel.style.display = "grid";

            addEmployeePanel.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        } else {
            addEmployeePanel.style.display = "none";
        }
    });
}
// ADD NEW EMPLOYEE
const employeeForm = document.getElementById("employeeForm");

if (employeeForm) {

    employeeForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const token =
            localStorage.getItem("adminToken") ||
            sessionStorage.getItem("adminToken");

        const employeeData = {
            employee_code: document.getElementById("employeeCode").value.trim(),
            branch_id: document.getElementById("employeeBranch").value,
            employee_name: document.getElementById("employeeName").value.trim(),
            email: document.getElementById("employeeEmail").value.trim() || null,
            phone: document.getElementById("employeeMobile").value.trim(),
            password: document.getElementById("employeePassword").value
        };

        try {

            const response = await fetch(`${API_URL}/admin/employees/`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(employeeData)
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to save employee.");
            }

            alert("Employee created successfully!");

            employeeForm.reset();

            loadEmployees();

        } catch (error) {

            console.error("Save Employee Error:", error);

            alert(error.message || "Unable to save employee.");

        }

    });

}
// LOAD ALL EMPLOYEES
async function loadEmployees() {

    const token =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    const tableBody = document.getElementById("employeeTableBody");
    const totalEmployees = document.getElementById("totalEmployees");

    if (!tableBody) return;

    try {

        const response = await fetch(`${API_URL}/admin/employees/`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const data = await response.json();
        console.log("Employees API Status:", response.status);
console.log("Employees API Data:", data);

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load employees.");
        }

        tableBody.innerHTML = "";

        totalEmployees.textContent = data.total ?? data.employees.length;

        if (data.employees.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="8">No employees found.</td>
                </tr>
            `;
            return;
        }

        data.employees.forEach(employee => {

            const row = document.createElement("tr");

            const values = [
                employee.employee_name,
                employee.branch_code || "—",
                employee.employee_code,
                employee.phone,
                employee.email || "N/A",
                employee.branch_name,
                employee.status
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value || "N/A";
                row.appendChild(cell);
            });

            // ACTION CELL
const actionCell = document.createElement("td");
actionCell.className = "action-cell";

// DELETE BUTTON
const deleteButton = document.createElement("button");

deleteButton.textContent = "Delete";
deleteButton.className = "delete";

deleteButton.addEventListener("click", function () {
    deleteEmployee(
        employee.employee_id,
        employee.employee_name
    );
});

actionCell.appendChild(deleteButton);

row.appendChild(actionCell);

            tableBody.appendChild(row);

        });

    } catch (error) {

        console.error("Load Employees Error:", error);

        tableBody.innerHTML = `
            <tr>
                <td colspan="8">Unable to load employees.</td>
            </tr>
        `;

    }
}

// UPDATE EMPLOYEE STATUS
async function updateEmployeeStatus(employeeId, currentStatus) {

    const token =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    const newStatus =
        currentStatus === "active" ? "inactive" : "active";

    const confirmChange = confirm(
        `Are you sure you want to ${newStatus} this employee?`
    );

    if (!confirmChange) return;

    try {

        const response = await fetch(
            `${API_URL}/admin/employees/${employeeId}/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    status: newStatus
                })
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to update employee status.");
        }

        alert(`Employee ${newStatus} successfully!`);

        loadEmployees();

    } catch (error) {

        console.error("Update Employee Status Error:", error);

        alert(error.message || "Unable to update employee status.");

    }
}

// RUN ONLY ON EMPLOYEE MANAGEMENT PAGE
if (document.getElementById("employeeTableBody")) {
    loadEmployees();
}

/* =====================================================
   BOOKING MANAGEMENT
   ADD THIS CODE AT THE VERY END OF admin.js
===================================================== */

if (document.getElementById("bookingTableBody")) {

    const bookingTableBody = document.getElementById("bookingTableBody");
    const bookingTotalCount = document.getElementById("bookingTotalCount");
    const bookingSearch = document.getElementById("bookingSearch");
    const bookingStatusFilter = document.getElementById("bookingStatusFilter");
    const bookingMessage = document.getElementById("bookingMessage");

    const bookingModal = document.getElementById("bookingDetailsModal");
    const bookingDetailsContent = document.getElementById("bookingDetailsContent");
    const closeBookingModal = document.getElementById("closeBookingModal");

    let allBookings = [];

    const bookingToken =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    // HTML SAFE TEXT
    function escapeBookingHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    // FORMAT DATE
    function formatBookingDate(dateValue) {
        if (!dateValue) return "-";

        const date = new Date(dateValue);

        if (isNaN(date.getTime())) return "-";

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    // FORMAT AMOUNT
    function formatBookingAmount(amount) {
        return "₹" + Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    // STATUS BADGE
    function bookingStatusBadge(status) {
        const safeStatus = String(status || "pending").toLowerCase();

        const allowedStatuses = [
            "booked", "cancelled", "completed",
            "paid", "pending", "partial", "refunded"
        ];

        const statusClass = allowedStatuses.includes(safeStatus)
            ? safeStatus
            : "pending";

        return `
            <span class="status-badge status-${statusClass}">
                ${escapeBookingHTML(safeStatus.replaceAll("_", " "))}
            </span>
        `;
    }

    // PAYMENT TERMS LABEL
    function bookingPaymentLabel(value) {
        const labels = {
            paid: "Paid",
            to_pay: "To Pay",
            to_be_billed: "To Be Billed"
        };

        return labels[value] || value || "-";
    }

    // SHOW MESSAGE
    function showBookingMessage(message) {
        bookingMessage.textContent = message;
        bookingMessage.style.display = "block";
    }

    // HIDE MESSAGE
    function hideBookingMessage() {
        bookingMessage.textContent = "";
        bookingMessage.style.display = "none";
    }

    // LOAD ALL BOOKINGS
    async function loadBookingManagement() {

        if (!bookingToken) {
            showBookingMessage("Admin login token not found. Please login again.");
            bookingTableBody.innerHTML = `
                <tr>
                    <td colspan="11" class="empty-row">
                        Please login again.
                    </td>
                </tr>
            `;
            return;
        }

        bookingTableBody.innerHTML = `
            <tr>
                <td colspan="11" class="empty-row">
                    Loading bookings...
                </td>
            </tr>
        `;

        hideBookingMessage();

        try {

            const response = await fetch(`${API_URL}/bookings`, {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${bookingToken}`
                }
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to load bookings.");
            }

            allBookings = Array.isArray(result.bookings)
                ? result.bookings
                : [];

            if (bookingTotalCount) {
                bookingTotalCount.textContent =
                    result.total ?? allBookings.length;
            }

            displayBookingManagement();

        } catch (error) {

            console.error("Booking Management Error:", error);

            showBookingMessage(error.message || "Unable to fetch bookings.");

            bookingTableBody.innerHTML = `
                <tr>
                    <td colspan="11" class="empty-row">
                        Failed to load bookings.
                    </td>
                </tr>
            `;
        }
    }

    // DISPLAY BOOKINGS
    function displayBookingManagement() {

        const searchText = bookingSearch.value.trim().toLowerCase();
        const selectedStatus = bookingStatusFilter.value.toLowerCase();

        const filteredBookings = allBookings.filter(booking => {

            const searchContent = [
                booking.booking_number,
                booking.sender_name,
                booking.sender_phone,
                booking.origin_branch_name,
                booking.destination_branch_name
            ].join(" ").toLowerCase();

            const matchesSearch = searchContent.includes(searchText);

            const matchesStatus =
                !selectedStatus ||
                String(booking.booking_status).toLowerCase() === selectedStatus;

            return matchesSearch && matchesStatus;
        });

        if (filteredBookings.length === 0) {

            bookingTableBody.innerHTML = `
                <tr>
                    <td colspan="11" class="empty-row">
                        No booking records found.
                    </td>
                </tr>
            `;

            return;
        }

        bookingTableBody.innerHTML = filteredBookings.map(booking => {

            const bookingId = Number(booking.booking_id);
            const status = String(booking.booking_status || "").toLowerCase();

            return `
                <tr>

                    <td>
                        <span class="branch-name">
                            ${escapeBookingHTML(booking.booking_number)}
                        </span>
                    </td>

                    <td>${formatBookingDate(booking.created_at)}</td>

                    <td>${escapeBookingHTML(booking.origin_branch_name || "-")}</td>

                    <td>${escapeBookingHTML(booking.destination_branch_name || "-")}</td>

                    <td>${escapeBookingHTML(booking.sender_name)}</td>

                    <td>${escapeBookingHTML(booking.sender_phone)}</td>

                    <td>${formatBookingAmount(booking.total_charges)}</td>

                    <td>${escapeBookingHTML(bookingPaymentLabel(booking.payment_terms))}</td>

                    <td>${bookingStatusBadge(booking.payment_status)}</td>

                    <td>${bookingStatusBadge(status)}</td>

                    <td>
                        <div class="action-cell">
                            <button class="view-button"
                                data-booking-action="view"
                                data-booking-id="${bookingId}">
                                View
                            </button>

                            ${status === "booked" ? `
                                <button class="cancel-button"
                                    data-booking-action="cancel"
                                    data-booking-id="${bookingId}">
                                    Cancel
                                </button>
                            ` : ""}
                        </div>
                    </td>

                </tr>
            `;

        }).join("");
    }

    // VIEW BOOKING DETAILS
    async function viewBookingDetails(bookingId) {

        bookingDetailsContent.innerHTML = "Loading booking details...";

        bookingModal.classList.add("show");

        try {

            const response = await fetch(
                `${API_URL}/bookings/${bookingId}`,
                {
                    method: "GET",
                    headers: {
                        "Authorization": `Bearer ${bookingToken}`
                    }
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to load booking details.");
            }

            const booking = result.booking;
            const items = Array.isArray(result.items) ? result.items : [];

            if (!booking) {
                throw new Error("Booking details not found.");
            }

            const detailFields = [
                ["Booking Number", booking.booking_number],
                ["Booking Date", formatBookingDate(booking.created_at)],
                ["From Branch", booking.origin_branch_name],
                ["Destination Branch", booking.destination_branch_name],
                ["Sender Name", booking.sender_name],
                ["Sender Mobile", booking.sender_phone],
                ["Sender Address", booking.sender_address],
                ["Receiver Name", booking.receiver_name],
                ["Receiver Mobile", booking.receiver_phone],
                ["Receiver Address", booking.receiver_address],
                ["Total Charges", formatBookingAmount(booking.total_charges)],
                ["Hamali", formatBookingAmount(booking.hamali)],
                ["Payment Type", bookingPaymentLabel(booking.payment_terms)],
                ["Payment Status", booking.payment_status],
                ["Booking Status", booking.booking_status],
                ["Remarks", booking.remarks]
            ];

            const detailsHTML = detailFields.map(([label, value]) => `
                <div class="detail-item">
                    <small>${escapeBookingHTML(label)}</small>
                    <strong>${escapeBookingHTML(value || "-")}</strong>
                </div>
            `).join("");

            const itemsHTML = items.length
                ? `
                    <div class="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>DESCRIPTION</th>
                                    <th>QUANTITY</th>
                                    <th>RATE</th>
                                    <th>AMOUNT</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${items.map(item => `
                                    <tr>
                                        <td>${escapeBookingHTML(item.item_description)}</td>
                                        <td>${escapeBookingHTML(item.quantity)}</td>
                                        <td>${formatBookingAmount(item.rate)}</td>
                                        <td>${formatBookingAmount(item.amount)}</td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    </div>
                `
                : "<p>No consignment items found.</p>";

            bookingDetailsContent.innerHTML = `
                <div class="details-grid">
                    ${detailsHTML}
                </div>

                <div class="details-section">
                    <h4>Consignment Items</h4>
                    ${itemsHTML}
                </div>
            `;

        } catch (error) {

            console.error("Booking Details Error:", error);

            bookingDetailsContent.textContent =
                error.message || "Unable to load booking details.";
        }
    }

    // CANCEL BOOKING
    async function cancelBookingRecord(bookingId) {

        const confirmed = confirm(
            "Are you sure you want to cancel this booking?"
        );

        if (!confirmed) return;

        try {

            const response = await fetch(
                `${API_URL}/bookings/${bookingId}/cancel`,
                {
                    method: "PATCH",
                    headers: {
                        "Authorization": `Bearer ${bookingToken}`
                    }
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to cancel booking.");
            }

            alert("Booking cancelled successfully.");

            await loadBookingManagement();

        } catch (error) {

            console.error("Cancel Booking Error:", error);

            alert(error.message || "Booking cancellation failed.");
        }
    }

    // TABLE ACTIONS
    bookingTableBody.addEventListener("click", function(event) {

        const button = event.target.closest("[data-booking-action]");

        if (!button) return;

        const bookingId = Number(button.dataset.bookingId);
        const action = button.dataset.bookingAction;

        if (!bookingId) return;

        if (action === "view") {
            viewBookingDetails(bookingId);
        }

        if (action === "cancel") {
            cancelBookingRecord(bookingId);
        }
    });

    // SEARCH
    bookingSearch.addEventListener("input", displayBookingManagement);

    // STATUS FILTER
    bookingStatusFilter.addEventListener("change", displayBookingManagement);

    // CLOSE MODAL
    closeBookingModal.addEventListener("click", function() {
        bookingModal.classList.remove("show");
    });

    bookingModal.addEventListener("click", function(event) {
        if (event.target === bookingModal) {
            bookingModal.classList.remove("show");
        }
    });

    // INITIAL LOAD
    loadBookingManagement();

}
// =====================================================
// BILTY / LR MANAGEMENT
// =====================================================

if (document.getElementById("biltySearch")) {

    const biltySearch = document.getElementById("biltySearch");
    const fromBranchFilter = document.getElementById("fromBranchFilter");
    const destinationFilter = document.getElementById("destinationFilter");
    const statusFilter = document.getElementById("statusFilter");

    const biltyTableBody = document.querySelector(".bilty-table tbody");

    const biltyToken =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    let allBilties = [];

    // SAFE HTML TEXT
    function escapeBiltyHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // DATE FORMAT
    function formatBiltyDate(value) {
        if (!value) return "-";

        const date = new Date(value);

        if (isNaN(date.getTime())) return "-";

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    // CURRENCY FORMAT
    function formatBiltyAmount(value) {
        return "₹" + Number(value || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    // STATUS CLASS
    function getBiltyStatusClass(status) {
        const classes = {
            "Pending Dispatch": "pending",
            "Dispatched": "dispatched",
            "In Transit": "in-transit",
            "Received": "received",
            "Cancelled": "cancelled"
        };

        return classes[status] || "pending";
    }

    // LOAD ALL BILTIES
    async function loadAdminBilties() {

        if (!biltyTableBody) {
            console.error("Bilty table body not found.");
            return;
        }

        if (!biltyToken) {
            biltyTableBody.innerHTML = `
                <tr>
                    <td colspan="12">Admin login token not found.</td>
                </tr>
            `;
            return;
        }

        biltyTableBody.innerHTML = `
            <tr>
                <td colspan="12">Loading bilty records...</td>
            </tr>
        `;

        try {

            const response = await fetch(`${API_URL}/bilty`, {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${biltyToken}`
                }
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to load bilty records.");
            }

            allBilties = result.bilties || [];

            populateBiltyBranchFilters();
            renderAdminBilties();

        } catch (error) {

            console.error("Load Bilties Error:", error);

            biltyTableBody.innerHTML = `
                <tr>
                    <td colspan="12">
                        Unable to load bilty records. ${escapeBiltyHTML(error.message)}
                    </td>
                </tr>
            `;
        }
    }

    // LOAD BRANCH FILTER OPTIONS FROM RECORDS
    function populateBiltyBranchFilters() {

        const branches = new Map();

        allBilties.forEach(bilty => {

            if (bilty.origin_branch_id && bilty.origin_branch_name) {
                branches.set(
                    String(bilty.origin_branch_id),
                    bilty.origin_branch_name
                );
            }

            if (bilty.destination_branch_id && bilty.destination_branch_name) {
                branches.set(
                    String(bilty.destination_branch_id),
                    bilty.destination_branch_name
                );
            }
        });

        function fillFilter(selectElement, branchField) {

            if (!selectElement) return;

            const selectedValue = selectElement.value;

            selectElement.innerHTML = `
                <option value="">All ${branchField === "origin" ? "From" : "Destination"} Branches</option>
            `;

            [...branches.entries()]
                .sort((a, b) => a[1].localeCompare(b[1]))
                .forEach(([id, name]) => {

                    const option = document.createElement("option");
                    option.value = id;
                    option.textContent = name;

                    selectElement.appendChild(option);
                });

            if (branches.has(selectedValue)) {
                selectElement.value = selectedValue;
            }
        }

        fillFilter(fromBranchFilter, "origin");
        fillFilter(destinationFilter, "destination");
    }

    // RENDER BILTY TABLE
function renderAdminBilties() {

    if (!biltyTableBody) return;

    const searchText = (biltySearch?.value || "").trim().toLowerCase();
    const fromBranch = fromBranchFilter?.value || "";
    const destinationBranch = destinationFilter?.value || "";
    const selectedStatus = statusFilter?.value || "";

    const statusMap = {
        "pending": "Pending Dispatch",
        "pending_dispatch": "Pending Dispatch",
        "dispatched": "Dispatched",
        "in_transit": "In Transit",
        "received": "Received",
        "cancelled": "Cancelled"
    };

    const normalizedStatus = selectedStatus
        ? statusMap[selectedStatus.toLowerCase().replaceAll(" ", "_")] || selectedStatus
        : "";

    const filteredBilties = allBilties
        .map(bilty => {

            const searchableFields = [
                bilty.lr_number,
                bilty.booking_number,
                bilty.sender_name,
                bilty.sender_phone,
                bilty.origin_branch_name,
                bilty.destination_branch_name
            ].map(value => String(value || "").toLowerCase());

            const matchedField = searchText
                ? searchableFields.find(field => field.includes(searchText))
                : null;

            const exactMatch = searchText
                ? searchableFields.some(field => field === searchText)
                : false;

            const startsWithMatch = searchText
                ? searchableFields.some(field => field.startsWith(searchText))
                : false;

            return {
                bilty,
                searchMatch: !searchText || matchedField !== undefined,
                exactMatch,
                startsWithMatch,
                matchedField
            };
        })
        .filter(item => {

            const bilty = item.bilty;

            const fromMatch =
                !fromBranch ||
                String(bilty.origin_branch_id) === fromBranch;

            const destinationMatch =
                !destinationBranch ||
                String(bilty.destination_branch_id) === destinationBranch;

            const statusMatch =
                !normalizedStatus || bilty.status === normalizedStatus;

            return item.searchMatch &&
                fromMatch &&
                destinationMatch &&
                statusMatch;
        })
        .sort((a, b) => {

            if (a.exactMatch !== b.exactMatch) {
                return Number(b.exactMatch) - Number(a.exactMatch);
            }

            if (a.startsWithMatch !== b.startsWithMatch) {
                return Number(b.startsWithMatch) - Number(a.startsWithMatch);
            }

            return 0;
        });

    if (filteredBilties.length === 0) {
        biltyTableBody.innerHTML = `
            <tr>
                <td colspan="12">No matching bilty records found.</td>
            </tr>
        `;
        return;
    }

    biltyTableBody.innerHTML = filteredBilties.map((item, index) => {

        const bilty = item.bilty;
        const id = Number(bilty.bilty_id);

        const highlight = searchText && item.searchMatch;

        return `
            <tr style="${highlight
                ? "background:#fff1d6; outline:2px solid #e9a12e;"
                : ""}">

                <td>${escapeBiltyHTML(bilty.lr_number)}</td>
                <td>${formatBiltyDate(bilty.booking_date)}</td>
                <td>${escapeBiltyHTML(bilty.origin_branch_name || "-")}</td>
                <td>${escapeBiltyHTML(bilty.destination_branch_name || "-")}</td>
                <td>${escapeBiltyHTML(bilty.sender_name || "-")}</td>
                <td>${escapeBiltyHTML(bilty.sender_phone || "-")}</td>
                <td>${escapeBiltyHTML(bilty.total_units)}</td>
                <td>${formatBiltyDate(bilty.dispatch_date)}</td>
                <td>${formatBiltyDate(bilty.receiving_date)}</td>
                <td>${formatBiltyAmount(bilty.total_charges)}</td>

                <td>
                    <span class="status-badge ${getBiltyStatusClass(bilty.status)}">
                        ${escapeBiltyHTML(bilty.status)}
                    </span>
                </td>

                <td>
                    <div class="action-buttons">
                        <button type="button"
                            class="view-bilty-btn"
                            data-bilty-id="${id}">View</button>

                        <button type="button"
                            class="pdf-bilty-btn"
                            data-bilty-id="${id}">PDF</button>

                        <button type="button"
                            class="print-bilty-btn"
                            data-bilty-id="${id}">Print</button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");
}

    // DOWNLOAD / PRINT BILTY PDF
   async function openAdminBiltyPDF(id, shouldPrint = false) {

    // Print window must open before fetch, otherwise popup may be blocked.
    let printWindow = null;

    if (shouldPrint) {
        printWindow = window.open("", "_blank");

        if (!printWindow) {
            alert("Please allow pop-ups for BiltySetu.");
            return;
        }

        printWindow.document.write(
            "<p style='font-family:Arial;padding:20px'>Loading Bilty PDF...</p>"
        );
    }

    try {

        const response = await fetch(`${API_URL}/bilty/${id}/pdf`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${biltyToken}`
            }
        });

        if (!response.ok) {

            const errorText = await response.text();

            throw new Error(
                `PDF API Error (${response.status}): ${errorText.slice(0, 500)}`
            );
        }

        const blob = await response.blob();

        if (!blob.size) {
            throw new Error("PDF file is empty.");
        }

        const pdfUrl = URL.createObjectURL(
            new Blob([blob], { type: "application/pdf" })
        );

        if (shouldPrint) {

            printWindow.document.open();

            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Print Bilty</title>
                    <style>
                        html, body {
                            margin: 0;
                            width: 100%;
                            height: 100%;
                        }

                        iframe {
                            width: 100%;
                            height: 100%;
                            border: none;
                        }
                    </style>
                </head>
                <body>
                    <iframe id="biltyPdfFrame"></iframe>
                </body>
                </html>
            `);

            printWindow.document.close();

            const frame = printWindow.document.getElementById("biltyPdfFrame");

            frame.onload = () => {
                frame.contentWindow.focus();
                frame.contentWindow.print();
            };

            frame.src = pdfUrl;

            printWindow.addEventListener("beforeunload", () => {
                URL.revokeObjectURL(pdfUrl);
            });

        } else {

            const link = document.createElement("a");

            link.href = pdfUrl;
            link.download = `Bilty-${id}.pdf`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(() => {
                URL.revokeObjectURL(pdfUrl);
            }, 60000);
        }

    } catch (error) {

        console.error("Bilty PDF Error:", error);

        if (printWindow && !printWindow.closed) {
            printWindow.close();
        }

        alert(error.message || "Unable to open or download Bilty PDF.");
    }
}
// SEARCH AND FILTER EVENTS
biltySearch?.addEventListener("input", renderAdminBilties);

fromBranchFilter?.addEventListener("change", renderAdminBilties);

destinationFilter?.addEventListener("change", renderAdminBilties);

statusFilter?.addEventListener("change", renderAdminBilties);

    // TABLE ACTION BUTTONS
    biltyTableBody?.addEventListener("click", event => {

        const viewButton = event.target.closest(".view-bilty-btn");
        const pdfButton = event.target.closest(".pdf-bilty-btn");
        const printButton = event.target.closest(".print-bilty-btn");

        if (viewButton) {
            viewAdminBilty(viewButton.dataset.biltyId);
        }

        if (pdfButton) {
            openAdminBiltyPDF(pdfButton.dataset.biltyId, false);
        }

        if (printButton) {
            openAdminBiltyPDF(printButton.dataset.biltyId, true);
        }
    });


    // START BILTY MANAGEMENT
    loadAdminBilties();

}
// =====================================================
// REPORTS MANAGEMENT
// =====================================================

if (document.getElementById("reportPeriod")) {

    const reportPeriod = document.getElementById("reportPeriod");
    const fromDate = document.getElementById("fromDate");
    const toDate = document.getElementById("toDate");
    const branchFilter = document.getElementById("branchFilter");

    const applyBtn = document.querySelector(".apply-btn");
    const resetBtn = document.querySelector(".reset-btn");
    const pdfBtn = document.querySelector(".pdf-btn");
    const excelBtn = document.querySelector(".excel-btn");

    const reportPanels = document.querySelectorAll(".content > .panel");
    const summaryCards = document.querySelectorAll(".summary-grid .summary-card");
    const statusBoxes = document.querySelectorAll(".status-grid .status-box");
    const cashCards = document.querySelectorAll(".cash-grid .cash-card");
    const movementCards = document.querySelectorAll(".movement-grid .movement-card");

    const branchBody = reportPanels[2]?.querySelector("tbody");
    const cashBody = reportPanels[3]?.querySelector("tbody");
    const movementBody = reportPanels[4]?.querySelector("tbody");
    const dateBody = reportPanels[5]?.querySelector("tbody");

    const reportToken =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    let reportData = {
        bookings: [],
        bilties: [],
        payments: [],
        deposits: [],
        dispatches: [],
        receivings: []
    };

    let reportLoading = false;

    // DATE FORMAT
    function reportDate(value) {
        if (!value) return "-";

        const date = new Date(value);

        if (isNaN(date.getTime())) return "-";

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    // NUMBER FORMAT
    function reportNumber(value) {
        return Number(value || 0).toLocaleString("en-IN");
    }

    // CURRENCY FORMAT
    function reportMoney(value) {
        return "₹" + Number(value || 0).toLocaleString("en-IN", {
            maximumFractionDigits: 2
        });
    }

    // SAFE TEXT
    function reportSafe(value) {
        return String(value ?? "-").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // LOCAL DATE STRING
    function reportLocalDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    // SET DATE RANGE
    function setReportDateRange() {

        const today = new Date();
        const start = new Date(today);

        if (reportPeriod.value === "today") {

            // Today

        } else if (reportPeriod.value === "weekly") {

            const day = today.getDay();
            const difference = day === 0 ? 6 : day - 1;

            start.setDate(today.getDate() - difference);

        } else if (reportPeriod.value === "monthly") {

            start.setDate(1);

        }

        if (reportPeriod.value !== "custom") {

            fromDate.value = reportLocalDate(start);
            toDate.value = reportLocalDate(today);

            fromDate.disabled = true;
            toDate.disabled = true;

        } else {

            fromDate.disabled = false;
            toDate.disabled = false;
        }
    }

    // LOAD BRANCH FILTER
    async function loadReportBranches() {

        try {

            const response = await fetch(`${API_URL}/admin/branches/`, {
                headers: {
                    "Authorization": `Bearer ${reportToken}`
                }
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to load branches.");
            }

            branchFilter.innerHTML =
                '<option value="all">All Branches</option>';

            (result.branches || []).forEach(branch => {

                const option = document.createElement("option");

                option.value = branch.branch_id;

                option.textContent =
                    `${branch.branch_name} (${branch.branch_code})`;

                branchFilter.appendChild(option);

            });

        } catch (error) {

            console.error("Report Branch Error:", error);
        }
    }

    // API REQUEST
    async function fetchReport(endpoint, params) {

        const query = new URLSearchParams(params);

        const response = await fetch(
            `${API_URL}/reports/${endpoint}?${query.toString()}`,
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${reportToken}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || `Unable to load ${endpoint} report.`
            );
        }

        return result;
    }

    // GET BRANCH NAME
    function getReportBranch(record, type = "origin") {

        if (type === "destination") {
            return record.destination_branch_name ||
                record.destination_branch ||
                "-";
        }

        return record.origin_branch_name ||
            record.origin_branch ||
            record.branch_name ||
            "-";
    }

    // UPDATE SUMMARY CARDS
    function renderReportSummary() {

        const bookings = reportData.bookings;
        const bilties = reportData.bilties;
        const payments = reportData.payments;
        const dispatches = reportData.dispatches;
        const receivings = reportData.receivings;

        const totalBookings = bookings.length;
        const totalBilties = bilties.length;

        const totalUnits = bilties.reduce((sum, bilty) => {
            return sum + Number(bilty.total_units || 0);
        }, 0);

        const cashCollected = payments.reduce((sum, payment) => {
            return sum + Number(payment.amount || 0);
        }, 0);

        const totalCharges = bookings.reduce((sum, booking) => {
            return sum + Number(booking.total_charges || 0);
        }, 0);

        const outstanding = Math.max(0, totalCharges - cashCollected);

        const pendingDispatch = bilties.filter(bilty => {
            const status = String(
                bilty.bilty_status || bilty.status || ""
            ).toLowerCase();

            return status.includes("pending");
        }).length;

        const values = [
            totalBookings,
            totalBilties,
            totalUnits,
            reportMoney(cashCollected),
            reportMoney(outstanding),
            pendingDispatch
        ];

        summaryCards.forEach((card, index) => {
            const heading = card.querySelector("h2");

            if (heading && values[index] !== undefined) {
                heading.textContent = values[index];
            }
        });

        // BOOKING STATUS
        const completed = bookings.filter(
            b => b.booking_status === "completed"
        ).length;

        const pending = bookings.filter(
            b => b.booking_status === "booked"
        ).length;

        const cancelled = bookings.filter(
            b => b.booking_status === "cancelled"
        ).length;

        const statusValues = [
            completed,
            pending,
            cancelled,
            totalBilties
        ];

        statusBoxes.forEach((box, index) => {
            const heading = box.querySelector("h3");

            if (heading) {
                heading.textContent = reportNumber(statusValues[index]);
            }
        });

        // CASH SUMMARY
        const partialPayments = bookings.filter(
            b => b.payment_status === "partial"
        ).reduce((sum, b) => sum + Number(b.total_charges || 0), 0);

        const cashValues = [
            reportMoney(totalCharges),
            reportMoney(cashCollected),
            reportMoney(partialPayments),
            reportMoney(outstanding)
        ];

        cashCards.forEach((card, index) => {
            const heading = card.querySelector("h3");

            if (heading) {
                heading.textContent = cashValues[index];
            }
        });

        // DISPATCH SUMMARY
        const dispatched = dispatches.reduce(
            (sum, item) => sum + Number(item.total_bookings || 0), 0
        );

        const received = receivings.reduce(
            (sum, item) => sum + Number(item.total_bookings || 0), 0
        );

        const movementValues = [
            dispatched,
            received,
            Math.max(0, dispatched - received)
        ];

        movementCards.forEach((card, index) => {
            const heading = card.querySelector("h3");

            if (heading) {
                heading.textContent = reportNumber(movementValues[index]);
            }
        });
    }

    // BRANCH-WISE REPORT
    function renderBranchReport() {

        if (!branchBody) return;

        const branches = new Map();

        function createBranch(name, code) {

            if (!branches.has(name)) {
                branches.set(name, {
                    name,
                    code: code || "-",
                    bookings: 0,
                    bilties: 0,
                    units: 0,
                    charges: 0,
                    cash: 0
                });
            }

            return branches.get(name);
        }

        reportData.bookings.forEach(booking => {

            const name = getReportBranch(booking);
            const branch = createBranch(
                name,
                booking.origin_branch_code
            );

            branch.bookings++;
            branch.charges += Number(booking.total_charges || 0);
        });

        reportData.bilties.forEach(bilty => {

            const name = getReportBranch(bilty);
            const branch = createBranch(
                name,
                bilty.origin_branch_code
            );

            branch.bilties++;
            branch.units += Number(bilty.total_units || 0);
        });

        reportData.payments.forEach(payment => {

            const name = payment.branch_name || "-";
            const branch = createBranch(name);

            branch.cash += Number(payment.amount || 0);
        });

        branchBody.innerHTML = "";

        if (!branches.size) {
            branchBody.innerHTML =
                '<tr><td colspan="7">No branch records found.</td></tr>';
            return;
        }

        branches.forEach(branch => {

            const balance = Math.max(
                0,
                branch.charges - branch.cash
            );

            branchBody.innerHTML += `
                <tr>
                    <td class="strong-text">${reportSafe(branch.name)}</td>
                    <td>${reportSafe(branch.code)}</td>
                    <td>${reportNumber(branch.bookings)}</td>
                    <td>${reportNumber(branch.bilties)}</td>
                    <td>${reportNumber(branch.units)}</td>
                    <td class="money-text">${reportMoney(branch.cash)}</td>
                    <td class="pending-text">${reportMoney(balance)}</td>
                </tr>
            `;
        });
    }

    // CASH COLLECTION TABLE
    function renderCashReport() {

        if (!cashBody) return;

        const branches = new Map();

        reportData.bookings.forEach(booking => {

            const name = getReportBranch(booking);

            if (!branches.has(name)) {
                branches.set(name, {
                    charges: 0,
                    cash: 0
                });
            }

            branches.get(name).charges +=
                Number(booking.total_charges || 0);
        });

        reportData.payments.forEach(payment => {

            const name = payment.branch_name || "-";

            if (!branches.has(name)) {
                branches.set(name, {
                    charges: 0,
                    cash: 0
                });
            }

            branches.get(name).cash += Number(payment.amount || 0);
        });

        cashBody.innerHTML = "";

        if (!branches.size) {
            cashBody.innerHTML =
                '<tr><td colspan="5">No cash records found.</td></tr>';
            return;
        }

        branches.forEach((data, name) => {

            const balance = Math.max(0, data.charges - data.cash);

            const status = balance === 0 ? "Paid" : "Pending";

            cashBody.innerHTML += `
                <tr>
                    <td class="strong-text">${reportSafe(name)}</td>
                    <td>${reportMoney(data.charges)}</td>
                    <td class="money-text">${reportMoney(data.cash)}</td>
                    <td class="pending-text">${reportMoney(balance)}</td>
                    <td>${status}</td>
                </tr>
            `;
        });
    }

    // DISPATCH & RECEIVING TABLE
    function renderMovementReport() {

        if (!movementBody) return;

        const branches = new Map();

        reportData.dispatches.forEach(dispatch => {

            const name = dispatch.from_branch_name || "-";

            if (!branches.has(name)) {
                branches.set(name, {
                    dispatched: 0,
                    received: 0
                });
            }

            branches.get(name).dispatched +=
                Number(dispatch.total_bookings || 0);
        });

        reportData.receivings.forEach(receiving => {

            const name = receiving.to_branch_name || "-";

            if (!branches.has(name)) {
                branches.set(name, {
                    dispatched: 0,
                    received: 0
                });
            }

            branches.get(name).received +=
                Number(receiving.total_bookings || 0);
        });

        movementBody.innerHTML = "";

        if (!branches.size) {
            movementBody.innerHTML =
                '<tr><td colspan="5">No movement records found.</td></tr>';
            return;
        }

        branches.forEach((data, name) => {

            const pending = Math.max(
                0,
                data.dispatched - data.received
            );

            movementBody.innerHTML += `
                <tr>
                    <td class="strong-text">${reportSafe(name)}</td>
                    <td>${reportNumber(data.dispatched)}</td>
                    <td>${reportNumber(data.received)}</td>
                    <td>${reportNumber(pending)}</td>
                    <td>${pending ? "Pending" : "Completed"}</td>
                </tr>
            `;
        });
    }

    // DATE-WISE REPORT
    function renderDateReport() {

        if (!dateBody) return;

        const dates = new Map();

        function getDateRow(value) {

            if (!value) return null;

            const date = reportLocalDate(new Date(value));

            if (!dates.has(date)) {
                dates.set(date, {
                    bookings: 0,
                    bilties: 0,
                    units: 0,
                    cash: 0,
                    charges: 0
                });
            }

            return dates.get(date);
        }

        reportData.bookings.forEach(booking => {

            const row = getDateRow(booking.created_at);

            if (row) {
                row.bookings++;
                row.charges += Number(booking.total_charges || 0);
            }
        });

        reportData.bilties.forEach(bilty => {

            const row = getDateRow(
                bilty.generated_at || bilty.booking_date
            );

            if (row) {
                row.bilties++;
                row.units += Number(bilty.total_units || 0);
            }
        });

        reportData.payments.forEach(payment => {

            const row = getDateRow(payment.payment_date);

            if (row) {
                row.cash += Number(payment.amount || 0);
            }
        });

        dateBody.innerHTML = "";

        const sortedDates = [...dates.keys()].sort().reverse();

        if (!sortedDates.length) {
            dateBody.innerHTML =
                '<tr><td colspan="6">No date-wise records found.</td></tr>';
            return;
        }

        sortedDates.forEach(date => {

            const data = dates.get(date);

            dateBody.innerHTML += `
                <tr>
                    <td>${reportDate(date)}</td>
                    <td>${reportNumber(data.bookings)}</td>
                    <td>${reportNumber(data.bilties)}</td>
                    <td>${reportNumber(data.units)}</td>
                    <td class="money-text">${reportMoney(data.cash)}</td>
                    <td class="pending-text">
                        ${reportMoney(Math.max(0, data.charges - data.cash))}
                    </td>
                </tr>
            `;
        });
    }

    // LOAD ALL REPORTS
    async function loadAdminReports() {

        if (reportLoading) return;

        if (!reportToken) {
            alert("Admin login required. Please login again.");
            window.location.href = "index.html";
            return;
        }

        if (!fromDate.value || !toDate.value) {
            alert("Please select From Date and To Date.");
            return;
        }

        if (fromDate.value > toDate.value) {
            alert("From Date cannot be after To Date.");
            return;
        }

        reportLoading = true;
        applyBtn.disabled = true;
        applyBtn.textContent = "Loading...";

        try {

            const params = {
                start_date: fromDate.value,
                end_date: toDate.value
            };

            if (branchFilter.value !== "all") {
                params.branch_id = branchFilter.value;
            }

            const results = await Promise.all([
                fetchReport("bookings", params),
                fetchReport("bilties", params),
                fetchReport("cash-collections", params),
                fetchReport("cash-deposits", params),
                fetchReport("dispatches", params),
                fetchReport("receivings", params)
            ]);

            reportData = {
                bookings: results[0].bookings || [],
                bilties: results[1].bilties || [],
                payments: results[2].payments || [],
                deposits: results[3].deposits || [],
                dispatches: results[4].dispatches || [],
                receivings: results[5].receivings || []
            };

            renderReportSummary();
            renderBranchReport();
            renderCashReport();
            renderMovementReport();
            renderDateReport();

            console.log("Reports loaded successfully:", reportData);

        } catch (error) {

            console.error("Reports Loading Error:", error);

            alert(
                error.message ||
                "Unable to load reports. Please check the API."
            );

        } finally {

            reportLoading = false;
            applyBtn.disabled = false;
            applyBtn.textContent = "Apply Filters";
        }
    }

    // APPLY FILTERS
    applyBtn?.addEventListener("click", loadAdminReports);

    // PERIOD CHANGE
    reportPeriod.addEventListener("change", () => {
        setReportDateRange();
    });
    // RESET FILTERS
    resetBtn?.addEventListener("click", () => {

        reportPeriod.value = "monthly";
        branchFilter.value = "all";

        setReportDateRange();

        loadAdminReports();
    });

    // EXPORT EXCEL - CSV FILE
    excelBtn?.addEventListener("click", () => {

        const rows = [
            ["REPORT TYPE", "RECORD DETAILS"],
            ["Bookings", ""],
            ...reportData.bookings.map(item => [
                "Booking",
                item.booking_number,
                item.sender_name,
                item.origin_branch,
                item.destination_branch,
                item.total_charges,
                item.booking_status
            ]),
            ["Bilties", ""],
            ...reportData.bilties.map(item => [
                "Bilty",
                item.lr_number,
                item.booking_number,
                item.origin_branch,
                item.destination_branch,
                item.total_charges,
                item.bilty_status
            ]),
            ["Cash Collections", ""],
            ...reportData.payments.map(item => [
                "Cash",
                item.booking_number,
                item.branch_name,
                item.amount,
                item.payment_date,
                item.payment_status
            ]),
            ["Cash Deposits", ""],
            ...reportData.deposits.map(item => [
                "Deposit",
                item.branch_name,
                item.deposit_amount,
                item.deposit_date,
                item.remarks
            ]),
            ["Dispatches", ""],
            ...reportData.dispatches.map(item => [
                "Dispatch",
                item.dispatch_number,
                item.from_branch_name,
                item.to_branch_name,
                item.vehicle_number,
                item.dispatch_status,
                item.dispatched_at
            ]),
            ["Receivings", ""],
            ...reportData.receivings.map(item => [
                "Receiving",
                item.receiving_number,
                item.dispatch_number,
                item.from_branch_name,
                item.to_branch_name,
                item.receiving_status,
                item.received_at
            ])
        ];
        const csv = rows.map(row =>
            row.map(value =>
                `"${String(value ?? "").replace(/"/g, '""')}"`
            ).join(",")
        ).join("\n");

        const blob = new Blob(
            ["\uFEFF" + csv],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "BiltySetu-Reports.csv";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    });

    // EXPORT PDF - PRINT REPORT
    pdfBtn?.addEventListener("click", () => {

        window.print();

    });
    // INITIALIZE REPORTS
    async function initializeAdminReports() {

        if (!reportToken) {
            alert("Please login to access Reports.");
            window.location.href = "index.html";
            return;
        }

        setReportDateRange();

        await loadReportBranches();

        await loadAdminReports();
    }

    initializeAdminReports();
}
/* ==========================================
   BILTYSETU - COMPLETE SETTINGS CONNECTION
   Add at the bottom of admin.js
========================================== */

(function () {
    const settingsForm = document.getElementById("settingsForm");

    if (!settingsForm) return;

    const settingsApi = `${API_URL}/settings`;

    const token =
        localStorage.getItem("adminToken") ||
        sessionStorage.getItem("adminToken");

    let savedSettings = {};

    const settingsHeaders = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
    };

    // ALL SETTINGS FIELD MAPPING
    const fieldMap = {
        companyName: "company_name",
        companyPhone: "phone",
        companyEmail: "email",
        companyGstin: "company_gstin",
        companyAddress: "address",

        biltyPrefix: "bilty_prefix",
        startingBiltyNumber: "starting_bilty_number",
        biltyPdfFormat: "bilty_pdf_format",

        headOfficeBranch: "head_office_branch_id",
        defaultBookingBranch: "default_booking_branch_id",

        dateFormat: "date_format",
        timeZone: "time_zone",
        currency: "currency",
        defaultUnitType: "default_unit_type"
    };

    // CHECKBOX FIELD MAPPING
    const checkboxMap = {
        automaticBiltyNumbering: "automatic_bilty_numbering",

        showBiltyLogo: "show_bilty_logo",
        showBiltyContact: "show_bilty_contact",
        showGstinField: "show_gstin_field",
        showEwayBillField: "show_eway_bill_field",

        notifyNewBooking: "notify_new_booking",
        notifyNewBilty: "notify_new_bilty",
        notifyDispatch: "notify_dispatch",
        notifyReceiving: "notify_receiving",
        notifyCashRecord: "notify_cash_record"
    };

    // PDF COMPANY VISIBILITY CHECKBOXES
    const pdfCheckboxMap = {
        showCompanyName: "show_company_name",
        showCompanyAddress: "show_company_address",
        showCompanyPhone: "show_company_phone",
        showCompanyEmail: "show_company_email"
    };

    // LOAD SETTINGS
    async function loadSettings() {
        try {
            if (!token) {
                alert("Admin login session not found. Please login again.");
                return;
            }

            const response = await fetch(settingsApi, {
                method: "GET",
                headers: settingsHeaders
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to load settings.");
            }

            savedSettings = result.settings || {};

            // TEXT AND SELECT FIELDS
            Object.entries(fieldMap).forEach(([elementId, dbField]) => {
                const element = document.getElementById(elementId);

                if (element && savedSettings[dbField] !== null &&
                    savedSettings[dbField] !== undefined) {
                    element.value = savedSettings[dbField];
                }
            });

            // CHECKBOX FIELDS
            const allCheckboxes = {
                ...checkboxMap,
                ...pdfCheckboxMap
            };

            Object.entries(allCheckboxes).forEach(([elementId, dbField]) => {
                const element = document.getElementById(elementId);

                if (element) {
                    element.checked = Number(savedSettings[dbField] ?? 0) === 1;
                }
            });

            // COMPANY LOGO PREVIEW
            const logoPreview = document.getElementById("companyLogoPreview");

            if (logoPreview && savedSettings.company_logo_path) {
                logoPreview.src = savedSettings.company_logo_path;
            }

        } catch (error) {
            console.error("Load Settings Error:", error);
            alert(error.message || "Failed to load settings.");
        }
    }

    // SAVE SETTINGS
    settingsForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        try {
            const payload = {};

            // TEXT AND SELECT FIELDS
            Object.entries(fieldMap).forEach(([elementId, dbField]) => {
                const element = document.getElementById(elementId);

                if (!element) return;

                if (
                    dbField === "head_office_branch_id" ||
                    dbField === "default_booking_branch_id"
                ) {
                    payload[dbField] = element.value
                        ? Number(element.value)
                        : null;
                } else if (dbField === "starting_bilty_number") {
                    payload[dbField] = Number(element.value || 1);
                } else {
                    payload[dbField] = element.value.trim();
                }
            });

            // CHECKBOX FIELDS
            const allCheckboxes = {
                ...checkboxMap,
                ...pdfCheckboxMap
            };

            Object.entries(allCheckboxes).forEach(([elementId, dbField]) => {
                const element = document.getElementById(elementId);

                if (element) {
                    payload[dbField] = element.checked ? 1 : 0;
                }
            });

            const response = await fetch(settingsApi, {
                method: "PUT",
                headers: settingsHeaders,
                body: JSON.stringify(payload)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Settings could not be saved.");
            }

            savedSettings = result.settings || payload;

            alert("All available settings saved successfully!");

        } catch (error) {
            console.error("Save Settings Error:", error);
            alert(error.message || "Failed to save settings.");
        }
    });

    // RESET SETTINGS
    const resetButton = settingsForm.querySelector(
        'button[type="reset"], input[type="reset"]'
    );

    if (resetButton) {
        resetButton.addEventListener("click", function () {
            setTimeout(loadSettings, 0);
        });
    }

    // LOGO LOCAL PREVIEW
    const logoInput = document.getElementById("companyLogo");
    const logoPreview = document.getElementById("companyLogoPreview");

    if (logoInput && logoPreview) {
        logoInput.addEventListener("change", function () {
            const file = this.files && this.files[0];

            if (!file) return;

            if (!file.type.startsWith("image/")) {
                alert("Please select a valid image file.");
                this.value = "";
                return;
            }

            logoPreview.src = URL.createObjectURL(file);
        });
    }

    // BACKUP - API NOT CREATED YET
    const backupButton = document.getElementById("backupBtn");

    if (backupButton) {
        backupButton.addEventListener("click", function () {
            alert(
                "Database Backup API is not connected yet. " +
                "We will add the secure backup API in the next step."
            );
        });
    }

    // INITIAL LOAD
    loadSettings();

})();

// =====================================
// GLOBAL ADMIN LOGOUT
// =====================================

document.addEventListener("click", function (event) {

    const logoutButton = event.target.closest(
        "#logoutBtn, .logout-btn, .logout-link"
    );

    if (!logoutButton) return;

    event.preventDefault();

    window.location.href = "../main.html";

});