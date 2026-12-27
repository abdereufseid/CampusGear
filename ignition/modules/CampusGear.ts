import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("CampusGearModule", (m) => {
    const campusGear = m.contract("CampusGear");

    return { campusGear };
});