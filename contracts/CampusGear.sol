// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract CampusGear {

    // =========================================
    // REGISTERED WALLET ADDRESSES
    // =========================================

    // Import Account 1 - Administrator
    address public constant ADMIN_ACCOUNT =
        0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;

    // Import Account 2 - Student
    address public constant STUDENT_ACCOUNT =
        0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC;


    // Equipment information
    struct Equipment {
        uint256 id;
        string name;
        bool isAvailable;
    }

    // Stores all registered equipment
    mapping(uint256 => Equipment) public equipment;

    // Stores the wallet address of the student who borrowed each item
    mapping(uint256 => address) public borrowedBy;

    // Generates the next equipment ID
    uint256 public nextEquipmentId = 1;

    // Administrator's wallet address
    address public owner;


    // Events
    event EquipmentBorrowed(
        uint256 equipmentId,
        address student
    );

    event EquipmentReturned(
        uint256 equipmentId,
        address student
    );

    event OwnershipTransferred(
        address previousOwner,
        address newOwner
    );


    // Set Import Account 1 as administrator
    constructor() {
        require(
            msg.sender == ADMIN_ACCOUNT,
            "Deploy using Import Account 1"
        );

        owner = ADMIN_ACCOUNT;
    }


    // Restricts functions to the administrator
    modifier onlyOwner() {
        require(
            msg.sender == owner,
            "Only admin can perform this action"
        );
        _;
    }


    // Allows administrator to transfer ownership
    function transferOwnership(address _newOwner) public onlyOwner {

        require(
            _newOwner != address(0),
            "Invalid administrator address"
        );

        address previousOwner = owner;

        owner = _newOwner;

        emit OwnershipTransferred(previousOwner, _newOwner);
    }


    // Allows administrator to add equipment
    function addEquipment(string memory _name) public onlyOwner {

        equipment[nextEquipmentId] = Equipment({
            id: nextEquipmentId,
            name: _name,
            isAvailable: true
        });

        nextEquipmentId++;
    }


    // Allows only the registered student to borrow equipment
    function borrowEquipment(uint256 _equipmentId) public {

        require(
            msg.sender == STUDENT_ACCOUNT,
            "Not registered as student"
        );

        require(
            _equipmentId > 0 && _equipmentId < nextEquipmentId,
            "Equipment does not exist"
        );

        require(
            equipment[_equipmentId].isAvailable,
            "Equipment is not available"
        );

        borrowedBy[_equipmentId] = msg.sender;

        equipment[_equipmentId].isAvailable = false;

        emit EquipmentBorrowed(_equipmentId, msg.sender);
    }


    // Allows the student who borrowed equipment or administrator to return it
    function returnEquipment(uint256 _equipmentId) public {

        require(
            _equipmentId > 0 && _equipmentId < nextEquipmentId,
            "Equipment does not exist"
        );

        require(
            !equipment[_equipmentId].isAvailable,
            "Equipment is not borrowed"
        );

        address borrower = borrowedBy[_equipmentId];

        require(
            msg.sender == owner || msg.sender == borrower,
            "Only borrower or admin can return equipment"
        );

        emit EquipmentReturned(
            _equipmentId,
            borrower
        );

        borrowedBy[_equipmentId] = address(0);

        equipment[_equipmentId].isAvailable = true;
    }
}