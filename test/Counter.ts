
import { expect } from "chai";
import hre from "hardhat";
import { describe, it } from "mocha";

const { ethers } = await hre.network.create();

describe("CampusGear", function () {

    // 1. Administrator ownership
    it("Should set the deployer as the owner", async function () {
        const [owner] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        expect(await campusGear.owner()).to.equal(owner.address);
    });

    // 2. Add equipment
    it("Should allow the owner to add equipment", async function () {
        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        const item = await campusGear.equipment(1);

        expect(item.name).to.equal("Projector");
        expect(item.isAvailable).to.equal(true);
    });

    // 3. Non-admin cannot add equipment
    it("Should prevent non-owners from adding equipment", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await expect(
            campusGear.connect(student).addEquipment("Projector")
        ).to.be.revertedWith("Only admin can perform this action");
    });

    // 4. Student submits a request
    it("Should allow a student to submit a borrowing request", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        await campusGear.connect(student).requestBorrow(1);

        const request = await campusGear.borrowRequests(1);

        expect(request.student).to.equal(student.address);
        expect(request.equipmentId).to.equal(1);
        expect(request.status).to.equal(0); // Pending
    });

    // 5. Equipment remains available while request is pending
    it("Should keep equipment available while request is pending", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        await campusGear.connect(student).requestBorrow(1);

        const item = await campusGear.equipment(1);

        expect(item.isAvailable).to.equal(true);
    });

    // 6. Admin approves request
    it("Should allow the admin to approve a pending request", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        await campusGear.connect(student).requestBorrow(1);

        await campusGear.approveRequest(1);

        const request = await campusGear.borrowRequests(1);
        const item = await campusGear.equipment(1);

        expect(request.status).to.equal(1); // Approved
        expect(await campusGear.borrowedBy(1)).to.equal(student.address);
        expect(item.isAvailable).to.equal(false);
    });

    // 7. Admin rejects request
    it("Should allow the admin to reject a pending request", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        await campusGear.connect(student).requestBorrow(1);

        await campusGear.rejectRequest(1);

        const request = await campusGear.borrowRequests(1);

        expect(request.status).to.equal(2); // Rejected
        expect(await campusGear.activeRequestOf(student.address)).to.equal(0);
    });

    // 8. Student cannot submit another request while pending
    it("Should prevent a student from submitting another request while pending", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");
        await campusGear.addEquipment("Textbook");

        await campusGear.connect(student).requestBorrow(1);

        await expect(
            campusGear.connect(student).requestBorrow(2)
        ).to.be.revertedWith(
            "You already have an active request or borrowing"
        );
    });

    // 9. Student cannot request another item after approval
    it("Should prevent a student from requesting another item while borrowing", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");
        await campusGear.addEquipment("Textbook");

        await campusGear.connect(student).requestBorrow(1);
        await campusGear.approveRequest(1);

        await expect(
            campusGear.connect(student).requestBorrow(2)
        ).to.be.revertedWith(
            "You already have an active request or borrowing"
        );
    });

    // 10. Student can request again after rejection
    it("Should allow a student to request again after rejection", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");
        await campusGear.addEquipment("Textbook");

        await campusGear.connect(student).requestBorrow(1);
        await campusGear.rejectRequest(1);

        await campusGear.connect(student).requestBorrow(2);

        const request = await campusGear.borrowRequests(2);

        expect(request.student).to.equal(student.address);
        expect(request.status).to.equal(0);
    });

    // 11. Student cannot borrow before approval
    it("Should not mark equipment borrowed before admin approval", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");
        await campusGear.connect(student).requestBorrow(1);

        expect(await campusGear.borrowedBy(1)).to.equal(
            ethers.ZeroAddress
        );

        expect((await campusGear.equipment(1)).isAvailable).to.equal(true);
    });

    // 12. Non-admin cannot approve requests
    it("Should prevent students from approving requests", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");
        await campusGear.connect(student).requestBorrow(1);

        await expect(
            campusGear.connect(student).approveRequest(1)
        ).to.be.revertedWith("Only admin can perform this action");
    });

    // 13. Non-admin cannot reject requests
    it("Should prevent students from rejecting requests", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");
        await campusGear.connect(student).requestBorrow(1);

        await expect(
            campusGear.connect(student).rejectRequest(1)
        ).to.be.revertedWith("Only admin can perform this action");
    });

    // 14. Two students cannot both get the same equipment
    it("Should prevent approval when equipment is already borrowed", async function () {
        const [, student1, student2] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        await campusGear.connect(student1).requestBorrow(1);

        await campusGear.approveRequest(1);

        // The second student cannot request already borrowed equipment
        await expect(
            campusGear.connect(student2).requestBorrow(1)
        ).to.be.revertedWith("Equipment is not available");
    });

    // 15. Admin cannot approve a rejected request
    it("Should prevent approval of a rejected request", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        await campusGear.connect(student).requestBorrow(1);
        await campusGear.rejectRequest(1);

        await expect(
            campusGear.approveRequest(1)
        ).to.be.revertedWith("Request is not pending");
    });

    // 16. Admin confirms return
    it("Should allow the admin to confirm an equipment return", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        await campusGear.connect(student).requestBorrow(1);
        await campusGear.approveRequest(1);

        await campusGear.returnEquipment(1);

        const request = await campusGear.borrowRequests(1);

        expect(request.status).to.equal(3); // Returned
        expect(await campusGear.borrowedBy(1)).to.equal(ethers.ZeroAddress);
        expect((await campusGear.equipment(1)).isAvailable).to.equal(true);
        expect(await campusGear.activeRequestOf(student.address)).to.equal(0);
    });

    // 17. Student can request again after return
    it("Should allow a student to request again after returning equipment", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");
        await campusGear.addEquipment("Textbook");

        await campusGear.connect(student).requestBorrow(1);
        await campusGear.approveRequest(1);

        await campusGear.returnEquipment(1);

        await campusGear.connect(student).requestBorrow(2);

        expect((await campusGear.borrowRequests(2)).status).to.equal(0);
    });

    // 18. Student cannot confirm return
    
it("Should allow a student to return their own borrowed equipment", async function () {
    const [, student] = await ethers.getSigners();

    const campusGear = await ethers.deployContract("CampusGear");

    await campusGear.addEquipment("Projector");

    await campusGear.connect(student).requestBorrow(1);
    await campusGear.approveRequest(1);

    await expect(
        campusGear.connect(student).returnEquipment(1)
    ).to.emit(campusGear, "EquipmentReturned")
     .withArgs(1, student.address);

    const equipment = await campusGear.equipment(1);

    expect(equipment.isAvailable).to.equal(true);

    expect(await campusGear.borrowedBy(1)).to.equal(ethers.ZeroAddress);
});


    // 19. Cannot return equipment that is not borrowed
    it("Should prevent returning equipment that is not borrowed", async function () {
        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        await expect(
            campusGear.returnEquipment(1)
        ).to.be.revertedWith("Equipment is not borrowed");
    });

    // 20. Cannot request nonexistent equipment
    it("Should prevent requests for nonexistent equipment", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await expect(
            campusGear.connect(student).requestBorrow(10)
        ).to.be.revertedWith("Equipment does not exist");
    });

    // 21. Cannot approve nonexistent request
    it("Should prevent approval of nonexistent requests", async function () {
        const campusGear = await ethers.deployContract("CampusGear");

        await expect(
            campusGear.approveRequest(10)
        ).to.be.revertedWith("Request does not exist");
    });

    // 22. Cannot approve the same request twice
    it("Should prevent approving the same request twice", async function () {
        const [, student] = await ethers.getSigners();

        const campusGear = await ethers.deployContract("CampusGear");

        await campusGear.addEquipment("Projector");

        await campusGear.connect(student).requestBorrow(1);
        await campusGear.approveRequest(1);

        await expect(
            campusGear.approveRequest(1)
        ).to.be.revertedWith("Request is not pending");
    });

    // 23. Cannot transfer ownership to zero address
    it("Should prevent transferring ownership to zero address", async function () {
        const campusGear = await ethers.deployContract("CampusGear");

        await expect(
            campusGear.transferOwnership(ethers.ZeroAddress)
        ).to.be.revertedWith("Invalid administrator address");
    });

});
