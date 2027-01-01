// =====================================
// BILTYSETU - BRANCH EMPLOYEE LOGIN
// =====================================

const API_BASE_URL = "http://localhost:5000/api";

// =====================================
// AUTH STORAGE
// =====================================

function getEmployeeToken() {
    return (
        localStorage.getItem("employeeToken") ||
        sessionStorage.getItem("employeeToken")
    );
}

function saveEmployeeAuth(token, user, remember) {
    localStorage.removeItem("employeeToken");
    localStorage.removeItem("employeeUser");

    sessionStorage.removeItem("employeeToken");
    sessionStorage.removeItem("employeeUser");

    const storage = remember ? localStorage : sessionStorage;

    storage.setItem("employeeToken", token);
    storage.setItem("employeeUser", JSON.stringify(user));
}

function clearEmployeeAuth() {
    localStorage.removeItem("employeeToken");
    localStorage.removeItem("employeeUser");

    sessionStorage.removeItem("employeeToken");
    sessionStorage.removeItem("employeeUser");
}

// =====================================
// MAIN
// =====================================

document.addEventListener("DOMContentLoaded", function () {

    // =================================
    // EMPLOYEE LOGIN
    // =================================

    const loginForm = document.getElementById("branchLoginForm");

    if (loginForm) {

        const branchCodeInput = document.getElementById("branchCode");
        const employeeIdInput = document.getElementById("employeeId");
        const passwordInput = document.getElementById("password");
        const rememberInput = document.getElementById("remember");
        const passwordVisibilityButton = document.getElementById("togglePassword");
        const message = document.getElementById("message");
        const loginButton = loginForm.querySelector(".login-btn");

        // SHOW / HIDE PASSWORD
if (passwordVisibilityButton && passwordInput) {

    passwordVisibilityButton.addEventListener("click", function (event) {
        event.preventDefault();

        const isPassword = passwordInput.type === "password";

        passwordInput.type = isPassword ? "text" : "password";

        passwordVisibilityButton.textContent = isPassword ? "Hide" : "Show";
    });

}

        // LOGIN SUBMIT
        loginForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const branch_code = branchCodeInput.value.trim();
            const employee_code = employeeIdInput.value.trim();
            const password = passwordInput.value;

            const remember = rememberInput
                ? rememberInput.checked
                : false;

            if (!branch_code || !employee_code || !password) {
                message.textContent = "Please fill all required fields.";
                return;
            }

            loginButton.disabled = true;
            loginButton.textContent = "Logging in...";

            message.textContent = "";

            try {

                const response = await fetch(
                    `${API_BASE_URL}/auth/employee/login`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            branch_code,
                            employee_code,
                            password
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Login failed."
                    );
                }

                saveEmployeeAuth(
                    data.token,
                    data.user,
                    remember
                );

                message.textContent = "Login successful!";

                window.location.replace("dashboard.html");

            } catch (error) {

                console.error("Employee Login Error:", error);

                message.textContent =
                    error.message || "Unable to connect to server.";

                loginButton.disabled = false;
                loginButton.textContent = "Login";
            }
        });
    }

    // =================================
    // DASHBOARD SIDEBAR TOGGLE
    // =================================

    const menuToggle = document.getElementById("menuToggle");
    const sidebar = document.getElementById("sidebar");
    const dashboard = document.querySelector(".dashboard");

    if (menuToggle && sidebar && dashboard) {

        menuToggle.addEventListener("click", function () {

            sidebar.classList.toggle("show");
            dashboard.classList.toggle("sidebar-collapsed");

            const isOpen = sidebar.classList.contains("show");

            menuToggle.setAttribute("aria-expanded", isOpen);
        });
    }

    // =================================
    // DASHBOARD AUTHENTICATION
    // =================================

    if (dashboard) {

        const token = getEmployeeToken();

        if (!token) {
            window.location.replace("index.html");
            return;
        }

        async function loadEmployeeDashboard() {

            try {

                const response = await fetch(
                    `${API_BASE_URL}/auth/me`,
                    {
                        method: "GET",

                        headers: {
                            "Authorization": `Bearer ${token}`,
                            "Content-Type": "application/json"
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Session expired."
                    );
                }

                const employee = data.user;

                if (!employee || employee.role !== "employee") {
                    throw new Error("Invalid employee account.");
                }

                // UPDATE EMPLOYEE NAME
                const employeeName = document.querySelector(
                    ".profile-info h4"
                );

                if (employeeName) {
                    employeeName.textContent = employee.name || "Employee";
                }

                // UPDATE ROLE
                const employeeRole = document.querySelector(
                    ".profile-info p"
                );

                if (employeeRole) {
                    employeeRole.textContent = "Branch Staff";
                }

                // UPDATE PROFILE AVATAR
                const avatar = document.querySelector(".profile-avatar");

                if (avatar) {
                    avatar.textContent = employee.name
                        ? employee.name.charAt(0).toUpperCase()
                        : "E";
                }

                // UPDATE ASSIGNED BRANCH NAME
                const branchHeading = document.querySelector(
                    ".branch-info-card h3"
                );

                if (branchHeading) {
                    branchHeading.textContent =
                        employee.branch_name || "Branch Not Available";
                }

                // SAVE UPDATED EMPLOYEE DATA
                const storage = localStorage.getItem("employeeToken")
                    ? localStorage
                    : sessionStorage;

                storage.setItem(
                    "employeeUser",
                    JSON.stringify(employee)
                );

            } catch (error) {

                console.error("Dashboard Authentication Error:", error);

                clearEmployeeAuth();

                window.location.replace("index.html");
            }
        }

        loadEmployeeDashboard();
    }

    // =====================================
    // NEW BILTY - BRANCH CONNECTION
    // =====================================

    const biltyForm = document.getElementById("biltyForm");

    if (biltyForm) {

        const token = getEmployeeToken();

        const startingBranchInput =
            document.getElementById("startingBranch");

        const startingCityInput =
            document.getElementById("startingCity");

        const destinationCityInput =
            document.getElementById("destinationCity");

        const destinationBranchSelect =
            document.getElementById("destinationBranch");

        // CHECK LOGIN
        if (!token) {
            window.location.replace("index.html");
            return;
        }

        // LOAD EMPLOYEE'S OWN BRANCH
        async function loadEmployeeBranch() {

            try {

                const response = await fetch(
                    `${API_BASE_URL}/auth/me`,
                    {
                        method: "GET",
                        headers: {
                            "Authorization": `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Unable to load employee details."
                    );
                }

                const employee = data.user;
                originBranchId = employee.branch_id;

                if (!employee || employee.role !== "employee") {
                    throw new Error("Invalid employee account.");
                }

                // EMPLOYEE'S ASSIGNED BRANCH
                if (startingBranchInput) {
                    startingBranchInput.value =
                        employee.branch_name || "";
                }

                // EMPLOYEE'S BRANCH CITY
                if (startingCityInput) {
                    startingCityInput.value =
                        employee.city || "";
                }

            } catch (error) {

                console.error(
                    "Employee Branch Error:",
                    error
                );

                alert(error.message);
            }
        }

        // LOAD ACTIVE DESTINATION BRANCHES
        async function loadDestinationBranches() {

            try {

                destinationBranchSelect.innerHTML =
                    '<option value="">Loading branches...</option>';

                const response = await fetch(
                    `${API_BASE_URL}/employee/branches`,
                    {
                        method: "GET",
                        headers: {
                            "Authorization": `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message ||
                        "Unable to load destination branches."
                    );
                }

                destinationBranchSelect.innerHTML =
                    '<option value="">Select Destination Branch</option>';

                data.branches.forEach(function (branch) {

                    const option = document.createElement("option");

                    option.value = branch.branch_id;

                    option.textContent =
                        `${branch.branch_name} (${branch.branch_code}) - ${branch.city}`;

                    option.dataset.city = branch.city || "";

                    destinationBranchSelect.appendChild(option);

                });

                if (data.branches.length === 0) {
                    destinationBranchSelect.innerHTML =
                        '<option value="">No active branches available</option>';
                }

            } catch (error) {

                console.error(
                    "Destination Branch Error:",
                    error
                );

                destinationBranchSelect.innerHTML =
                    '<option value="">Unable to load branches</option>';

                alert(error.message);
            }
        }

        // UPDATE DESTINATION CITY
        if (destinationBranchSelect && destinationCityInput) {

            destinationBranchSelect.addEventListener(
                "change",
                function () {

                    const selectedOption =
                        destinationBranchSelect.options[
                            destinationBranchSelect.selectedIndex
                        ];

                    destinationCityInput.value =
                        selectedOption.dataset.city || "";

                }
            );
        }

        // LOAD BRANCH DETAILS
        loadEmployeeBranch();

        // LOAD DESTINATION BRANCH LIST
        loadDestinationBranches();

        // =====================================
// CREATE BOOKING AND GENERATE BILTY
// =====================================

biltyForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const submitButton = biltyForm.querySelector(
        'button[type="submit"], input[type="submit"]'
    );

    try {

        if (!destinationBranchSelect.value) {
            alert("Please select destination branch.");
            return;
        }

        // CONVERT AMOUNT TO NUMBER
        const getAmount = (value) => {
            const amount = Number(
                String(value || "0").replace(/[₹,\s]/g, "")
            );

            return Number.isFinite(amount) ? amount : 0;
        };

        // PAYMENT TERMS
        const paymentTerms = document
            .getElementById("paymentType")
            .value
            .trim()
            .toLowerCase()
            .replaceAll(" ", "_");

        // CONSIGNMENT ITEMS
        const itemRows = document.querySelectorAll(
            "#consignmentRows tr"
        );

        const items = [];

        itemRows.forEach(function (row) {

            const inputs = row.querySelectorAll("input");

            const consignmentType = row.querySelector("select")?.value;

            items.push({
                consignment_type: consignmentType,
                description: inputs[0]?.value.trim() || "",
                quantity: getAmount(
                    row.querySelector(".unit-input")?.value
                ),
                declared_value: getAmount(inputs[2]?.value),
                rate: getAmount(inputs[3]?.value)
            });

        });

        if (items.length === 0) {
            alert("Please add at least one consignment item.");
            return;
        }

        // SENDER AND RECEIVER DETAILS
        const senderAddress = [
            document.getElementById("senderAddress").value.trim(),
            document.getElementById("senderCityState").value.trim()
        ].filter(Boolean).join(", ");

        const receiverAddress = [
            document.getElementById("receiverAddress").value.trim(),
            document.getElementById("receiverCityState").value.trim()
        ].filter(Boolean).join(", ");

        // BOOKING DATA
        const bookingData = {

          origin_branch_id: Number(originBranchId),

            destination_branch_id: Number(
                destinationBranchSelect.value
            ),

            sender_name:
                document.getElementById("senderName").value.trim(),

            sender_phone:
                document.getElementById("senderMobile").value.trim(),

            sender_address: senderAddress,

            receiver_name:
                document.getElementById("receiverName").value.trim(),

            receiver_phone:
                document.getElementById("receiverMobile").value.trim(),

            receiver_address: receiverAddress,

            total_charges: getAmount(
                document.getElementById("grossAmount").textContent
            ),

            hamali: getAmount(
                document.getElementById("hamali").value
            ),

            payment_terms: paymentTerms,

            remarks:
                document.getElementById("chargeNote").value.trim(),

            items: items

        };

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Processing...";
        }

        // STEP 1: CREATE BOOKING
        const bookingResponse = await fetch(
            `${API_BASE_URL}/bookings`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(bookingData)
            }
        );

        const bookingResult = await bookingResponse.json();

        if (!bookingResponse.ok || !bookingResult.success) {
            throw new Error(
                bookingResult.message || "Booking creation failed."
            );
        }

        // STEP 2: GENERATE BILTY
        const biltyResponse = await fetch(
            `${API_BASE_URL}/bilty`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    booking_id: bookingResult.booking_id
                })
            }
        );

        const biltyResult = await biltyResponse.json();

        if (!biltyResponse.ok || !biltyResult.success) {
            throw new Error(
                biltyResult.message ||
                "Booking saved, but Bilty generation failed."
            );
        }

        // STEP 3: OPEN BILTY GENERATED PAGE
        window.location.href =
            `bilty-generated.html?bilty_id=${biltyResult.bilty_id}&lr_number=${encodeURIComponent(biltyResult.lr_number)}`;

    } catch (error) {

        console.error("New Bilty Submit Error:", error);

        alert(error.message);

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "BOOK CARGO";
        }

    }

});

    }

// =====================================
    // BILTY RECORDS - BRANCH CONNECTION
    // =====================================

    const recordsTableBody =
        document.getElementById("recordsTableBody");

    if (recordsTableBody) {

        const token = getEmployeeToken();

        if (!token) {
            window.location.replace("index.html");
            return;
        }

        const searchBilty = document.getElementById("searchBilty");
        const fromDate = document.getElementById("fromDate");
        const toDate = document.getElementById("toDate");
        const destination = document.getElementById("destination");

        const searchBtn = document.getElementById("searchBtn");
        const resetBtn = document.getElementById("resetBtn");
        const exportBtn = document.getElementById("exportBtn");

        let allBilties = [];
        let filteredBilties = [];

        const totalBilties = document.getElementById("totalBilties");
        const todayBilties = document.getElementById("todayBilties");
        const totalUnits = document.getElementById("totalUnits");
        const pendingDispatch = document.getElementById("pendingDispatch");
        const recordsCount = document.getElementById("recordsCount");

        function formatRecordDate(value) {

            if (!value) return "-";

            const date = new Date(value);

            if (isNaN(date.getTime())) return "-";

            return date.toLocaleDateString("en-IN");
        }

        function recordDateKey(value) {

            if (!value) return "";

            const date = new Date(value);

            if (isNaN(date.getTime())) return "";

            return [
                date.getFullYear(),
                String(date.getMonth() + 1).padStart(2, "0"),
                String(date.getDate()).padStart(2, "0")
            ].join("-");
        }

        function escapeRecordHTML(value) {

            return String(value ?? "").replace(/[&<>"']/g, function (char) {
                return {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;"
                }[char];
            });
        }

        function updateBiltySummary() {

            const today = recordDateKey(new Date());

            const todayCount = allBilties.filter(function (bilty) {
                return recordDateKey(
                    bilty.booking_date || bilty.generated_at
                ) === today;
            }).length;

            const units = allBilties.reduce(function (sum, bilty) {
                return sum + Number(bilty.total_units || 0);
            }, 0);

            const pendingCount = allBilties.filter(function (bilty) {
                return String(bilty.status || "").toLowerCase()
                    === "pending dispatch";
            }).length;

            if (totalBilties) totalBilties.textContent = allBilties.length;
            if (todayBilties) todayBilties.textContent = todayCount;
            if (totalUnits) totalUnits.textContent = units;
            if (pendingDispatch) pendingDispatch.textContent = pendingCount;
        }

        function loadBiltyDestinations() {

            if (!destination) return;

            const branches = new Map();

            allBilties.forEach(function (bilty) {

                if (bilty.destination_branch_id && bilty.destination_branch_name) {
                    branches.set(
                        String(bilty.destination_branch_id),
                        bilty.destination_branch_name
                    );
                }
            });

            destination.innerHTML =
                '<option value="">All Branches</option>';

            branches.forEach(function (name, id) {

                const option = document.createElement("option");

                option.value = id;
                option.textContent = name;

                destination.appendChild(option);
            });
        }

        function renderBiltyRecords(records) {

            filteredBilties = records;

            if (records.length === 0) {

                recordsTableBody.innerHTML = `
                    <tr>
                        <td colspan="10">No Bilty Records Found</td>
                    </tr>
                `;

                if (recordsCount) {
                    recordsCount.textContent = "Showing 0 records";
                }

                return;
            }

            recordsTableBody.innerHTML = records.map(function (bilty) {

                const status = bilty.status || "Pending Dispatch";

                let statusClass = "pending";

                if (status.toLowerCase() === "received") {
                    statusClass = "received";
                } else if (status.toLowerCase() === "dispatched") {
                    statusClass = "dispatched";
                } else if (status.toLowerCase() === "in transit") {
                    statusClass = "in-transit";
                } else if (status.toLowerCase() === "cancelled") {
                    statusClass = "cancelled";
                }

                return `
                    <tr>
                        <td>${escapeRecordHTML(
                            bilty.lr_number || bilty.booking_number || "-"
                        )}</td>

                        <td>${escapeRecordHTML(bilty.sender_name || "-")}</td>

                        <td>${escapeRecordHTML(bilty.sender_phone || "-")}</td>

                        <td>${escapeRecordHTML(
                            bilty.origin_branch_name || "-"
                        )}</td>

                        <td>${escapeRecordHTML(
                            bilty.destination_branch_name || "-"
                        )}</td>

                        <td>${Number(bilty.total_units || 0)}</td>

                        <td>${formatRecordDate(bilty.dispatch_date)}</td>

                        <td>${formatRecordDate(bilty.receiving_date)}</td>

                        <td>₹${Number(
                            bilty.total_charges || 0
                        ).toLocaleString("en-IN")}</td>

                        <td>
                            <span class="status ${statusClass}">
                                ${escapeRecordHTML(status)}
                            </span>
                        </td>
                    </tr>
                `;

            }).join("");

            if (recordsCount) {
                recordsCount.textContent =
                    `Showing ${records.length} records`;
            }
        }

        function filterBiltyRecords() {

            const searchText = searchBilty
                ? searchBilty.value.trim().toLowerCase()
                : "";

            const startDate = fromDate ? fromDate.value : "";
            const endDate = toDate ? toDate.value : "";
            const destinationId = destination ? destination.value : "";

            const results = allBilties.filter(function (bilty) {

                const searchData = [
                    bilty.lr_number,
                    bilty.booking_number,
                    bilty.sender_name,
                    bilty.sender_phone,
                    bilty.origin_branch_name,
                    bilty.destination_branch_name
                ].join(" ").toLowerCase();

                if (searchText && !searchData.includes(searchText)) {
                    return false;
                }

                const bookingDate = recordDateKey(
                    bilty.booking_date || bilty.generated_at
                );

                if (startDate && (!bookingDate || bookingDate < startDate)) {
                    return false;
                }

                if (endDate && (!bookingDate || bookingDate > endDate)) {
                    return false;
                }

                if (
                    destinationId &&
                    String(bilty.destination_branch_id) !== destinationId
                ) {
                    return false;
                }

                return true;
            });

            renderBiltyRecords(results);
        }

        async function loadBiltyRecords() {

            recordsTableBody.innerHTML = `
                <tr>
                    <td colspan="10">Loading Bilty Records...</td>
                </tr>
            `;

            try {

                const response = await fetch(
                    `${API_BASE_URL}/bilty`,
                    {
                        method: "GET",
                        headers: {
                            "Authorization": `Bearer ${token}`,
                            "Content-Type": "application/json"
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Unable to load Bilty Records."
                    );
                }

                allBilties = Array.isArray(data.bilties)
                    ? data.bilties
                    : [];

                updateBiltySummary();
                loadBiltyDestinations();
                filterBiltyRecords();

            } catch (error) {

                console.error("Bilty Records Error:", error);

                recordsTableBody.innerHTML = `
                    <tr>
                        <td colspan="10">
                            ${escapeRecordHTML(error.message)}
                        </td>
                    </tr>
                `;

                if (recordsCount) {
                    recordsCount.textContent = "Unable to load records";
                }
            }
        }

        if (searchBtn) {
            searchBtn.addEventListener("click", filterBiltyRecords);
        }

        if (resetBtn) {

            resetBtn.addEventListener("click", function () {

                if (searchBilty) searchBilty.value = "";
                if (fromDate) fromDate.value = "";
                if (toDate) toDate.value = "";
                if (destination) destination.value = "";

                filterBiltyRecords();
            });
        }

        if (searchBilty) {
            searchBilty.addEventListener("keydown", function (event) {
                if (event.key === "Enter") {
                    filterBiltyRecords();
                }
            });
        }

        // EXPORT FILTERED RECORDS TO CSV
        if (exportBtn) {

            exportBtn.addEventListener("click", function () {

                if (filteredBilties.length === 0) {
                    alert("No records available to export.");
                    return;
                }

                const headers = [
                    "Bilty No",
                    "Sender Name",
                    "Mobile",
                    "From Branch",
                    "Destination",
                    "Total Units",
                    "Dispatch Date",
                    "Receiving Date",
                    "Amount",
                    "Status"
                ];

                const rows = filteredBilties.map(function (bilty) {

                    return [
                        bilty.lr_number || bilty.booking_number || "",
                        bilty.sender_name || "",
                        bilty.sender_phone || "",
                        bilty.origin_branch_name || "",
                        bilty.destination_branch_name || "",
                        bilty.total_units || 0,
                        bilty.dispatch_date || "",
                        bilty.receiving_date || "",
                        bilty.total_charges || 0,
                        bilty.status || ""
                    ];
                });

                const csv = [headers, ...rows]
                    .map(row => row.map(value =>
                        `"${String(value ?? "").replace(/"/g, '""')}"`
                    ).join(","))
                    .join("\n");

                const blob = new Blob(
                    ["\uFEFF" + csv],
                    { type: "text/csv;charset=utf-8;" }
                );

                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");

                link.href = url;
                link.download = "Bilty-Records.csv";

                document.body.appendChild(link);
                link.click();
                link.remove();

                URL.revokeObjectURL(url);
            });
        }

        // LOAD RECORDS
        loadBiltyRecords();
    }

    // =================================
// EMPLOYEE TRACKING
// =================================

(function () {

    const trackingSearchInput = document.getElementById("trackingSearch");
    const trackingSearchButton = document.getElementById("searchBtn");
    const trackingResult = document.querySelector(".tracking-result");
    const trackingEmptyMessage = document.getElementById("emptyMessage");

    // Tracking page par hi code run hoga
    if (!trackingSearchInput || !trackingSearchButton || !trackingResult) {
        return;
    }

    const trackingToken = getEmployeeToken();

    if (!trackingToken) {
        window.location.replace("index.html");
        return;
    }

    // ---------------------------------
    // API REQUEST HELPER
    // ---------------------------------

    async function trackingFetch(url) {

        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${trackingToken}`,
                "Content-Type": "application/json"
            }
        });

        let data = {};

        try {
            data = await response.json();
        } catch (error) {
            throw new Error("Server se valid response nahi mila.");
        }

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message || "Requested information nahi mili."
            );
        }

        return data;
    }

    // ---------------------------------
    // SAFE TEXT
    // ---------------------------------

    function trackingText(value) {
        return String(value ?? "-").trim() || "-";
    }

    function trackingEscapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            }[char];
        });
    }

    // ---------------------------------
    // DATE FORMAT
    // ---------------------------------

    function formatTrackingDate(value) {

        if (!value) return "-";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "-";
        }

        return date.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    // ---------------------------------
    // UPDATE EXISTING INFO BOX
    // ---------------------------------

    function updateTrackingInfo(label, value, section = trackingResult) {

        if (!section) return;

        const boxes = section.querySelectorAll(".info-box");

        boxes.forEach(function (box) {

            const heading = box.querySelector("span, h4, h5, label");

            if (
                heading &&
                heading.textContent.trim().toLowerCase() ===
                label.toLowerCase()
            ) {

                const valueElement = box.querySelector("strong, p");

                if (valueElement) {
                    valueElement.textContent = trackingText(value);
                }
            }
        });
    }

    // ---------------------------------
    // CLEAR OLD VALUES
    // ---------------------------------

    function clearTrackingInfo() {

        trackingResult.querySelectorAll(".info-box").forEach(function (box) {

            const valueElement = box.querySelector("strong, p");

            if (valueElement) {
                valueElement.textContent = "-";
            }
        });

        const timeline = trackingResult.querySelector(".timeline");

        if (timeline) {
            timeline.innerHTML = "";
        }

        const statusBadge = trackingResult.querySelector(".status-badge");

        if (statusBadge) {
            statusBadge.textContent = "Status Not Available";
        }

        const extraSections = trackingResult.querySelectorAll(
            ".tracking-extra-details"
        );

        extraSections.forEach(function (section) {
            section.remove();
        });
    }

    // ---------------------------------
    // SHOW ERROR / EMPTY MESSAGE
    // ---------------------------------

    function showTrackingMessage(message) {

        trackingResult.style.display = "none";

        if (trackingEmptyMessage) {

            trackingEmptyMessage.style.display = "block";

            const messageElement = trackingEmptyMessage.querySelector("p");

            if (messageElement) {
                messageElement.textContent = message;
            }
        }
    }

    // ---------------------------------
    // SEARCH BILTY IN EMPLOYEE RECORDS
    // LR NUMBER / BOOKING NUMBER /
    // SENDER MOBILE / SENDER NAME
    // ---------------------------------

    async function findTrackingBilty(searchValue) {

        const data = await trackingFetch(`${API_BASE_URL}/bilty`);

        const bilties = Array.isArray(data.bilties)
            ? data.bilties
            : [];

        const search = searchValue.toLowerCase();
        const searchDigits = search.replace(/\D/g, "");

        const matchedBilties = bilties.filter(function (bilty) {

            const lrNumber = String(bilty.lr_number || "").toLowerCase();
            const bookingNumber = String(
                bilty.booking_number || ""
            ).toLowerCase();

            const senderName = String(
                bilty.sender_name || ""
            ).toLowerCase();

            const senderPhone = String(
                bilty.sender_phone || ""
            ).replace(/\D/g, "");

            return (
                lrNumber.includes(search) ||
                bookingNumber.includes(search) ||
                senderName.includes(search) ||
                (
                    searchDigits.length > 0 &&
                    senderPhone.includes(searchDigits)
                )
            );
        });

        if (matchedBilties.length === 0) {
            throw new Error("Is search se koi Bilty record nahi mila.");
        }

        if (matchedBilties.length > 1) {
            throw new Error(
                "Multiple Bilty records mile. Please exact Bilty Number enter karein."
            );
        }

        return matchedBilties[0];
    }

    // ---------------------------------
    // LOAD BILTY DETAILS
    // ---------------------------------

    async function loadTrackingBiltyDetails(biltyId) {

        return await trackingFetch(
            `${API_BASE_URL}/bilty/${encodeURIComponent(biltyId)}`
        );
    }

    // ---------------------------------
    // LOAD TRACKING HISTORY
    // ---------------------------------

    async function loadTrackingHistory(bookingNumber) {

        try {

            return await trackingFetch(
                `${API_BASE_URL}/tracking/number/${encodeURIComponent(bookingNumber)}`
            );

        } catch (error) {

            // Bilty ho sakti hai lekin abhi tracking update na hua ho
            return {
                success: true,
                tracking_history: [],
                current_status: null
            };
        }
    }

    // ---------------------------------
    // LOAD DISPATCH / VEHICLE DETAILS
    // ---------------------------------

    async function loadTrackingDispatch(history) {

        if (!Array.isArray(history) || history.length === 0) {
            return null;
        }

        const dispatchHistory = [...history].reverse().find(function (item) {
            return item.dispatch_id;
        });

        if (!dispatchHistory) {
            return null;
        }

        try {

            const data = await trackingFetch(
                `${API_BASE_URL}/dispatch/${encodeURIComponent(
                    dispatchHistory.dispatch_id
                )}`
            );

            return data.dispatch || data;

        } catch (error) {

            console.warn("Dispatch details unavailable:", error.message);

            return null;
        }
    }

    // ---------------------------------
    // DISPLAY EXTRA BILTY DETAILS
    // ---------------------------------

    function addTrackingExtraDetails(bilty, items) {

        const mainGrid = trackingResult.querySelector(".bilty-info-grid");

        if (!mainGrid) return;

        const extraSection = document.createElement("div");

        extraSection.className = "tracking-extra-details";

        const senderAddress =
            bilty.sender_address ||
            bilty.sender_full_address ||
            "-";

        const receiverAddress =
            bilty.receiver_address ||
            bilty.receiver_full_address ||
            "-";

        const receiverMobile =
            bilty.receiver_phone ||
            bilty.receiver_mobile ||
            "-";

        extraSection.innerHTML = `
            <h3>Sender & Receiver Details</h3>

            <div class="bilty-info-grid">

                <div class="info-box">
                    <span>Sender Address</span>
                    <strong>${trackingEscapeHTML(senderAddress)}</strong>
                </div>

                <div class="info-box">
                    <span>Receiver Mobile</span>
                    <strong>${trackingEscapeHTML(receiverMobile)}</strong>
                </div>

                <div class="info-box">
                    <span>Receiver Address</span>
                    <strong>${trackingEscapeHTML(receiverAddress)}</strong>
                </div>

            </div>

            <h3>Consignment Details</h3>

            <div class="tracking-items-list">
                ${
                    Array.isArray(items) && items.length > 0
                        ? items.map(function (item, index) {

                            return `
                                <div class="info-box">
                                    <span>Item ${index + 1}</span>
                                    <strong>
                                        ${trackingEscapeHTML(
                                            item.item_description ||
                                            item.consignment_type ||
                                            "-"
                                        )}
                                        |
                                        Units: ${trackingEscapeHTML(
                                            item.quantity ?? "-"
                                        )}
                                        |
                                        Amount: ₹${trackingEscapeHTML(
                                            item.amount ?? "-"
                                        )}
                                    </strong>
                                </div>
                            `;

                        }).join("")
                        : "<p>No consignment item details available.</p>"
                }
            </div>
        `;

        mainGrid.insertAdjacentElement("afterend", extraSection);
    }

    // ---------------------------------
    // DISPLAY VEHICLE DETAILS
    // ---------------------------------

    function displayTrackingVehicle(dispatch) {

        if (!dispatch) return;

        const vehicleSection = trackingResult.querySelector(
            ".vehicle-section"
        );

        if (!vehicleSection) return;

        updateTrackingInfo(
            "Vehicle Number",
            dispatch.vehicle_number,
            vehicleSection
        );

        updateTrackingInfo(
            "Vehicle Type",
            dispatch.transport_mode,
            vehicleSection
        );

        updateTrackingInfo(
            "Driver Name",
            dispatch.driver_name,
            vehicleSection
        );

        updateTrackingInfo(
            "Driver Mobile",
            dispatch.driver_phone,
            vehicleSection
        );
    }

    // ---------------------------------
    // DISPLAY RECEIVING DETAILS
    // ---------------------------------

    function displayTrackingReceiving(history) {

        const receivingSection = trackingResult.querySelector(
            ".receiving-section"
        );

        if (!receivingSection) return;

        const receivedEvent = Array.isArray(history)
            ? [...history].reverse().find(function (item) {
                return String(item.tracking_status || "").toLowerCase() ===
                    "received_at_branch";
            })
            : null;

        if (!receivedEvent) {

            updateTrackingInfo(
                "Receiving Status",
                "Pending",
                receivingSection
            );

            return;
        }

        updateTrackingInfo(
            "Received Branch",
            receivedEvent.branch_name,
            receivingSection
        );

        updateTrackingInfo(
            "Received Date",
            formatTrackingDate(receivedEvent.created_at),
            receivingSection
        );

        // Existing receiving API does not return received unit count
        updateTrackingInfo(
            "Received Units",
            "-",
            receivingSection
        );

        updateTrackingInfo(
            "Receiving Status",
            "Received at Destination Branch",
            receivingSection
        );
    }

    // ---------------------------------
    // TIMELINE STATUS LABEL
    // ---------------------------------

    function getTrackingStatusLabel(status) {

        const statusMap = {
            booked: "Bilty Generated",
            booking_created: "Bilty Generated",
            dispatched: "Dispatched",
            in_transit: "In Transit",
            received_at_branch: "Received at Destination Branch"
        };

        const normalized = String(status || "").toLowerCase();

        return statusMap[normalized] ||
            normalized.replace(/_/g, " ").replace(/\b\w/g, function (char) {
                return char.toUpperCase();
            });
    }

    // ---------------------------------
    // DISPLAY TRACKING TIMELINE
    // ---------------------------------

    function displayTrackingTimeline(history, bilty) {

        const timeline = trackingResult.querySelector(".timeline");

        if (!timeline) return;

        let events = Array.isArray(history) ? [...history] : [];

        // Bilty creation date is available from the Bilty record.
        // Add it only if API history does not already contain a booking event.
        const hasBookingEvent = events.some(function (item) {

            const status = String(
                item.tracking_status || ""
            ).toLowerCase();

            return (
                status === "booked" ||
                status === "booking_created"
            );
        });

        if (!hasBookingEvent) {

            const bookingDate =
                bilty.booking_date ||
                bilty.generated_at;

            if (bookingDate) {

                events.unshift({
                    tracking_status: "booking_created",
                    branch_name: bilty.origin_branch_name || "-",
                    tracking_note: "Bilty booking created.",
                    created_at: bookingDate
                });
            }
        }

        if (events.length === 0) {

            timeline.innerHTML = `
                <div class="timeline-item current">
                    <div class="timeline-content">
                        <h4>Bilty Generated</h4>
                        <p>Tracking movement update abhi available nahi hai.</p>
                    </div>
                </div>
            `;

            return;
        }

        timeline.innerHTML = events.map(function (item, index) {

            const status = getTrackingStatusLabel(
                item.tracking_status
            );

            const branchName = trackingText(item.branch_name);
            const note = item.tracking_note || "";
            const dispatchNumber = item.dispatch_number || "";

            const date = formatTrackingDate(item.created_at);

            const isLatest = index === events.length - 1;

            return `
                <div class="timeline-item ${
                    isLatest ? "current" : "completed"
                }">

                    <div class="timeline-marker"></div>

                    <div class="timeline-content">

                        <h4>${trackingEscapeHTML(status)}</h4>

                        <p>
                            Branch:
                            ${trackingEscapeHTML(branchName)}
                        </p>

                        ${
                            note
                                ? `<p>${trackingEscapeHTML(note)}</p>`
                                : ""
                        }

                        ${
                            dispatchNumber
                                ? `<p>Dispatch No: ${
                                    trackingEscapeHTML(dispatchNumber)
                                }</p>`
                                : ""
                        }

                        <small>${trackingEscapeHTML(date)}</small>

                    </div>

                </div>
            `;

        }).join("");
    }

    // ---------------------------------
    // MAIN TRACKING SEARCH
    // ---------------------------------

    async function searchEmployeeTracking() {

        const searchValue = trackingSearchInput.value.trim();

        if (!searchValue) {

            alert(
                "Please enter Bilty Number, Mobile Number or Sender Name."
            );

            trackingSearchInput.focus();

            return;
        }

        trackingSearchButton.disabled = true;
        trackingSearchButton.textContent = "Searching...";

        trackingResult.style.display = "none";

        if (trackingEmptyMessage) {
            trackingEmptyMessage.style.display = "none";
        }

        try {

            clearTrackingInfo();

            // 1. Search Bilty in employee's existing records
            const matchedBilty = await findTrackingBilty(searchValue);

            if (!matchedBilty.bilty_id) {
                throw new Error("Bilty ID record mein available nahi hai.");
            }

            // 2. Load full Bilty details and movement history
            const [biltyData, trackingData] = await Promise.all([
                loadTrackingBiltyDetails(matchedBilty.bilty_id),
                loadTrackingHistory(matchedBilty.booking_number)
            ]);

            const bilty = biltyData.bilty || biltyData;

            const items = Array.isArray(biltyData.items)
                ? biltyData.items
                : [];

            const history = Array.isArray(
                trackingData.tracking_history
            )
                ? trackingData.tracking_history
                : [];

            // 3. Load dispatch details using dispatch ID from history
            const dispatch = await loadTrackingDispatch(history);

           // 4. Show Bilty information
            updateTrackingInfo(
                "Bilty Number",
                bilty.lr_number ||
                bilty.booking_number ||
                matchedBilty.lr_number
            );

            updateTrackingInfo(
                "Booking Date",
                formatTrackingDate(
                    bilty.booking_date ||
                    bilty.generated_at
                )
            );

            updateTrackingInfo(
                "Sender Name",
                bilty.sender_name
            );

            updateTrackingInfo(
                "Sender Mobile",
                bilty.sender_phone
            );

            updateTrackingInfo(
                "From Branch",
                bilty.origin_branch_name
            );

            updateTrackingInfo(
                "Destination Branch",
                bilty.destination_branch_name
            );

            updateTrackingInfo(
                "Receiver Name",
                bilty.receiver_name
            );

            updateTrackingInfo(
                "Total Units",
                bilty.total_units ??
                matchedBilty.total_units
            );

            // 5. Current status
            const statusBadge = trackingResult.querySelector(
                ".status-badge"
            );

            if (statusBadge) {

                const currentStatus =
                    trackingData.current_status ||
                    bilty.status ||
                    bilty.bilty_status ||
                    "Pending Dispatch";

                statusBadge.textContent =
                    getTrackingStatusLabel(currentStatus);
            }

            // 6. Sender, receiver and item information
            addTrackingExtraDetails(bilty, items);

            // 7. Vehicle and driver information
            displayTrackingVehicle(dispatch);

            // 8. Receiving information
            displayTrackingReceiving(history);

            // 9. Complete movement timeline
            displayTrackingTimeline(history, bilty);

            // Show final result
            trackingResult.style.display = "block";

            if (trackingEmptyMessage) {
                trackingEmptyMessage.style.display = "none";
            }

        } catch (error) {

            console.error("Tracking Error:", error);

            showTrackingMessage(
                error.message ||
                "Unable to load tracking details."
            );

            alert(
                error.message ||
                "Unable to load tracking details."
            );

        } finally {

            trackingSearchButton.disabled = false;
            trackingSearchButton.textContent = "Search Bilty";
        }
    }
    // ---------------------------------
    // SEARCH BUTTON
    // ---------------------------------

    trackingSearchButton.addEventListener(
        "click",
        searchEmployeeTracking
    );

    // ---------------------------------
    // ENTER KEY SEARCH
    // ---------------------------------

    trackingSearchInput.addEventListener(
        "keydown",
        function (event) {

            if (event.key === "Enter") {
                event.preventDefault();
                searchEmployeeTracking();
            }
        }
    );

    // ==========================================
// CASH RECORDS - DATABASE CONNECTION
// ==========================================

const cashRecordsTableBody = document.querySelector(
    "#cashRecordsTableBody"
);

if (cashRecordsTableBody) {

    const token = getEmployeeToken();

    if (!token) {
        window.location.href = "index.html";
        return;
    }

    const formatCurrency = (amount) => {
        return "₹" + Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        });
    };

    const formatDate = (dateValue) => {
        if (!dateValue) return "-";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) return "-";

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    };

    const loadCashRecords = async () => {

        try {
            cashRecordsTableBody.innerHTML = `
                <tr>
                    <td colspan="8">Loading cash records...</td>
                </tr>
            `;

            const response = await fetch(
                `${API_BASE_URL}/payments`,
                {
                    method: "GET",
                    headers: {
                        "Authorization": `Bearer ${token}`,
                        "Content-Type": "application/json"
                    }
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Unable to load cash records"
                );
            }

            const payments = data.payments || [];

            if (payments.length === 0) {
                cashRecordsTableBody.innerHTML = `
                    <tr>
                        <td colspan="8">No cash records found.</td>
                    </tr>
                `;
                return;
            }

            // Group payments by booking
            const bookingMap = new Map();

            payments.forEach(payment => {

                const bookingId = payment.booking_id;

                if (!bookingMap.has(bookingId)) {
                    bookingMap.set(bookingId, {
                        bookingNumber: payment.booking_number,
                        senderName: payment.sender_name || "-",
                        totalCharges: Number(payment.total_charges || 0),
                        labourCharges: Number(payment.hamali || 0),
                        cashReceived: 0,
                        paymentDate: payment.payment_date,
                        paymentStatus: payment.payment_status
                    });
                }

                const booking = bookingMap.get(bookingId);

                if (payment.payment_status === "successful") {
                    booking.cashReceived += Number(payment.amount || 0);
                }

                if (
                    payment.payment_date &&
                    (!booking.paymentDate ||
                    new Date(payment.payment_date) >
                    new Date(booking.paymentDate))
                ) {
                    booking.paymentDate = payment.payment_date;
                }
            });

            cashRecordsTableBody.innerHTML = "";

            bookingMap.forEach(booking => {

                const balance = Math.max(
                    0,
                    booking.totalCharges - booking.cashReceived
                );

                let statusClass = "pending";
                let statusText = "Pending";

                if (booking.cashReceived > 0 && balance > 0) {
                    statusClass = "partial";
                    statusText = "Partial";
                } else if (booking.cashReceived > 0 && balance === 0) {
                    statusClass = "paid";
                    statusText = "Paid";
                }

                const row = document.createElement("tr");

                const values = [
                    formatDate(booking.paymentDate),
                    booking.bookingNumber || "-",
                    booking.senderName,
                    formatCurrency(booking.totalCharges),
                    formatCurrency(booking.labourCharges),
                    formatCurrency(booking.cashReceived),
                    formatCurrency(balance)
                ];

                values.forEach(value => {
                    const td = document.createElement("td");
                    td.textContent = value;
                    row.appendChild(td);
                });

                const statusCell = document.createElement("td");
                const statusSpan = document.createElement("span");

                statusSpan.className = `status ${statusClass}`;
                statusSpan.textContent = statusText;

                statusCell.appendChild(statusSpan);
                row.appendChild(statusCell);

                cashRecordsTableBody.appendChild(row);
            });

        } catch (error) {

            console.error("Cash Records Error:", error);

            cashRecordsTableBody.innerHTML = `
                <tr>
                    <td colspan="8">
                        Unable to load cash records.
                    </td>
                </tr>
            `;
        }
    };

    loadCashRecords();
}

})();
    // =================================
    // EMPLOYEE LOGOUT
    // =================================

    document.addEventListener("click", function (event) {

        const logoutButton = event.target.closest(".logout-link");

        if (!logoutButton) return;

        event.preventDefault();

        clearEmployeeAuth();

        window.location.replace("index.html");
    });

});