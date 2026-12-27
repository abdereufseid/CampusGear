// Import wallet signature verification from ethers
import { verifyMessage } from "ethers";

// Verify that a message was signed by the claimed wallet
export function verifyWalletSignature(walletAddress, message, signature) {
    try {
        const recoveredAddress = verifyMessage(message, signature);

        return recoveredAddress.toLowerCase() === walletAddress.toLowerCase();
    } catch (error) {
        return false;
    }
}