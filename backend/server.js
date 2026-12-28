
// Import required packages
import express from "express";
import cors from "cors";
import db from "./database.js";
import {
    isAddress,
    JsonRpcProvider,
    Contract
} from "ethers";
import { randomBytes } from "node:crypto";

import {
    createChallenge,
    consumeChallenge
} from "./challenges.js";

import {
    verifyWalletSignature
} from "./auth.js";

// =====================================================
// 1. APPLICATION CONFIGURATION
// =====================================================

const app = express();

app.use(cors({
    origin: "https://campusgear3.onrender.com"
}));

app.use(express.json());

// Administrator wallet
const ADMIN_ACCOUNT =
    "0x9B89242A8e63Cba424744507d75Ac90c9C48321B";

// Deployed CampusGear contract
const CONTRACT_ADDRESS =
    "0xB7f8BC63BbcaD18155201308C8f3540b07f84F5e";

    // Sepolia blockchain connection
const RPC_URL = process.env.SEPOLIA_RPC_URL;

if (!RPC_URL) {
    throw new Error("SEPOLIA_RPC_URL environment variable is required");
}

// Read-only blockchain connection
const blockchainProvider = new JsonRpcProvider(RPC_URL);

// Minimum ABI needed to verify a borrowing request
const CONTRACT_ABI = [
    "function borrowRequests(uint256) view returns (uint256 id, uint256 equipmentId, address student, uint8 status)"
];

const campusGearContract = new Contract(
    CONTRACT_ADDRESS,
    CONTRACT_ABI,
    blockchainProvider
);

// Temporary authenticated sessions
const sessions = new Map();

// Session lifetime: 30 minutes
const SESSION_LIFETIME = 30 * 60 * 1000;

// =====================================================
// 2. AUTHENTICATION MIDDLEWARE
// =====================================================

function getAuthenticatedWallet(req) {

    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
        return null;
    }

    const token = authorization.slice(7);

    const session = sessions.get(token);

    if (!session) {
        return null;
    }

    if (Date.now() > session.expiresAt) {
        sessions.delete(token);
        return null;
    }

    return session.walletAddress;
}

// =====================================================
// 3. BACKEND HOME ROUTE
// =====================================================

app.get("/", (req, res) => {

    res.send("CampusGear Backend is running!");

});

// =====================================================
// 4. CREATE WALLET VERIFICATION CHALLENGE
// =====================================================

app.post("/auth/challenge", (req, res) => {

    try {

        const { walletAddress } = req.body;

        if (!walletAddress || !isAddress(walletAddress)) {

            return res.status(400).json({
                message: "Invalid wallet address"
            });

        }

        const message = createChallenge(walletAddress);

        res.json({
            message: "Challenge created successfully",
            challenge: message
        });

    } catch (error) {

        console.error("Challenge error:", error);

        res.status(500).json({
            message: "Could not create wallet challenge"
        });

    }

});

// =====================================================
// 5. VERIFY WALLET AND CREATE SESSION
// =====================================================

app.post("/auth/verify", (req, res) => {

    try {

        const { walletAddress, signature } = req.body;

        if (!walletAddress || !isAddress(walletAddress) || !signature) {

            return res.status(400).json({
                message: "Wallet address and signature are required"
            });

        }

        const challenge = consumeChallenge(walletAddress);

        if (!challenge) {

            return res.status(400).json({
                message: "Challenge missing, expired, or already used"
            });

        }

        const verified = verifyWalletSignature(
            walletAddress,
            challenge,
            signature
        );

        if (!verified) {

            return res.status(401).json({
                message: "Wallet verification failed"
            });

        }

        const token = randomBytes(32).toString("hex");

        const normalizedWallet = walletAddress.toLowerCase();

        sessions.set(token, {
            walletAddress: normalizedWallet,
            expiresAt: Date.now() + SESSION_LIFETIME
        });

        res.json({
            message: "Wallet verified successfully!",
            walletAddress: normalizedWallet,
            token: token
        });

    } catch (error) {

        console.error("Wallet verification error:", error);

        res.status(500).json({
            message: "Wallet verification failed"
        });

    }

});

// =====================================================
// 6. VERIFY REQUEST ON BLOCKCHAIN
// =====================================================

async function verifyBlockchainRequest(
    requestId,
    walletAddress
) {

    // Read request directly from the smart contract
    const request = await campusGearContract.borrowRequests(
        requestId
    );

    const onChainRequestId = Number(request.id);
    const onChainEquipmentId = Number(request.equipmentId);

    const onChainStudent = request.student.toLowerCase();

    const onChainStatus = Number(request.status);

    // Request must exist
    if (onChainRequestId !== requestId) {

        return {
            valid: false,
            message: "Borrowing request does not exist on the blockchain."
        };

    }

    // Request must belong to authenticated wallet
    if (onChainStudent !== walletAddress.toLowerCase()) {

        return {
            valid: false,
            message: "This borrowing request does not belong to your wallet."
        };

    }

    // Only Pending requests can be saved
    if (onChainStatus !== 0) {

        return {
            valid: false,
            message: "This borrowing request is not pending."
        };

    }

    return {
        valid: true,
        equipmentId: onChainEquipmentId
    };

}

// =====================================================
// 7. SAVE STUDENT BORROWING INFORMATION
// =====================================================

app.post("/student-requests", async (req, res) => {

    try {

        const walletAddress = getAuthenticatedWallet(req);

        if (!walletAddress) {

            return res.status(401).json({
                message: "Please verify your wallet first."
            });

        }

        if (walletAddress === ADMIN_ACCOUNT.toLowerCase()) {

            return res.status(403).json({
                message: "Administrator wallets cannot submit student requests."
            });

        }

        const {
            requestId,
            equipmentId,
            fullName,
            studentId,
            department
        } = req.body;

        if (
            !Number.isSafeInteger(requestId) ||
            requestId <= 0 ||
            !Number.isSafeInteger(equipmentId) ||
            equipmentId <= 0 ||
            typeof fullName !== "string" ||
            typeof studentId !== "string" ||
            typeof department !== "string"
        ) {

            return res.status(400).json({
                message: "Invalid student request information."
            });

        }

        const cleanName = fullName.trim();
        const cleanStudentId = studentId.trim();
        const cleanDepartment = department.trim();

        if (
            !cleanName ||
            !cleanStudentId ||
            !cleanDepartment ||
            cleanName.length > 100 ||
            cleanStudentId.length > 50 ||
            cleanDepartment.length > 100
        ) {

            return res.status(400).json({
                message: "Please provide valid student information."
            });

        }

        // Independently verify the request on the blockchain
        const verification = await verifyBlockchainRequest(
            requestId,
            walletAddress
        );

        if (!verification.valid) {

            return res.status(403).json({
                message: verification.message
            });

        }

        // The submitted equipment must match the blockchain
        if (verification.equipmentId !== equipmentId) {

            return res.status(400).json({
                message: "Equipment ID does not match the blockchain request."
            });

        }

        // Save verified student information
        const result = db.prepare(`
            INSERT INTO student_requests (
                request_id,
                wallet_address,
                full_name,
                student_id,
                department
            )
            VALUES (?, ?, ?, ?, ?)
        `).run(
            requestId,
            walletAddress,
            cleanName,
            cleanStudentId,
            cleanDepartment
        );

        res.status(201).json({
            message: "Student information saved successfully.",
            id: Number(result.lastInsertRowid),
            requestId: requestId
        });

    } catch (error) {

        console.error("Student request error:", error);

        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {

            return res.status(409).json({
                message: "Information for this request already exists."
            });

        }

        res.status(500).json({
            message: "Could not save student information."
        });

    }

});

// =====================================================
// 8. GET STUDENT REQUESTS FOR ADMINISTRATOR
// =====================================================

app.get("/admin/student-requests", (req, res) => {

    try {

        const walletAddress = getAuthenticatedWallet(req);

        if (!walletAddress) {

            return res.status(401).json({
                message: "Please verify your wallet first."
            });

        }

        if (walletAddress !== ADMIN_ACCOUNT.toLowerCase()) {

            return res.status(403).json({
                message: "Administrator access required."
            });

        }

        const requests = db.prepare(`
            SELECT
                request_id,
                wallet_address,
                full_name,
                student_id,
                department,
                created_at
            FROM student_requests
            ORDER BY created_at DESC
        `).all();

        res.json({
            requests: requests
        });

    } catch (error) {

        console.error("Admin request error:", error);

        res.status(500).json({
            message: "Could not retrieve student requests."
        });

    }

});

// =====================================================
// 9. TEST DATABASE CONNECTION
// =====================================================

app.get("/test-database", (req, res) => {

    try {

        const result = db.prepare(`
            SELECT COUNT(*) AS total
            FROM student_requests
        `).get();

        res.json({
            message: "Database connected successfully!",
            totalRequests: result.total
        });

    } catch (error) {

        res.status(500).json({
            message: "Database test failed",
            error: error.message
        });

    }

});

// =====================================================
// 10. START BACKEND SERVER
// =====================================================

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {

    console.log(
        `CampusGear backend running at http://localhost:${PORT}`
    );

});
