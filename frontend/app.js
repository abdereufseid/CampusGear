
// =====================================================
// CAMPUSGEAR - BLOCKCHAIN EQUIPMENT MANAGEMENT SYSTEM
// =====================================================

// 1. SMART CONTRACT CONFIGURATION

const contractAddress = "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9";

const HARDHAT_CHAIN_ID = 31337n;

// IMPORT ACCOUNT 2 - STUDENT
const STUDENT_ACCOUNT = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";

// IMPORT ACCOUNT 1 - ADMINISTRATOR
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


// 3. CHECK REQUIRED HTML ELEMENTS

if (
    !connectButton ||
    !equipmentList ||
    !equipmentSection ||
    !totalEquipmentElement ||
    !availableEquipmentElement ||
    !borrowedEquipmentElement
) {
    console.error("CampusGear HTML elements are missing. Check index.html IDs.");
}


// 4. GET THE SELECTED METAMASK ACCOUNT

async function getSelectedMetaMaskAccount() {

    const accounts = await window.ethereum.request({
        method: "eth_accounts"
    });

    if (!accounts || accounts.length === 0) {
        throw new Error("No MetaMask account is connected.");
    }

    return ethers.getAddress(accounts[0]);
}


// 5. CREATE ADMIN PANEL

function createAdminPanel() {

    if (document.getElementById("adminPanel")) return;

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
    `;

    const heading = equipmentSection.querySelector(".section-heading");

    if (heading) {
        equipmentSection.insertBefore(adminPanel, heading);
    } else {
        equipmentSection.prepend(adminPanel);
    }

    document
        .getElementById("addEquipmentForm")
        .addEventListener("submit", addEquipment);
}


// 6. CONNECT METAMASK

async function connectWallet() {

    if (isConnecting) return;

    if (!window.ethereum) {
        alert("MetaMask is not installed or detected.");
        return;
    }

    if (!window.ethers) {
        alert("Ethers.js is not loaded.");
        return;
    }

    try {

        isConnecting = true;

        connectButton.disabled = true;
        connectButton.textContent = "Connecting...";

        const accounts = await window.ethereum.request({
            method: "eth_requestAccounts"
        });

        if (!accounts || accounts.length === 0) {
            throw new Error("Please select an account in MetaMask.");
        }

        // GET SELECTED ACCOUNT

        currentAccount = await getSelectedMetaMaskAccount();

        console.log("Selected wallet:", currentAccount);

        // CHECK REGISTERED ACCOUNTS

        const isStudent =
            currentAccount.toLowerCase() === STUDENT_ACCOUNT.toLowerCase();

        const isAdministrator =
            currentAccount.toLowerCase() === ADMIN_ACCOUNT.toLowerCase();

        if (!isStudent && !isAdministrator) {
            throw new Error(
                "This wallet is not registered as a CampusGear student or administrator."
            );
        }

        // CREATE PROVIDER

        provider = new ethers.BrowserProvider(window.ethereum);

        // CHECK NETWORK

        let network = await provider.getNetwork();

        if (network.chainId !== HARDHAT_CHAIN_ID) {

            try {

                await window.ethereum.request({
                    method: "wallet_switchEthereumChain",
                    params: [{ chainId: "0x7a69" }]
                });

            } catch (error) {

                throw new Error(
                    "Please switch MetaMask to Hardhat Local (Chain ID 31337)."
                );
            }

            provider = new ethers.BrowserProvider(window.ethereum);

            network = await provider.getNetwork();
        }

        if (network.chainId !== HARDHAT_CHAIN_ID) {
            throw new Error("Wrong network. Please use Hardhat Local.");
        }

        // GET ACCOUNT AGAIN AFTER NETWORK SWITCH

        currentAccount = await getSelectedMetaMaskAccount();

        const selectedIsStudent =
            currentAccount.toLowerCase() === STUDENT_ACCOUNT.toLowerCase();

        const selectedIsAdmin =
            currentAccount.toLowerCase() === ADMIN_ACCOUNT.toLowerCase();

        if (!selectedIsStudent && !selectedIsAdmin) {
            throw new Error("Unrecognized CampusGear wallet account.");
        }

        // GET SIGNER

        signer = await provider.getSigner(currentAccount);

        const signerAddress = await signer.getAddress();

        if (signerAddress.toLowerCase() !== currentAccount.toLowerCase()) {
            throw new Error("MetaMask signer does not match selected account.");
        }

        // LOAD CONTRACT ABI

        const response = await fetch("./CampusGear.json");

        if (!response.ok) {
            throw new Error("CampusGear.json could not be loaded.");
        }

        const contractData = await response.json();

        if (!contractData.abi) {
            throw new Error("Contract ABI is missing.");
        }

        // CHECK CONTRACT DEPLOYMENT

        const code = await provider.getCode(contractAddress);

        if (code === "0x") {
            throw new Error("No contract found at the supplied address.");
        }

        // CONNECT TO CONTRACT

        campusGear = new ethers.Contract(
            contractAddress,
            contractData.abi,
            signer
        );

        // VERIFY CONTRACT OWNER

        const ownerAddress = await campusGear.owner();

        console.log("Connected account:", currentAccount);
        console.log("Contract owner:", ownerAddress);
        console.log("Expected administrator:", ADMIN_ACCOUNT);

        if (ownerAddress.toLowerCase() !== ADMIN_ACCOUNT.toLowerCase()) {
            throw new Error(
                "The deployed contract owner does not match the registered administrator."
            );
        }

        // DETERMINE ROLE

        isAdmin = selectedIsAdmin;

        // UPDATE CONNECT BUTTON

        connectButton.textContent =
            currentAccount.slice(0, 6) +
            "..." +
            currentAccount.slice(-4);

        // DISPLAY CORRECT PANEL

        if (isAdmin) {

            createAdminPanel();

            console.log("Administrator connected.");

        } else {

            const adminPanel = document.getElementById("adminPanel");

            if (adminPanel) {
                adminPanel.remove();
            }

            console.log("Student connected.");
        }

        console.log("Current account:", currentAccount);
        console.log("Is administrator:", isAdmin);

        await loadEquipment();

        alert(
            isAdmin
                ? "Administrator connected successfully!"
                : "Student connected successfully!"
        );

    } catch (error) {

        console.error("Connection error:", error);

        campusGear = null;
        signer = null;
        provider = null;
        currentAccount = null;
        isAdmin = false;

        const adminPanel = document.getElementById("adminPanel");

        if (adminPanel) {
            adminPanel.remove();
        }

        connectButton.textContent = "Connect Wallet";

        alert(error.shortMessage || error.message || "Connection failed.");

    } finally {

        isConnecting = false;
        connectButton.disabled = false;
    }
}


// 7. CHECK WHETHER STUDENT HAS BORROWED EQUIPMENT

async function studentHasBorrowedEquipment() {

    if (!campusGear || !currentAccount || isAdmin) {
        return false;
    }

    const nextId = await campusGear.nextEquipmentId();

    const total = Number(nextId) - 1;

    for (let id = 1; id <= total; id++) {

        const borrower = await campusGear.borrowedBy(id);

        if (
            borrower.toLowerCase() === currentAccount.toLowerCase()
        ) {
            return true;
        }
    }

    return false;
}


// 8. LOAD EQUIPMENT

async function loadEquipment() {

    if (!campusGear) return;

    try {

        equipmentList.innerHTML = "<p>Loading equipment...</p>";

        const nextId = await campusGear.nextEquipmentId();

        const total = Number(nextId) - 1;

        let available = 0;
        let borrowed = 0;

        let equipmentHTML = "";

        const studentHasEquipment = isAdmin
            ? false
            : await studentHasBorrowedEquipment();

        for (let id = 1; id <= total; id++) {

            const item = await campusGear.equipment(id);

            const equipmentName = item.name;
            const isAvailable = item.isAvailable;

            const borrower = await campusGear.borrowedBy(id);

            const isCurrentStudentBorrower =
                !isAdmin &&
                borrower.toLowerCase() === currentAccount.toLowerCase();

            if (isAvailable) {
                available++;
            } else {
                borrowed++;
            }

            // ADMIN ONLY: BORROWER INFORMATION

            let borrowerInformation = "";

            if (isAdmin && !isAvailable) {

                borrowerInformation = `
                    <p class="borrower">
                        Borrowed by:
                        ${escapeHTML(borrower.slice(0, 6))}...
                        ${escapeHTML(borrower.slice(-4))}
                    </p>
                `;
            }

            // STUDENT BORROW BUTTON

            let borrowButton = "";

            if (isAvailable && !isAdmin) {

                borrowButton = studentHasEquipment
                    ? `
                        <p class="empty-message">
                            Return your current equipment first.
                        </p>
                    `
                    : `
                        <button
                            class="borrow-btn"
                            data-action="borrow"
                            data-id="${id}">
                            Borrow Equipment
                        </button>
                    `;
            }

            // RETURN BUTTON

            let returnButton = "";

            if (!isAvailable) {

                if (isAdmin) {

                    // ADMIN CAN RETURN ANY BORROWED EQUIPMENT

                    returnButton = `
                        <button
                            class="return-btn"
                            data-action="return"
                            data-id="${id}">
                            Confirm Return
                        </button>
                    `;

                } else if (isCurrentStudentBorrower) {

                    // STUDENT CAN RETURN ONLY THEIR OWN EQUIPMENT

                    returnButton = `
                        <button
                            class="return-btn"
                            data-action="return"
                            data-id="${id}">
                            Return My Equipment
                        </button>
                    `;
                }
            }

            // EQUIPMENT CARD

            equipmentHTML += `
                <div class="equipment-card">

                    <div class="equipment-icon">
                        ${isAvailable ? "📦" : "🔒"}
                    </div>

                    <h3>${escapeHTML(equipmentName)}</h3>

                    <p>Equipment ID: #${id}</p>

                    <span class="status ${isAvailable ? "available" : "borrowed"}">
                        ${isAvailable ? "Available" : "Borrowed"}
                    </span>

                    ${borrowerInformation}

                    <div class="equipment-actions">
                        ${borrowButton}
                        ${returnButton}
                    </div>

                </div>
            `;
        }

        // UPDATE STATISTICS

        totalEquipmentElement.textContent = total;
        availableEquipmentElement.textContent = available;
        borrowedEquipmentElement.textContent = borrowed;

        equipmentList.innerHTML = equipmentHTML || `
            <p class="empty-message">
                No equipment has been added yet.
            </p>
        `;

    } catch (error) {

        console.error("Equipment loading error:", error);

        equipmentList.innerHTML = `
            <p class="empty-message">
                Unable to load equipment.
            </p>
        `;

        alert(error.shortMessage || error.message);
    }
}


// 9. ADD EQUIPMENT - ADMIN ONLY

async function addEquipment(event) {

    event.preventDefault();

    if (!campusGear || !isAdmin) {
        alert("Only administrator can add equipment.");
        return;
    }

    const nameInput = document.getElementById("equipmentName");

    const addButton = document.getElementById("addEquipmentButton");

    const equipmentName = nameInput.value.trim();

    if (!equipmentName) {
        alert("Enter equipment name.");
        return;
    }

    try {

        addButton.disabled = true;
        addButton.textContent = "Waiting for MetaMask...";

        const transaction = await campusGear.addEquipment(equipmentName);

        addButton.textContent = "Processing...";

        await transaction.wait();

        alert("Equipment successfully added!");

        nameInput.value = "";

        await loadEquipment();

    } catch (error) {

        console.error("Add equipment error:", error);

        alert(error.shortMessage || error.reason || error.message);

    } finally {

        addButton.disabled = false;
        addButton.textContent = "Add Equipment";
    }
}


// 10. BORROW EQUIPMENT - STUDENT ONLY

async function borrowEquipment(id) {

    if (!campusGear || !currentAccount) {
        alert("Connect your wallet first.");
        return;
    }

    if (isAdmin) {
        alert("Administrator cannot borrow equipment.");
        return;
    }

    try {

        const selectedAccount = await getSelectedMetaMaskAccount();

        if (selectedAccount.toLowerCase() !== currentAccount.toLowerCase()) {
            alert("Your MetaMask account changed. Please reconnect.");
            return;
        }

        const confirmation = confirm(
            "Are you sure you want to borrow this equipment?"
        );

        if (!confirmation) return;

        const hasBorrowed = await studentHasBorrowedEquipment();

        if (hasBorrowed) {
            alert("Please return your current equipment first.");
            return;
        }

        const transaction = await campusGear.borrowEquipment(id);

        alert("Transaction submitted. Waiting for confirmation...");

        await transaction.wait();

        alert("Equipment borrowed successfully!");

        await loadEquipment();

    } catch (error) {

        console.error("Borrow error:", error);

        alert(error.shortMessage || error.reason || error.message);
    }
}


// 11. RETURN EQUIPMENT - ADMIN AND STUDENT

async function returnEquipment(id) {

    if (!campusGear || !currentAccount) {
        alert("Connect your wallet first.");
        return;
    }

    try {

        // VERIFY CURRENT METAMASK ACCOUNT

        const selectedAccount = await getSelectedMetaMaskAccount();

        if (selectedAccount.toLowerCase() !== currentAccount.toLowerCase()) {
            alert("Your MetaMask account changed. Please reconnect.");
            return;
        }

        // CHECK WHO BORROWED THIS EQUIPMENT

        const borrower = await campusGear.borrowedBy(id);

        if (
            borrower === ethers.ZeroAddress ||
            borrower.toLowerCase() === ethers.ZeroAddress.toLowerCase()
        ) {
            alert("This equipment is not currently borrowed.");
            await loadEquipment();
            return;
        }

        // STUDENT CAN RETURN ONLY THEIR OWN EQUIPMENT

        if (
            !isAdmin &&
            borrower.toLowerCase() !== currentAccount.toLowerCase()
        ) {
            alert("You can only return equipment borrowed by your own account.");
            return;
        }

        // CONFIRM RETURN

        const confirmation = confirm(
            isAdmin
                ? "Confirm that this equipment has been returned?"
                : "Are you sure you want to return your borrowed equipment?"
        );

        if (!confirmation) return;

        // CALL SMART CONTRACT

        const transaction = await campusGear.returnEquipment(id);

        alert("Return submitted. Waiting for confirmation...");

        await transaction.wait();

        alert("Equipment successfully returned!");

        // REFRESH EQUIPMENT AND STATISTICS

        await loadEquipment();

    } catch (error) {

        console.error("Return error:", error);

        alert(error.shortMessage || error.reason || error.message);
    }
}


// 12. EQUIPMENT BUTTON EVENTS

if (equipmentList) {

    equipmentList.addEventListener("click", async function(event) {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const id = Number(button.dataset.id);

        const action = button.dataset.action;

        button.disabled = true;

        try {

            if (action === "borrow") {
                await borrowEquipment(id);
            }

            if (action === "return") {
                await returnEquipment(id);
            }

        } finally {

            button.disabled = false;
        }
    });
}


// 13. ESCAPE HTML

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


// 14. METAMASK ACCOUNT CHANGES

if (window.ethereum) {

    window.ethereum.on("accountsChanged", function(accounts) {

        console.log("MetaMask account changed:", accounts[0]);

        // CLEAR OLD SESSION

        campusGear = null;
        signer = null;
        provider = null;
        currentAccount = null;
        isAdmin = false;

        const adminPanel = document.getElementById("adminPanel");

        if (adminPanel) {
            adminPanel.remove();
        }

        connectButton.textContent = "Connect Wallet";

        // REQUIRE RECONNECTION USING THE NEWLY SELECTED ACCOUNT

    });

    window.ethereum.on("chainChanged", function() {

        window.location.reload();
    });
}


// 15. CONNECT BUTTON

if (connectButton) {

    connectButton.addEventListener("click", connectWallet);
}


// =====================================================
// APPLICATION INITIALIZED
// =====================================================

console.log("CampusGear initialized successfully.");
console.log("Student account:", STUDENT_ACCOUNT);
console.log("Administrator account:", ADMIN_ACCOUNT);
console.log("Waiting for MetaMask...");
