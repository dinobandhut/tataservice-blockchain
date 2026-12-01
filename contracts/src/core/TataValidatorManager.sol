// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

/// @title TataValidatorManager
/// @notice Owner-restricted on-chain validator registry & stake manager for TataService Blockchain (Chain ID 810161).
///         Only the designated owner wallet can create, edit, add/withdraw stake, or delete validators.
contract TataValidatorManager {
    struct ManagedValidator {
        uint256 id;
        string name;
        address operator;
        string blsPubkey;
        uint256 commissionBps;
        uint256 stakedWei;
        bool active;
        bool deleted;
        uint256 createdAt;
        uint256 updatedAt;
    }

    address public owner;
    uint256 private _locked = 1;
    uint256 public nextValidatorId = 1;
    uint256 public totalStakedWei;

    uint256[] private _validatorIds;
    mapping(uint256 => ManagedValidator) public validators;

    event ValidatorCreated(
        uint256 indexed id,
        string name,
        address indexed operator,
        uint256 commissionBps,
        uint256 stakedWei
    );
    event ValidatorEdited(
        uint256 indexed id,
        string name,
        address indexed operator,
        uint256 commissionBps,
        bool active
    );
    event ValidatorStakeAdded(uint256 indexed id, uint256 amountWei, uint256 newStakedWei);
    event ValidatorWithdrawn(uint256 indexed id, address indexed to, uint256 amountWei, uint256 remainingStakedWei);
    event ValidatorDeleted(uint256 indexed id, address indexed refundTo, uint256 refundedWei);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "TataValidatorManager: only owner permitted");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 1, "TataValidatorManager: reentrant call");
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(address _initialOwner) {
        owner = _initialOwner != address(0) ? _initialOwner : msg.sender;
    }

    function createValidator(
        string calldata name,
        address operator,
        string calldata blsPubkey,
        uint256 commissionBps
    ) external payable onlyOwner returns (uint256 validatorId) {
        require(bytes(name).length > 0 && bytes(name).length <= 64, "TataValidatorManager: invalid name");
        require(operator != address(0), "TataValidatorManager: zero operator");
        require(commissionBps <= 5000, "TataValidatorManager: commission > 50%");

        validatorId = nextValidatorId++;
        validators[validatorId] = ManagedValidator({
            id: validatorId,
            name: name,
            operator: operator,
            blsPubkey: blsPubkey,
            commissionBps: commissionBps,
            stakedWei: msg.value,
            active: true,
            deleted: false,
            createdAt: block.timestamp,
            updatedAt: block.timestamp
        });
        _validatorIds.push(validatorId);
        totalStakedWei += msg.value;

        emit ValidatorCreated(validatorId, name, operator, commissionBps, msg.value);
    }

    function editValidator(
        uint256 validatorId,
        string calldata name,
        address operator,
        string calldata blsPubkey,
        uint256 commissionBps,
        bool active
    ) external onlyOwner {
        ManagedValidator storage v = validators[validatorId];
        require(v.id != 0 && !v.deleted, "TataValidatorManager: validator not found");
        require(bytes(name).length > 0 && bytes(name).length <= 64, "TataValidatorManager: invalid name");
        require(operator != address(0), "TataValidatorManager: zero operator");
        require(commissionBps <= 5000, "TataValidatorManager: commission > 50%");

        v.name = name;
        v.operator = operator;
        v.blsPubkey = blsPubkey;
        v.commissionBps = commissionBps;
        v.active = active;
        v.updatedAt = block.timestamp;

        emit ValidatorEdited(validatorId, name, operator, commissionBps, active);
    }

    function addValidatorStake(uint256 validatorId) external payable onlyOwner {
        require(msg.value > 0, "TataValidatorManager: zero stake");
        ManagedValidator storage v = validators[validatorId];
        require(v.id != 0 && !v.deleted, "TataValidatorManager: validator not found");

        v.stakedWei += msg.value;
        v.updatedAt = block.timestamp;
        totalStakedWei += msg.value;

        emit ValidatorStakeAdded(validatorId, msg.value, v.stakedWei);
    }

    function withdrawValidator(
        uint256 validatorId,
        uint256 amountWei,
        address payable to
    ) external onlyOwner nonReentrant {
        ManagedValidator storage v = validators[validatorId];
        require(v.id != 0 && !v.deleted, "TataValidatorManager: validator not found");
        require(amountWei > 0 && amountWei <= v.stakedWei, "TataValidatorManager: invalid withdraw amount");

        address payable recipient = to != address(0) ? to : payable(owner);
        v.stakedWei -= amountWei;
        v.updatedAt = block.timestamp;
        totalStakedWei -= amountWei;

        emit ValidatorWithdrawn(validatorId, recipient, amountWei, v.stakedWei);
        (bool ok, ) = recipient.call{value: amountWei}("");
        require(ok, "TataValidatorManager: withdraw transfer failed");
    }

    function deleteValidator(uint256 validatorId, address payable refundTo) external onlyOwner nonReentrant {
        ManagedValidator storage v = validators[validatorId];
        require(v.id != 0 && !v.deleted, "TataValidatorManager: validator not found");

        uint256 refund = v.stakedWei;
        address payable recipient = refundTo != address(0) ? refundTo : payable(owner);

        v.stakedWei = 0;
        v.active = false;
        v.deleted = true;
        v.updatedAt = block.timestamp;
        totalStakedWei -= refund;

        emit ValidatorDeleted(validatorId, recipient, refund);

        if (refund > 0) {
            (bool ok, ) = recipient.call{value: refund}("");
            require(ok, "TataValidatorManager: refund transfer failed");
        }
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "TataValidatorManager: zero owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function getAllValidators() external view returns (ManagedValidator[] memory list) {
        uint256 total = _validatorIds.length;
        uint256 activeCount = 0;
        for (uint256 i = 0; i < total; i++) {
            if (!validators[_validatorIds[i]].deleted) {
                activeCount++;
            }
        }
        list = new ManagedValidator[](activeCount);
        uint256 idx = 0;
        for (uint256 i = 0; i < total; i++) {
            ManagedValidator storage v = validators[_validatorIds[i]];
            if (!v.deleted) {
                list[idx++] = v;
            }
        }
    }
}
