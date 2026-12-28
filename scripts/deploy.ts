
import { network } from "hardhat";

async function main() {

    // Connect to the selected Hardhat network
    const { ethers } = await network.connect();

    console.log("Deploying CampusGear...");

    // Get the administrator account
    const [deployer] = await ethers.getSigners();

    console.log("Deploying account:", deployer.address);
    const expectedAdmin =
    "0x9B89242A8e63Cba424744507d75Ac90c9C48321B";

if (deployer.address.toLowerCase() !== expectedAdmin.toLowerCase()) {
    throw new Error(
        "Wrong deployment wallet. Use the CampusGear administrator account."
    );
}

    // Load the CampusGear contract
    const CampusGear = await ethers.getContractFactory("CampusGear");

    // Deploy the contract
    const campusGear = await CampusGear.deploy();

    await campusGear.waitForDeployment();

    // Get the deployed contract address
    const contractAddress = await campusGear.getAddress();

    console.log("CampusGear deployed to:", contractAddress);

    console.log(
        "Administrator:",
        await campusGear.owner()
    );
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
