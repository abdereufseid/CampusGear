import { network } from "hardhat";

async function main() {
    const { ethers } = await network.connect();

    const [deployer] = await ethers.getSigners();

    console.log("Sepolia deployment account:", deployer.address);
    const balance = await ethers.provider.getBalance(deployer.address);

console.log("Sepolia balance:", ethers.formatEther(balance), "ETH");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});