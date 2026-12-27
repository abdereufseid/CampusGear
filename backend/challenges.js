// Import tools for creating secure random challenges
import { randomBytes } from "node:crypto";

// Store temporary challenges in memory
const challenges = new Map();

// Challenge lifetime: 5 minutes
const CHALLENGE_LIFETIME = 5 * 60 * 1000;

// Create a challenge for a wallet
export function createChallenge(walletAddress) {
    const wallet = walletAddress.toLowerCase();

    // Generate a unique random value
    const nonce = randomBytes(32).toString("hex");

    // Create a message the student must sign
    const message = `CampusGear wallet verification\nWallet: ${wallet}\nNonce: ${nonce}`;

    // Save the challenge and its expiry time
    challenges.set(wallet, {
        message,
        expiresAt: Date.now() + CHALLENGE_LIFETIME
    });

    return message;
}

// Retrieve and consume a challenge
export function consumeChallenge(walletAddress) {
    const wallet = walletAddress.toLowerCase();

    const challenge = challenges.get(wallet);

    // Reject missing challenges
    if (!challenge) {
        return null;
    }

    // Delete it so it cannot be reused
    challenges.delete(wallet);

    // Reject expired challenges
    if (Date.now() > challenge.expiresAt) {
        return null;
    }

    return challenge.message;
}