
import { network } from "hardhat";

async function main() {

    // Connect to the selected Hardhat network
    const { ethers } = await network.connect();

    console.log("Deploying CampusGear...");

    // Get the administrator account
    const [deployer] = await ethers.getSigners();

    console.log("Deploying account:", deployer.address);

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
