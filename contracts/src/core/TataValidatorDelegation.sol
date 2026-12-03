// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

/// @title TataValidatorDelegation
/// @notice Per-validator native TATA delegation vault for TataService Blockchain (Chain ID 810161).
///         Supports Staking, Coin Add, Renewal (auto-compound + term renewal), Unstaking, and Claiming.
///         Preserves the fixed 1,000,000,000 TATA cap: staking rewards are paid strictly from funded reserve.
contract TataValidatorDelegation {
    struct DelegationPosition {
        uint256 stakedWei;
        uint256 unclaimedRewardsWei;
        uint256 pendingUnstakeWei;
        uint256 unstakeUnlockAt;
        uint256 lastRewardAt;
        uint256 renewedUntil;
        uint256 renewalCount;
    }

    struct ValidatorPool {
        uint256 totalStakedWei;
        uint256 delegatorCount;
        string pubkey;
    }

    address public owner;
    uint256 private _locked = 1;
    bool public paused;

    uint256 public minStakeWei = 1 ether;
    uint256 public aprBps = 1200; // 12.00% APR
    uint256 public renewalTermSeconds = 30 days;
    uint256 public unbondingSeconds = 0; // Immediate unstake claim by default; owner configurable up to 30 days

    uint256 public rewardReserveWei;
    uint256 public totalStakedAllValidatorsWei;
    uint256 public totalPendingUnstakeAllWei;

    mapping(uint256 => ValidatorPool) public validatorPools;
    mapping(uint256 => mapping(address => DelegationPosition)) private _positions;
    mapping(uint256 => mapping(address => bool)) private _isActiveDelegator;

    event RewardReserveFunded(address indexed sender, uint256 amountWei, uint256 newReserveWei);
    event Staked(uint256 indexed validatorIndex, address indexed delegator, uint256 amountWei, uint256 totalStakeWei);
    event CoinAdded(uint256 indexed validatorIndex, address indexed delegator, uint256 addedWei, uint256 totalStakeWei);
    event StakeRenewed(
        uint256 indexed validatorIndex,
        address indexed delegator,
        uint256 compoundedRewardWei,
        uint256 renewedUntil,
        uint256 renewalCount
    );
    event Unstaked(uint256 indexed validatorIndex, address indexed delegator, uint256 amountWei, uint256 unlockAt);
    event Claimed(
        uint256 indexed validatorIndex,
        address indexed delegator,
        uint256 rewardPaidWei,
        uint256 unstakePaidWei
    );
    event SettingsUpdated(uint256 minStakeWei, uint256 aprBps, uint256 renewalTermSeconds, uint256 unbondingSeconds);
    event PausedStateChanged(bool paused);
    event ExcessReserveWithdrawn(address indexed to, uint256 amountWei);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "TataDelegation: only owner permitted");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "TataDelegation: pool paused");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 1, "TataDelegation: reentrant call");
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(address _initialOwner) payable {
        owner = _initialOwner != address(0) ? _initialOwner : msg.sender;
        if (msg.value > 0) {
            rewardReserveWei += msg.value;
            emit RewardReserveFunded(msg.sender, msg.value, rewardReserveWei);
        }
    }

    receive() external payable {
        if (msg.value > 0) {
            rewardReserveWei += msg.value;
            emit RewardReserveFunded(msg.sender, msg.value, rewardReserveWei);
        }
    }

    function fundRewardReserve() external payable {
        require(msg.value > 0, "TataDelegation: zero amount");
        rewardReserveWei += msg.value;
        emit RewardReserveFunded(msg.sender, msg.value, rewardReserveWei);
    }

    function stake(uint256 validatorIndex, string calldata pubkey) external payable whenNotPaused {
        require(msg.value >= minStakeWei, "TataDelegation: below minimum stake");

        _accrueRewards(validatorIndex, msg.sender);
        DelegationPosition storage pos = _positions[validatorIndex][msg.sender];
        ValidatorPool storage pool = validatorPools[validatorIndex];

        if (bytes(pool.pubkey).length == 0 && bytes(pubkey).length > 0) {
            pool.pubkey = pubkey;
        }

        if (!_isActiveDelegator[validatorIndex][msg.sender]) {
            _isActiveDelegator[validatorIndex][msg.sender] = true;
            pool.delegatorCount += 1;
        }

        pos.stakedWei += msg.value;
        if (pos.renewedUntil < block.timestamp) {
            pos.renewedUntil = block.timestamp + renewalTermSeconds;
        }
        pool.totalStakedWei += msg.value;
        totalStakedAllValidatorsWei += msg.value;

        emit Staked(validatorIndex, msg.sender, msg.value, pos.stakedWei);
    }

    function addCoin(uint256 validatorIndex) external payable whenNotPaused {
        require(msg.value > 0, "TataDelegation: zero coin amount");
        DelegationPosition storage pos = _positions[validatorIndex][msg.sender];
        require(pos.stakedWei > 0, "TataDelegation: stake first before adding coins");

        _accrueRewards(validatorIndex, msg.sender);
        pos.stakedWei += msg.value;
        validatorPools[validatorIndex].totalStakedWei += msg.value;
        totalStakedAllValidatorsWei += msg.value;

        emit CoinAdded(validatorIndex, msg.sender, msg.value, pos.stakedWei);
    }

    function renewStake(uint256 validatorIndex) external whenNotPaused {
        DelegationPosition storage pos = _positions[validatorIndex][msg.sender];
        require(pos.stakedWei > 0, "TataDelegation: no active stake to renew");

        _accrueRewards(validatorIndex, msg.sender);

        uint256 compounded = pos.unclaimedRewardsWei;
        if (compounded > rewardReserveWei) {
            compounded = rewardReserveWei;
        }
        if (compounded > 0) {
            pos.unclaimedRewardsWei -= compounded;
            rewardReserveWei -= compounded;
            pos.stakedWei += compounded;
            validatorPools[validatorIndex].totalStakedWei += compounded;
            totalStakedAllValidatorsWei += compounded;
        }

        pos.renewedUntil = block.timestamp + renewalTermSeconds;
        pos.renewalCount += 1;

        emit StakeRenewed(validatorIndex, msg.sender, compounded, pos.renewedUntil, pos.renewalCount);
    }

    function unstake(uint256 validatorIndex, uint256 amountWei) external {
        DelegationPosition storage pos = _positions[validatorIndex][msg.sender];
        require(amountWei > 0 && amountWei <= pos.stakedWei, "TataDelegation: invalid unstake amount");

        _accrueRewards(validatorIndex, msg.sender);

        pos.stakedWei -= amountWei;
        validatorPools[validatorIndex].totalStakedWei -= amountWei;
        totalStakedAllValidatorsWei -= amountWei;

        if (pos.stakedWei == 0 && _isActiveDelegator[validatorIndex][msg.sender]) {
            _isActiveDelegator[validatorIndex][msg.sender] = false;
            validatorPools[validatorIndex].delegatorCount -= 1;
        }

        pos.pendingUnstakeWei += amountWei;
        pos.unstakeUnlockAt = block.timestamp + unbondingSeconds;
        totalPendingUnstakeAllWei += amountWei;

        emit Unstaked(validatorIndex, msg.sender, amountWei, pos.unstakeUnlockAt);
    }

    function claimRewards(uint256 validatorIndex) external nonReentrant {
        _accrueRewards(validatorIndex, msg.sender);
        DelegationPosition storage pos = _positions[validatorIndex][msg.sender];
        uint256 owed = pos.unclaimedRewardsWei;
        require(owed > 0, "TataDelegation: no rewards accrued");
        require(rewardReserveWei > 0, "TataDelegation: reward reserve empty");

        uint256 payout = owed <= rewardReserveWei ? owed : rewardReserveWei;
        pos.unclaimedRewardsWei -= payout;
        rewardReserveWei -= payout;

        emit Claimed(validatorIndex, msg.sender, payout, 0);
        (bool ok, ) = payable(msg.sender).call{value: payout}("");
        require(ok, "TataDelegation: reward transfer failed");
    }

    function claimUnstaked(uint256 validatorIndex) external nonReentrant {
        DelegationPosition storage pos = _positions[validatorIndex][msg.sender];
        uint256 amount = pos.pendingUnstakeWei;
        require(amount > 0, "TataDelegation: no unstaked TATA to claim");
        require(block.timestamp >= pos.unstakeUnlockAt, "TataDelegation: unbonding still active");

        pos.pendingUnstakeWei = 0;
        pos.unstakeUnlockAt = 0;
        totalPendingUnstakeAllWei -= amount;

        emit Claimed(validatorIndex, msg.sender, 0, amount);
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        require(ok, "TataDelegation: unstake transfer failed");
    }

    function claimAll(uint256 validatorIndex) external nonReentrant {
        _accrueRewards(validatorIndex, msg.sender);
        DelegationPosition storage pos = _positions[validatorIndex][msg.sender];

        uint256 rewardPaid = pos.unclaimedRewardsWei;
        if (rewardPaid > rewardReserveWei) {
            rewardPaid = rewardReserveWei;
        }
        if (rewardPaid > 0) {
            pos.unclaimedRewardsWei -= rewardPaid;
            rewardReserveWei -= rewardPaid;
        }

        uint256 unstakePaid = 0;
        if (pos.pendingUnstakeWei > 0 && block.timestamp >= pos.unstakeUnlockAt) {
            unstakePaid = pos.pendingUnstakeWei;
            pos.pendingUnstakeWei = 0;
            pos.unstakeUnlockAt = 0;
            totalPendingUnstakeAllWei -= unstakePaid;
        }

        uint256 totalPayout = rewardPaid + unstakePaid;
        require(totalPayout > 0, "TataDelegation: nothing claimable yet");

        emit Claimed(validatorIndex, msg.sender, rewardPaid, unstakePaid);
        (bool ok, ) = payable(msg.sender).call{value: totalPayout}("");
        require(ok, "TataDelegation: claim transfer failed");
    }

    function pendingReward(uint256 validatorIndex, address user) public view returns (uint256) {
        DelegationPosition storage pos = _positions[validatorIndex][user];
        return pos.unclaimedRewardsWei + _calculateLiveAccrual(pos);
    }

    function getDelegatorPosition(uint256 validatorIndex, address user)
        external
        view
        returns (
            uint256 stakedWei,
            uint256 totalPendingRewardWei,
            uint256 pendingUnstakeWei,
            uint256 unstakeUnlockAt,
            uint256 renewedUntil,
            uint256 renewalCount,
            uint256 poolTotalStakedWei,
            uint256 poolDelegatorCount
        )
    {
        DelegationPosition storage pos = _positions[validatorIndex][user];
        ValidatorPool storage pool = validatorPools[validatorIndex];
        stakedWei = pos.stakedWei;
        totalPendingRewardWei = pos.unclaimedRewardsWei + _calculateLiveAccrual(pos);
        pendingUnstakeWei = pos.pendingUnstakeWei;
        unstakeUnlockAt = pos.unstakeUnlockAt;
        renewedUntil = pos.renewedUntil;
        renewalCount = pos.renewalCount;
        poolTotalStakedWei = pool.totalStakedWei;
        poolDelegatorCount = pool.delegatorCount;
    }

    function updateSettings(
        uint256 _minStakeWei,
        uint256 _aprBps,
        uint256 _renewalTermSeconds,
        uint256 _unbondingSeconds
    ) external onlyOwner {
        require(_minStakeWei >= 0.01 ether, "TataDelegation: min stake too low");
        require(_aprBps <= 10_000, "TataDelegation: APR > 100%");
        require(_renewalTermSeconds >= 1 days && _renewalTermSeconds <= 365 days, "TataDelegation: invalid term");
        require(_unbondingSeconds <= 30 days, "TataDelegation: unbonding > 30d");

        minStakeWei = _minStakeWei;
        aprBps = _aprBps;
        renewalTermSeconds = _renewalTermSeconds;
        unbondingSeconds = _unbondingSeconds;

        emit SettingsUpdated(_minStakeWei, _aprBps, _renewalTermSeconds, _unbondingSeconds);
    }

    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit PausedStateChanged(_paused);
    }

    function withdrawExcessRewardReserve(uint256 amountWei, address payable to) external onlyOwner nonReentrant {
        require(amountWei > 0 && amountWei <= rewardReserveWei, "TataDelegation: exceeds reward reserve");
        address payable recipient = to != address(0) ? to : payable(owner);
        rewardReserveWei -= amountWei;
        emit ExcessReserveWithdrawn(recipient, amountWei);
        (bool ok, ) = recipient.call{value: amountWei}("");
        require(ok, "TataDelegation: withdraw failed");
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "TataDelegation: zero owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function _accrueRewards(uint256 validatorIndex, address user) internal {
        DelegationPosition storage pos = _positions[validatorIndex][user];
        uint256 live = _calculateLiveAccrual(pos);
        if (live > 0) {
            pos.unclaimedRewardsWei += live;
        }
        pos.lastRewardAt = block.timestamp;
    }

    function _calculateLiveAccrual(DelegationPosition storage pos) internal view returns (uint256) {
        if (pos.stakedWei == 0 || pos.lastRewardAt == 0 || block.timestamp <= pos.lastRewardAt || aprBps == 0) {
            return 0;
        }
        uint256 elapsed = block.timestamp - pos.lastRewardAt;
        return (pos.stakedWei * aprBps * elapsed) / (10_000 * 365 days);
    }
}
