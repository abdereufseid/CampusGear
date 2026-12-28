
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract CampusGear {

    // =========================================
    // ADMINISTRATOR
    // =========================================

    address public constant ADMIN_ACCOUNT =
        0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;

    address public owner;

    modifier onlyOwner() {
        require(
            msg.sender == owner,
            "Only admin can perform this action"
        );
        _;
    }

    // =========================================
    // EQUIPMENT
    // =========================================

    struct Equipment {
        uint256 id;
        string name;
        bool isAvailable;
    }

    mapping(uint256 => Equipment) public equipment;

    mapping(uint256 => address) public borrowedBy;

    uint256 public nextEquipmentId = 1;

    // =========================================
    // BORROWING REQUESTS
    // =========================================

    enum RequestStatus {
        Pending,
        Approved,
        Rejected,
        Returned
    }

    struct BorrowRequest {
        uint256 id;
        uint256 equipmentId;
        address student;
        RequestStatus status;
    }

    mapping(uint256 => BorrowRequest) public borrowRequests;

    // One active request or borrowing per student
    mapping(address => uint256) public activeRequestOf;

    uint256 public nextRequestId = 1;

    // =========================================
    // EVENTS
    // =========================================

    event EquipmentBorrowed(
        uint256 equipmentId,
        address student
    );

    event EquipmentReturned(
        uint256 equipmentId,
        address student
    );

    event BorrowRequestSubmitted(
        uint256 requestId,
        uint256 equipmentId,
        address student
    );

    event BorrowRequestApproved(
        uint256 requestId,
        uint256 equipmentId,
        address student
    );

    event BorrowRequestRejected(
        uint256 requestId,
        uint256 equipmentId,
        address student
    );

    event OwnershipTransferred(
        address previousOwner,
        address newOwner
    );

    // =========================================
    // CONSTRUCTOR
    // =========================================

    constructor() {
        require(
            msg.sender == ADMIN_ACCOUNT,
            "Deploy using Import Account 1"
        );

        owner = ADMIN_ACCOUNT;
    }

    // =========================================
    // ADMINISTRATOR MANAGEMENT
    // =========================================

    function transferOwnership(
        address _newOwner
    ) public onlyOwner {

        require(
            _newOwner != address(0),
            "Invalid administrator address"
        );

        address previousOwner = owner;

        owner = _newOwner;

        emit OwnershipTransferred(
            previousOwner,
            _newOwner
        );
    }

    // =========================================
    // ADD EQUIPMENT
    // =========================================

    function addEquipment(
        string memory _name
    ) public onlyOwner {

        require(
            bytes(_name).length > 0,
            "Equipment name is required"
        );

        equipment[nextEquipmentId] = Equipment({
            id: nextEquipmentId,
            name: _name,
            isAvailable: true
        });

        nextEquipmentId++;
    }

    // =========================================
    // STUDENT SUBMITS BORROWING REQUEST
    // =========================================

    function requestBorrow(
        uint256 _equipmentId
    ) public returns (uint256) {

        require(
            msg.sender != owner,
            "Admin cannot request equipment"
        );

        require(
            _equipmentId > 0 &&
            _equipmentId < nextEquipmentId,
            "Equipment does not exist"
        );

        require(
            equipment[_equipmentId].isAvailable,
            "Equipment is not available"
        );

        require(
            activeRequestOf[msg.sender] == 0,
            "You already have an active request or borrowing"
        );

        uint256 requestId = nextRequestId;

        borrowRequests[requestId] = BorrowRequest({
            id: requestId,
            equipmentId: _equipmentId,
            student: msg.sender,
            status: RequestStatus.Pending
        });

        activeRequestOf[msg.sender] = requestId;

        nextRequestId++;

        emit BorrowRequestSubmitted(
            requestId,
            _equipmentId,
            msg.sender
        );

        return requestId;
    }

    // =========================================
    // ADMIN APPROVES REQUEST
    // =========================================

    function approveRequest(
        uint256 _requestId
    ) public onlyOwner {

        require(
            _requestId > 0 &&
            _requestId < nextRequestId,
            "Request does not exist"
        );

        BorrowRequest storage request =
            borrowRequests[_requestId];

        require(
            request.status == RequestStatus.Pending,
            "Request is not pending"
        );

        require(
            activeRequestOf[request.student] == _requestId,
            "Student request is not active"
        );

        require(
            equipment[request.equipmentId].isAvailable,
            "Equipment is not available"
        );

        request.status = RequestStatus.Approved;

        borrowedBy[request.equipmentId] = request.student;

        equipment[request.equipmentId].isAvailable = false;

        emit BorrowRequestApproved(
            _requestId,
            request.equipmentId,
            request.student
        );

        emit EquipmentBorrowed(
            request.equipmentId,
            request.student
        );
    }

    // =========================================
    // ADMIN REJECTS REQUEST
    // =========================================

    function rejectRequest(
        uint256 _requestId
    ) public onlyOwner {

        require(
            _requestId > 0 &&
            _requestId < nextRequestId,
            "Request does not exist"
        );

        BorrowRequest storage request =
            borrowRequests[_requestId];

        require(
            request.status == RequestStatus.Pending,
            "Request is not pending"
        );

        require(
            activeRequestOf[request.student] == _requestId,
            "Student request is not active"
        );

        request.status = RequestStatus.Rejected;

        activeRequestOf[request.student] = 0;

        emit BorrowRequestRejected(
            _requestId,
            request.equipmentId,
            request.student
        );
    }

    // =========================================
    // ADMIN OR STUDENT RETURNS EQUIPMENT
    // =========================================

    function returnEquipment(
        uint256 _equipmentId
    ) public {

        require(
            _equipmentId > 0 &&
            _equipmentId < nextEquipmentId,
            "Equipment does not exist"
        );

        require(
            !equipment[_equipmentId].isAvailable,
            "Equipment is not borrowed"
        );

        address borrower = borrowedBy[_equipmentId];

        require(
            borrower != address(0),
            "Borrower does not exist"
        );

        // Only the administrator or actual borrower can return it.
        require(
            msg.sender == owner || msg.sender == borrower,
            "Not authorized to return this equipment"
        );

        uint256 requestId = activeRequestOf[borrower];

        require(
            requestId > 0 &&
            borrowRequests[requestId].status ==
                RequestStatus.Approved,
            "Active borrowing record not found"
        );

        require(
            borrowRequests[requestId].equipmentId ==
                _equipmentId,
            "Borrowing record mismatch"
        );

        borrowRequests[requestId].status =
            RequestStatus.Returned;

        activeRequestOf[borrower] = 0;

        borrowedBy[_equipmentId] = address(0);

        equipment[_equipmentId].isAvailable = true;

        emit EquipmentReturned(
            _equipmentId,
            borrower
        );
    }

}
