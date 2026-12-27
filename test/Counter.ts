
import { expect } from "chai";
import hre from "hardhat";
import { describe, it } from "mocha";

// Connect to the local blockchain
const { ethers } = await hre.network.create();

describe("CampusGear", function () {

    // Test 1: Check whether the deployer becomes the owner
    it("Should set the deployer as the owner", async function () {

        const [owner] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        expect(await campusGear.owner()).to.equal(owner.address);

    });

    // Test 2: Check whether the owner can add equipment
    it("Should allow the owner to add equipment", async function () {

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        const item = await campusGear.equipment(1);

        expect(item.name).to.equal("Projector");
        expect(item.isAvailable).to.equal(true);

    });
        // Test 3: Prevent non-owners from adding equipment
    it("Should prevent non-owners from adding equipment", async function () {

        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await expect(
            campusGear.connect(student).addEquipment("Projector")
        ).to.be.revertedWith("Only admin can perform this action");

    });
    // Test 4: Student can borrow available equipment
it("Should allow a student to borrow available equipment", async function () {

    const [, student] = await ethers.getSigners();

    const campusGear = await ethers.deployContract("CampusGear");

    // Admin adds a projector
    await campusGear.addEquipment("Projector");

    // Student borrows the projector
    await campusGear.connect(student).borrowEquipment(1);

    // Check who borrowed it
    expect(await campusGear.borrowedBy(1)).to.equal(student.address);

    // Check that it is no longer available
    const item = await campusGear.equipment(1);

    expect(item.isAvailable).to.equal(false);

});
// Test 5: Admin can confirm equipment return
it("Should allow the admin to return borrowed equipment", async function () {

    const [, student] = await ethers.getSigners();

    const campusGear = await ethers.deployContract("CampusGear");

    // Admin adds equipment
    await campusGear.addEquipment("Projector");

    // Student borrows equipment
    await campusGear.connect(student).borrowEquipment(1);

    // Admin confirms the return
    await campusGear.returnEquipment(1);

    // Check that the borrower record is cleared
    expect(await campusGear.borrowedBy(1)).to.equal("0x0000000000000000000000000000000000000000");

    // Check that equipment is available again
    const item = await campusGear.equipment(1);

    expect(item.isAvailable).to.equal(true);

});
// Test 6: Check whether borrowing event is emitted
it("Should emit EquipmentBorrowed when a student borrows equipment", async function () {

    const [, student] = await ethers.getSigners();

    const campusGear = await ethers.deployContract("CampusGear");

    await campusGear.addEquipment("Projector");

    await expect(
        campusGear.connect(student).borrowEquipment(1)
    )
        .to.emit(campusGear, "EquipmentBorrowed")
        .withArgs(1, student.address);

});
// Test 7: Check whether return event is emitted
it("Should emit EquipmentReturned when admin confirms a return", async function () {

    const [, student] = await ethers.getSigners();

    const campusGear = await ethers.deployContract("CampusGear");

    await campusGear.addEquipment("Projector");

    // Student borrows the projector
    await campusGear.connect(student).borrowEquipment(1);

    // Admin confirms the return
    await expect(
        campusGear.returnEquipment(1)
    )
        .to.emit(campusGear, "EquipmentReturned")
        .withArgs(1, student.address);

});
// Test 8: Prevent students from confirming equipment returns
it("Should prevent non-owners from confirming equipment returns", async function () {

    const [, student] = await ethers.getSigners();

    const campusGear = await ethers.deployContract("CampusGear");

    // Admin adds equipment
    await campusGear.addEquipment("Projector");

    // Student borrows equipment
    await campusGear.connect(student).borrowEquipment(1);

    // Student tries to confirm the return
    await expect(
        campusGear.connect(student).returnEquipment(1)
    ).to.be.revertedWith("Only admin can perform this action");

});
// Test 9: Prevent borrowing equipment that is already borrowed
it("Should prevent a second student from borrowing unavailable equipment", async function () {

    const [, student1, student2] = await ethers.getSigners();

    const campusGear = await ethers.deployContract("CampusGear");

    // Admin adds a projector
    await campusGear.addEquipment("Projector");

    // First student borrows the projector
    await campusGear.connect(student1).borrowEquipment(1);

    // Second student tries to borrow the same projector
    await expect(
        campusGear.connect(student2).borrowEquipment(1)
    ).to.be.revertedWith("Equipment is not available");

});
// Test 10: Prevent borrowing equipment that does not exist
it("Should prevent borrowing equipment with an invalid ID", async function () {

    const [, student] = await ethers.getSigners();

    const campusGear = await ethers.deployContract("CampusGear");

    await expect(
        campusGear.connect(student).borrowEquipment(10)
    ).to.be.revertedWith("Equipment does not exist");

});
// Test 11: Prevent returning equipment that is not borrowed
it("Should prevent returning equipment that is not borrowed", async function () {

    const campusGear = await ethers.deployContract("CampusGear");

    await campusGear.addEquipment("Projector");

    await expect(
        campusGear.returnEquipment(1)
    ).to.be.revertedWith("Equipment is not borrowed");

});
});
