
 // =====================================================
 // CAMPUSGEAR - BLOCKCHAIN EQUIPMENT MANAGEMENT SYSTEM
 // =====================================================


 // 1. SMART CONTRACT CONFIGURATION

const contractAddress = "0xB7f8BC63BbcaD18155201308C8f3540b07f84F5e";

const HARDHAT_CHAIN_ID = 31337n;
const BACKEND_URL = "https://campusgear-backend.onrender.com";

const ADMIN_ACCOUNT = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

let provider;
let signer;
let campusGear;
let currentAccount;

let isAdmin = false;
let isConnecting = false;


// 2. GET HTML ELEMENTS

const connectButton = document.getElementById("connectWallet");

const totalEquipmentElement = document.getElementById("totalEquipment");
const availableEquipmentElement = document.getElementById("availableEquipment");
const borrowedEquipmentElement = document.getElementById("borrowedEquipment");

const equipmentList = document.getElementById("equipmentList");
const equipmentSection = document.querySelector(".equipment-section");

const studentRequestPanel = document.getElementById("studentRequestPanel");
const studentRequestForm = document.getElementById("studentRequestForm");

const selectedEquipmentId = document.getElementById("selectedEquipmentId");

const cancelRequestButton = document.getElementById("cancelRequestButton");

const studentRequestStatus = document.getElementById("studentRequestStatus");
const studentRequestStatusContent = document.getElementById("studentRequestStatusContent");

const adminRequestsSection = document.getElementById("adminRequestsSection");


// 3. CHECK REQUIRED ELEMENTS

if (!connectButton || !equipmentList || !equipmentSection) {
    alert("Some required CampusGear HTML elements are missing. Please check index.html.");
}


// 4. GET SELECTED METAMASK ACCOUNT

async function getSelectedMetaMaskAccount() {

    const accounts = await window.ethereum.request({
        method: "eth_accounts"
    });

    if (!accounts || accounts.length === 0) {
        throw new Error("No MetaMask account is connected.");
    }

    return ethers.getAddress(accounts[0]);
}


// 5. VERIFY WALLET WITH BACKEND


async function verifyWalletWithBackend(walletAddress) {

    const challengeResponse = await fetch(
        `${BACKEND_URL}/auth/challenge`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                walletAddress: walletAddress
            })
        }
    );

    const challengeData = await challengeResponse.json();

    if (!challengeResponse.ok) {
        throw new Error(
            challengeData.message || "Could not create wallet challenge."
        );
    }

    const signature = await signer.signMessage(
        challengeData.challenge
    );

    const verifyResponse = await fetch(
        `${BACKEND_URL}/auth/verify`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                walletAddress: walletAddress,
                signature: signature
            })
        }
    );

    const verifyData = await verifyResponse.json();
    console.log(
    "BACKEND VERIFICATION RESPONSE:",
    verifyResponse.status,
    verifyData
    );
    if (!verifyResponse.ok) {
        throw new Error(
            verifyData.message || "Wallet verification failed."
        );
    }

    // Save the temporary authentication token
    if (!verifyData.token) {
        throw new Error("Backend did not return an authentication token.");
    }

    window.campusGearAuthToken = verifyData.token;

    return verifyData;
}


// 6. CONNECT METAMASK

async function connectWallet() {

    if (isConnecting) return;

    if (!window.ethereum) {
        alert("Please install MetaMask.");
        return;
    }

    if (!window.ethers) {
        alert("Ethers.js is not loaded.");
        return;
    }

    if (!connectButton) return;

    try {

        isConnecting = true;

        connectButton.disabled = true;
        connectButton.textContent = "Connecting...";

        const accounts = await window.ethereum.request({
            method: "eth_requestAccounts"
        });

        if (!accounts || accounts.length === 0) {
            throw new Error("Please select a MetaMask account.");
        }

        provider = new ethers.BrowserProvider(window.ethereum);

        // CHECK NETWORK

        let network = await provider.getNetwork();

        if (network.chainId !== HARDHAT_CHAIN_ID) {

            await window.ethereum.request({
                method: "wallet_switchEthereumChain",
                params: [{ chainId: "0x7a69" }]
            });

            provider = new ethers.BrowserProvider(window.ethereum);

            network = await provider.getNetwork();
        }

        if (network.chainId !== HARDHAT_CHAIN_ID) {
            throw new Error("Please connect to Hardhat Local.");
        }

        // GET CURRENT ACCOUNT

        currentAccount = await getSelectedMetaMaskAccount();

        signer = await provider.getSigner(currentAccount);

        // VERIFY WALLET WITH BACKEND

        await verifyWalletWithBackend(currentAccount);

        // LOAD CONTRACT ABI

        const response = await fetch("./CampusGear.json");

        if (!response.ok) {
            throw new Error("Unable to load CampusGear.json.");
        }

        const contractData = await response.json();

        if (!contractData.abi) {
            throw new Error("Contract ABI is missing.");
        }

        // CHECK CONTRACT ADDRESS

        const code = await provider.getCode(contractAddress);

        if (code === "0x") {
            throw new Error("No smart contract found at this address.");
        }

        // CONNECT TO SMART CONTRACT

        campusGear = new ethers.Contract(
            contractAddress,
            contractData.abi,
            signer
        );

        // VERIFY ADMINISTRATOR

        const ownerAddress = await campusGear.owner();

        if (ownerAddress.toLowerCase() !== ADMIN_ACCOUNT.toLowerCase()) {
            throw new Error("Unexpected contract administrator.");
        }

        // DETERMINE USER ROLE

        isAdmin =
            currentAccount.toLowerCase() === ADMIN_ACCOUNT.toLowerCase();

        // UPDATE BUTTON

        connectButton.textContent =
            currentAccount.slice(0, 6) +
            "..." +
            currentAccount.slice(-4);

        // SHOW APPROPRIATE SECTIONS

        if (isAdmin) {

            if (adminRequestsSection) {
                adminRequestsSection.hidden = false;
            }

            createAdminPanel();

            await loadPendingRequests();

        } else {

            if (adminRequestsSection) {
                adminRequestsSection.hidden = true;
            }

            if (studentRequestPanel) {
                studentRequestPanel.hidden = true;
            }

            removeAdminPanel();
        }

        await loadEquipment();

        alert(
            isAdmin
                ? "Administrator connected successfully!"
                : "Student wallet connected successfully!"
        );

    } catch (error) {

        campusGear = null;
        signer = null;
        provider = null;
        currentAccount = null;
        isAdmin = false;

        connectButton.textContent = "Connect Wallet";

        alert(error.shortMessage || error.message || "Connection failed.");

    } finally {

        isConnecting = false;
        connectButton.disabled = false;
    }
}


// 7. CREATE ADMIN PANEL

function createAdminPanel() {

    if (document.getElementById("adminPanel")) return;

    if (!equipmentSection) return;

    const adminPanel = document.createElement("div");

    adminPanel.id = "adminPanel";
    adminPanel.className = "admin-panel";

    adminPanel.innerHTML = `
        <h3>Administrator Panel</h3>

        <p>Add university equipment to the blockchain.</p>

        <form id="addEquipmentForm">

            <input
                type="text"
                id="equipmentName"
                placeholder="Enter equipment name"
                maxlength="100"
                required
            >

            <button type="submit" id="addEquipmentButton">
                Add Equipment
            </button>

        </form>

        <hr>

        <h3>Student Borrowing Requests</h3>

        <div id="pendingRequestsList">
            <p>Loading requests...</p>
        </div>
    `;

    const heading = equipmentSection.querySelector(".section-heading");

    if (heading) {
        equipmentSection.insertBefore(adminPanel, heading);
    } else {
        equipmentSection.prepend(adminPanel);
    }

    const pendingRequestsList = document.getElementById("pendingRequestsList");

    if (pendingRequestsList) {

        pendingRequestsList.addEventListener("click", async function(event) {

            const button = event.target.closest("button[data-request-action]");

            if (!button) return;

            const requestId = Number(button.dataset.id);
            const action = button.dataset.requestAction;

            try {

                button.disabled = true;

                let transaction;

                if (action === "approve") {

                    transaction = await campusGear.approveRequest(requestId);

                } else if (action === "reject") {

                    transaction = await campusGear.rejectRequest(requestId);

                } else {

                    button.disabled = false;
                    return;
                }

                await transaction.wait();

                alert("Request updated successfully!");

                await loadPendingRequests();
                await loadEquipment();

            } catch (error) {

                alert(
                    error.shortMessage ||
                    error.reason ||
                    error.message ||
                    "Could not update the request."
                );

                button.disabled = false;
            }
        });
    }

    const addEquipmentForm = document.getElementById("addEquipmentForm");

    if (addEquipmentForm) {
        addEquipmentForm.addEventListener("submit", addEquipment);
    }
}


// 8. REMOVE ADMIN PANEL

function removeAdminPanel() {

    const adminPanel = document.getElementById("adminPanel");

    if (adminPanel) {
        adminPanel.remove();
    }
}


// 9. ADD EQUIPMENT

async function addEquipment(event) {

    event.preventDefault();

    if (!campusGear || !isAdmin) {
        alert("Only the administrator can add equipment.");
        return;
    }

    const nameInput = document.getElementById("equipmentName");
    const addButton = document.getElementById("addEquipmentButton");

    if (!nameInput || !addButton) {
        alert("Equipment form is unavailable.");
        return;
    }

    const name = nameInput.value.trim();

    if (!name) {
        alert("Enter an equipment name.");
        return;
    }

    try {

        addButton.disabled = true;
        addButton.textContent = "Waiting for MetaMask...";

        const transaction = await campusGear.addEquipment(name);

        addButton.textContent = "Processing...";

        await transaction.wait();

        alert("Equipment added successfully!");

        nameInput.value = "";

        await loadEquipment();

    } catch (error) {

        alert(error.shortMessage || error.reason || error.message);

    } finally {

        addButton.disabled = false;
        addButton.textContent = "Add Equipment";
    }
}


// 10. LOAD STUDENT BORROWING REQUESTS


async function loadPendingRequests() {

    if (!campusGear || !isAdmin) return;

    const requestsList = document.getElementById("pendingRequestsList");

    if (!requestsList) return;

    try {

        requestsList.innerHTML = "<p>Loading requests...</p>";

        // Retrieve student information from backend
        const response = await fetch(
            `${BACKEND_URL}/admin/student-requests`,
            {
                headers: {
                    "Authorization": `Bearer ${window.campusGearAuthToken}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to retrieve student information.");
        }

        const studentRecords = new Map(
            data.requests.map(student => [
                Number(student.request_id),
                student
            ])
        );

        const nextRequestId = await campusGear.nextRequestId();

        let requestsHTML = "";

        for (let id = 1; id < Number(nextRequestId); id++) {

            const request = await campusGear.borrowRequests(id);

            if (Number(request.status) !== 0) continue;

            const equipment = await campusGear.equipment(
                request.equipmentId
            );

            const student = studentRecords.get(id);

            const studentName = student
                ? escapeHTML(student.full_name)
                : "Information not found";

            const studentId = student
                ? escapeHTML(student.student_id)
                : "Not available";

            const department = student
                ? escapeHTML(student.department)
                : "Not available";

            const wallet = escapeHTML(request.student);

            const equipmentName = escapeHTML(equipment.name);

            requestsHTML += `
                <div class="request-card">

                    <div class="request-card-header">
                        <div>
                            <span class="request-label">
                                BORROW REQUEST
                            </span>

                            <h3>Request #${id}</h3>
                        </div>

                        <span class="request-status">
                            Pending
                        </span>
                    </div>

                    <div class="request-equipment">
                        <span>Equipment requested</span>
                        <strong>${equipmentName}</strong>
                    </div>

                    <div class="request-student">

                        <h4>Student Information</h4>

                        <div class="student-detail">
                            <span>Full Name</span>
                            <strong>${studentName}</strong>
                        </div>

                        <div class="student-detail">
                            <span>Student ID</span>
                            <strong>${studentId}</strong>
                        </div>

                        <div class="student-detail">
                            <span>Department</span>
                            <strong>${department}</strong>
                        </div>

                        <div class="student-detail">
                            <span>Wallet Address</span>
                            <strong class="wallet-address">${wallet}</strong>
                        </div>

                    </div>

                    <div class="request-actions">

                        <button
                            class="approve-button"
                            data-request-action="approve"
                            data-id="${id}">
                            Approve Request
                        </button>

                        <button
                            class="reject-button"
                            data-request-action="reject"
                            data-id="${id}">
                            Reject Request
                        </button>

                    </div>

                </div>
            `;
        }

        requestsList.innerHTML = requestsHTML || `
            <p class="empty-message">
                No pending borrowing requests.
            </p>
        `;

    } catch (error) {

        console.error("Admin request loading failed:", error);

        requestsList.innerHTML = `
            <p class="empty-message">
                Unable to load student requests.
                ${escapeHTML(error.message)}
            </p>
        `;

    }
}



// 11. LOAD EQUIPMENT

async function loadEquipment() {

    if (!campusGear) return;

    if (!equipmentList) {
        alert("Equipment list is missing from the webpage.");
        return;
    }

    try {

        equipmentList.innerHTML = "<p>Loading equipment...</p>";

        const nextId = await campusGear.nextEquipmentId();
        const total = Number(nextId) - 1;

        let available = 0;
        let borrowed = 0;

        let equipmentHTML = "";

        // =========================================
        // LOAD STUDENT INFORMATION FOR ADMIN
        // =========================================

        const borrowerInfoByEquipment = new Map();

        if (isAdmin) {

            const response = await fetch(
                `${BACKEND_URL}/admin/student-requests`,
                {
                    headers: {
                        "Authorization":
                            `Bearer ${window.campusGearAuthToken}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Unable to load student information."
                );
            }

            const studentRecords = new Map(
                data.requests.map(student => [
                    Number(student.request_id),
                    student
                ])
            );

            // Find approved blockchain borrowing requests
            const nextRequestId =
                await campusGear.nextRequestId();

            for (
                let requestId = 1;
                requestId < Number(nextRequestId);
                requestId++
            ) {

                const request =
                    await campusGear.borrowRequests(requestId);

                // Status 1 means Approved
                if (Number(request.status) !== 1) {
                    continue;
                }

                const equipmentId =
                    Number(request.equipmentId);

                const student =
                    studentRecords.get(requestId);

                if (!student) {
                    continue;
                }

                borrowerInfoByEquipment.set(
                    equipmentId,
                    {
                        wallet: request.student.toLowerCase(),
                        fullName: student.full_name,
                        studentId: student.student_id,
                        department: student.department
                    }
                );
            }
        }

        // =========================================
        // DISPLAY EQUIPMENT
        // =========================================

        for (let id = 1; id <= total; id++) {

            const item = await campusGear.equipment(id);

            const name = item.name;
            const isAvailable = item.isAvailable;

            const borrower = await campusGear.borrowedBy(id);

            const isMyBorrowing =
                currentAccount &&
                borrower.toLowerCase() ===
                currentAccount.toLowerCase();

            if (isAvailable) {
                available++;
            } else {
                borrowed++;
            }

            // =====================================
            // DISPLAY ACTUAL BORROWER INFORMATION
            // =====================================

            let borrowerInformation = "";

            if (isAdmin && !isAvailable) {

                const student =
                    borrowerInfoByEquipment.get(id);

                // Confirm wallet matches blockchain
                if (
                    student &&
                    student.wallet === borrower.toLowerCase()
                ) {

                    borrowerInformation = `
                        <div class="borrower student-detail">

                            <h4>Borrower Information</h4>

                            <span>Full Name</span>
                            <strong>
                                ${escapeHTML(student.fullName)}
                            </strong>

                            <span>Student ID</span>
                            <strong>
                                ${escapeHTML(student.studentId)}
                            </strong>

                            <span>Department</span>
                            <strong>
                                ${escapeHTML(student.department)}
                            </strong>

                        </div>
                    `;

                } else {

                    borrowerInformation = `
                        <div class="borrower">
                            <strong>Borrower information unavailable</strong>
                            <p>
                                The blockchain record exists,
                                but matching student information
                                was not found.
                            </p>
                        </div>
                    `;
                }
            }

            let actionButton = "";

            // STUDENT REQUEST BUTTON

            if (isAvailable && !isAdmin) {

                actionButton = `
                    <button
                        class="borrow-btn"
                        data-action="request"
                        data-id="${id}">
                        Request Equipment
                    </button>
                `;
            }

            // ADMIN OR ACTUAL BORROWER RETURN BUTTON

            if (!isAvailable && (isAdmin || isMyBorrowing)) {

                actionButton = `
                    <button
                        class="return-btn"
                        data-action="return"
                        data-id="${id}">
                        ${
                            isAdmin
                                ? "Confirm Return"
                                : "Return Equipment"
                        }
                    </button>
                `;
            }

            equipmentHTML += `
                <div class="equipment-card">

                    <div class="equipment-icon">
                        ${isAvailable ? "📦" : "🔒"}
                    </div>

                    <h3>${escapeHTML(name)}</h3>

                    <p>Equipment ID: #${id}</p>

                    <span class="status ${
                        isAvailable ? "available" : "borrowed"
                    }">
                        ${isAvailable ? "Available" : "Borrowed"}
                    </span>

                    ${borrowerInformation}

                    <div class="equipment-actions">
                        ${actionButton}
                    </div>

                </div>
            `;
        }

        // UPDATE EQUIPMENT STATISTICS

        if (totalEquipmentElement) {
            totalEquipmentElement.textContent = total;
        }

        if (availableEquipmentElement) {
            availableEquipmentElement.textContent = available;
        }

        if (borrowedEquipmentElement) {
            borrowedEquipmentElement.textContent = borrowed;
        }

        equipmentList.innerHTML = equipmentHTML || `
            <p class="empty-message">
                No equipment has been added yet.
            </p>
        `;

    } catch (error) {

        equipmentList.innerHTML = `
            <p class="empty-message">
                Unable to load equipment.
            </p>
        `;

        alert(
            error.shortMessage ||
            error.message ||
            "Equipment loading failed."
        );
    }
}

// 12. ESCAPE HTML

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, function(character) {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}


// 13. OPEN STUDENT REQUEST FORM

function openStudentRequestForm(equipmentId) {

    if (!campusGear || isAdmin) {
        alert("Only students can submit borrowing requests.");
        return;
    }

    if (!studentRequestPanel || !selectedEquipmentId) {
        alert("Student request form is unavailable.");
        return;
    }

    selectedEquipmentId.value = equipmentId;

    studentRequestPanel.hidden = false;

    studentRequestPanel.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


// 14. SUBMIT STUDENT BORROWING REQUEST


async function submitStudentRequest(event) {

    event.preventDefault();

    if (!campusGear || isAdmin) {
        alert("Please connect using a student wallet.");
        return;
    }

    if (!selectedEquipmentId || !studentRequestForm) {
        alert("Student request form is unavailable.");
        return;
    }

    const equipmentId = Number(selectedEquipmentId.value);

    const fullName = document.getElementById("studentFullName").value.trim();
    const studentId = document.getElementById("studentId").value.trim();
    const department = document.getElementById("studentDepartment").value.trim();

    const submitButton = document.getElementById("submitRequestButton");

    if (!submitButton) {
        alert("Submit button is missing.");
        return;
    }

    if (!equipmentId || equipmentId <= 0) {
        alert("Please select equipment.");
        return;
    }

    if (!fullName || !studentId || !department) {
        alert("Please complete all student information.");
        return;
    }

    if (!window.campusGearAuthToken) {
        alert("Please disconnect and reconnect your wallet to verify it.");
        return;
    }

    try {

        submitButton.disabled = true;
        submitButton.textContent = "Waiting for MetaMask...";

        // Submit borrowing request to blockchain
        const transaction = await campusGear.requestBorrow(equipmentId);

        submitButton.textContent = "Confirming blockchain transaction...";

        const receipt = await transaction.wait();

        // Find the borrowing request event
        let submittedRequest = null;

        for (const log of receipt.logs) {

            try {

                const parsedLog = campusGear.interface.parseLog(log);

                if (parsedLog && parsedLog.name === "BorrowRequestSubmitted") {
                    submittedRequest = parsedLog;
                    break;
                }

            } catch (error) {
                // Ignore logs that do not belong to this contract
            }

        }

        if (!submittedRequest) {
            throw new Error(
                "Blockchain transaction succeeded, but its request event was not found. Contact the administrator."
            );
        }

        const requestId = Number(submittedRequest.args.requestId);
        const eventEquipmentId = Number(submittedRequest.args.equipmentId);
        const eventStudent = submittedRequest.args.student;

        if (
            !Number.isSafeInteger(requestId) ||
            requestId <= 0 ||
            eventEquipmentId !== equipmentId ||
            eventStudent.toLowerCase() !== currentAccount.toLowerCase()
        ) {
            throw new Error(
                "The blockchain request information could not be verified."
            );
        }

        submitButton.textContent = "Saving student information...";

        // Save student information in backend database
        const response = await fetch(
            `${BACKEND_URL}/student-requests`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${window.campusGearAuthToken}`
                },
            body: JSON.stringify({
                requestId: requestId,
                equipmentId: equipmentId,
                fullName: fullName,
                studentId: studentId,
                department: department
        })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                `Blockchain request #${requestId} was submitted, but student information was not saved: ${data.message}`
            );
        }

        alert(
            `Borrowing request submitted successfully!\nRequest ID: ${requestId}`
        );

        studentRequestForm.reset();
        studentRequestPanel.hidden = true;

        await loadEquipment();

    } catch (error) {

        alert(error.shortMessage || error.message || "Request submission failed.");

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = "Submit Request";

    }

}


// STUDENT REQUEST FORM LISTENER

if (studentRequestForm) {
    studentRequestForm.addEventListener("submit", submitStudentRequest);
}


// 15. CANCEL STUDENT REQUEST

if (cancelRequestButton) {

    cancelRequestButton.addEventListener("click", function() {

        if (studentRequestPanel) {
            studentRequestPanel.hidden = true;
        }

        if (studentRequestForm) {
            studentRequestForm.reset();
        }
    });
}


// 16. HANDLE EQUIPMENT BUTTON CLICKS

if (equipmentList) {

    equipmentList.addEventListener("click", async function(event) {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const equipmentId = Number(button.dataset.id);
        const action = button.dataset.action;

        if (!campusGear || !currentAccount) {
            alert("Please connect your wallet first.");
            return;
        }

        // STUDENT REQUEST

        if (action === "request") {

            try {

                // Check whether this student already has
                // an active request or borrowed equipment.

                const activeRequestId =
    await campusGear.activeRequestOf(currentAccount);

if (BigInt(activeRequestId) !== 0n) {

    // Retrieve the student's existing request
    const activeRequest =
        await campusGear.borrowRequests(activeRequestId);

    const requestStatus = Number(activeRequest.status);

    // Status 0 = Pending
    if (requestStatus === 0) {

        alert(
            "You already have a pending borrowing request.\n\n" +
            "Please wait for the administrator to approve or reject it."
        );

        return;
    }

    // Status 1 = Approved
    if (requestStatus === 1) {

        const borrowedEquipment =
            await campusGear.equipment(activeRequest.equipmentId);

        alert(
            "You already have borrowed equipment.\n\n" +
            "Equipment: " + borrowedEquipment.name + "\n\n" +
            "Please return this equipment before requesting another one."
        );

        return;
    }

    alert(
        "You already have an active request.\n\n" +
        "Please contact the administrator for assistance."
    );

    return;
}

                // No active borrowing: open the information form.

                openStudentRequestForm(equipmentId);

            } catch (error) {

                console.error("Borrowing check failed:", error);

                alert(
                    error.shortMessage ||
                    error.reason ||
                    "Could not check your borrowing status. Please try again."
                );
            }

            return;
        }

        // ADMIN OR STUDENT RETURNS EQUIPMENT

        if (action === "return") {

            try {

                const borrower = await campusGear.borrowedBy(equipmentId);

                const isMyBorrowing =
                    borrower.toLowerCase() === currentAccount.toLowerCase();

                if (!isAdmin && !isMyBorrowing) {

                    alert(
                        "You can only return equipment borrowed using your own wallet."
                    );

                    return;
                }

                button.disabled = true;
                button.textContent = "Waiting for MetaMask...";

                const transaction =
                    await campusGear.returnEquipment(equipmentId);

                button.textContent = "Processing...";

                await transaction.wait();

                alert("Equipment returned successfully!");

                await loadEquipment();

                if (isAdmin) {
                    await loadPendingRequests();
                }

            } catch (error) {

                alert(
                    error.shortMessage ||
                    error.reason ||
                    error.message ||
                    "Equipment return failed."
                );

                button.disabled = false;

                button.textContent =
                    isAdmin ? "Confirm Return" : "Return Equipment";
            }
        }
    });
}

// 17. CONNECT BUTTON

if (connectButton) {
    connectButton.addEventListener("click", connectWallet);
}


// =====================================================
// APPLICATION INITIALIZED
// =====================================================
