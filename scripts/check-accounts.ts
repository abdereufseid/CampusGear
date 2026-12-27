import { network } from "hardhat";

async function main() {
    const { ethers } = await network.connect();

    const contractAddress =
        "0xdCBD953248461Ed97155D0Fdf8a3349EB05955FD";

    const CampusGear = await ethers.getContractAt(
        "CampusGear",
        contractAddress
    );

    console.log("Contract address:", contractAddress);
    console.log("Current owner:", await CampusGear.owner());
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});