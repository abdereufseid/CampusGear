
import { ethers } from "hardhat";

async function main() {

    console.log("Deploying CampusGear...");

    const [deployer] = await ethers.getSigners();

    console.log("Deploying account:", deployer.address);

    const CampusGear = await ethers.getContractFactory("CampusGear");

    const campusGear = await CampusGear.deploy();

    await campusGear.waitForDeployment();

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
