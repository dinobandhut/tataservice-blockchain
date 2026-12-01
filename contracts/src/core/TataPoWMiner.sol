// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

/// @title TataPoWMiner
/// @notice On-chain Proof-of-Work (PoW) native TATA mining contract for TataService Blockchain (Chain ID 810161).
///         - Preserves the fixed 1,000,000,000 TATA supply cap: rewards are paid strictly from the funded reserve.
///         - Bitcoin-style Halving: block reward halves automatically every halvingInterval mined blocks
///           (e.g. 50 -> 25 -> 12.5 -> 6.25 TATA; 50 * 10,000 * 2 = 1,000,000 TATA exact pool cap).
///         - Price-Inverse Reward Scaling: when TATA USD price rises above referencePriceUsd8, reward scales down
///           proportionally (effectiveReward = eraReward * referencePriceUsd8 / currentPriceUsd8).
///         - Auto-adjusts difficulty every 10 mined blocks to maintain targetBlockTime.
contract TataPoWMiner {
    uint256 public constant MAX_TARGET = 2 ** 244;
    uint256 public constant MIN_TARGET = 2 ** 192;
    uint256 public constant BLOCKS_PER_READJUSTMENT = 10;
    uint256 public constant MIN_REWARD_FLOOR_WEI = 1e12; // 0.000001 TATA minimum floor while pool has funds

    address public owner;
    address public priceOracle;
    bool public paused;
    uint256 private _locked = 1;

    uint256 public initialReward;
    uint256 public halvingInterval;
    uint256 public targetBlockTime;

    // 8-decimal USD prices (e.g. $0.01 = 1_000_000, $1.00 = 100_000_000)
    uint256 public referencePriceUsd8;
    uint256 public currentPriceUsd8;

    bytes32 public challengeNumber;
    uint256 public miningTarget;
    uint256 public epochCount;
    uint256 public totalMinedTata;
    uint256 public lastDifficultyAdjustmentTime;
    uint256 public lastMinedAt;
    address public lastMiner;

    mapping(address => uint256) public minedCountOf;
    mapping(address => uint256) public minedAmountOf;

    event Mined(
        address indexed miner,
        uint256 indexed epoch,
        uint256 reward,
        uint256 nonce,
        bytes32 digest,
        uint256 newTarget
    );
    event DifficultyAdjusted(uint256 indexed epoch, uint256 oldTarget, uint256 newTarget, uint256 elapsedSeconds);
    event PoolFunded(address indexed funder, uint256 amount, uint256 newPoolBalance);
    event CoinPriceUpdated(uint256 previousPriceUsd8, uint256 newPriceUsd8, uint256 newEffectiveReward);
    event PriceOracleUpdated(address indexed newOracle);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event PausedUpdated(bool paused);
    event ExcessReserveWithdrawn(address indexed to, uint256 amount);

    modifier onlyOwner() {
        require(msg.sender == owner, "TataPoWMiner: not owner");
        _;
    }

    modifier onlyOwnerOrOracle() {
        require(msg.sender == owner || msg.sender == priceOracle, "TataPoWMiner: not authorized");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 1, "TataPoWMiner: reentrant call");
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(
        uint256 _initialRewardWei,
        uint256 _halvingInterval,
        uint256 _targetBlockTimeSeconds,
        uint256 _initialTarget,
        uint256 _referencePriceUsd8
    ) payable {
        require(_initialRewardWei > 0, "TataPoWMiner: zero reward");
        require(_halvingInterval >= 100, "TataPoWMiner: halvingInterval < 100");
        require(_targetBlockTimeSeconds >= 5 && _targetBlockTimeSeconds <= 600, "TataPoWMiner: invalid targetBlockTime");
        require(_initialTarget >= MIN_TARGET && _initialTarget <= MAX_TARGET, "TataPoWMiner: target out of bounds");
        require(_referencePriceUsd8 > 0, "TataPoWMiner: zero reference price");

        owner = msg.sender;
        priceOracle = msg.sender;
        initialReward = _initialRewardWei;
        halvingInterval = _halvingInterval;
        targetBlockTime = _targetBlockTimeSeconds;
        miningTarget = _initialTarget;
        referencePriceUsd8 = _referencePriceUsd8;
        currentPriceUsd8 = _referencePriceUsd8;
        lastDifficultyAdjustmentTime = block.timestamp;
        challengeNumber = keccak256(
            abi.encodePacked(blockhash(block.number - 1), address(this), block.chainid, block.timestamp)
        );

        if (msg.value > 0) {
            emit PoolFunded(msg.sender, msg.value, msg.value);
        }
    }

    receive() external payable {
        if (msg.value > 0) {
            emit PoolFunded(msg.sender, msg.value, address(this).balance);
        }
    }

    function fundPool() external payable {
        require(msg.value > 0, "TataPoWMiner: zero value");
        emit PoolFunded(msg.sender, msg.value, address(this).balance);
    }

    function getHalvingEraReward() public view returns (uint256) {
        uint256 halvings = epochCount / halvingInterval;
        if (halvings >= 64) return 0;
        return initialReward >> halvings;
    }

    function getMiningReward() public view returns (uint256) {
        uint256 poolBal = address(this).balance;
        if (poolBal == 0) return 0;

        uint256 eraReward = getHalvingEraReward();
        if (eraReward == 0) return 0;

        uint256 reward = eraReward;
        if (currentPriceUsd8 > referencePriceUsd8) {
            reward = (eraReward * referencePriceUsd8) / currentPriceUsd8;
            if (reward < MIN_REWARD_FLOOR_WEI) {
                reward = MIN_REWARD_FLOOR_WEI;
            }
        }

        return reward > poolBal ? poolBal : reward;
    }

    function getDifficulty() public view returns (uint256) {
        return MAX_TARGET / miningTarget;
    }

    function getMiningDigest(address miner, uint256 nonce) external view returns (bytes32) {
        return keccak256(abi.encodePacked(challengeNumber, miner, nonce));
    }

    function getMiningInfo()
        external
        view
        returns (
            bytes32 _challengeNumber,
            uint256 _miningTarget,
            uint256 _currentReward,
            uint256 _epochCount,
            uint256 _totalMinedTata,
            uint256 _poolBalance,
            uint256 _difficulty,
            bool _paused,
            uint256 _targetBlockTime,
            uint256 _halvingInterval
        )
    {
        return (
            challengeNumber,
            miningTarget,
            getMiningReward(),
            epochCount,
            totalMinedTata,
            address(this).balance,
            getDifficulty(),
            paused,
            targetBlockTime,
            halvingInterval
        );
    }

    function getEconomicsInfo()
        external
        view
        returns (
            uint256 _initialReward,
            uint256 _eraReward,
            uint256 _effectiveReward,
            uint256 _referencePriceUsd8,
            uint256 _currentPriceUsd8,
            uint256 _halvingEra,
            uint256 _nextHalvingEpoch,
            address _priceOracle
        )
    {
        uint256 era = epochCount / halvingInterval;
        return (
            initialReward,
            getHalvingEraReward(),
            getMiningReward(),
            referencePriceUsd8,
            currentPriceUsd8,
            era,
            (era + 1) * halvingInterval,
            priceOracle
        );
    }

    function mine(uint256 nonce) external nonReentrant returns (uint256 rewardPaid) {
        return _mine(msg.sender, nonce);
    }

    function mineFor(address beneficiary, uint256 nonce) external nonReentrant returns (uint256 rewardPaid) {
        require(beneficiary != address(0), "TataPoWMiner: zero beneficiary");
        return _mine(beneficiary, nonce);
    }

    function _mine(address beneficiary, uint256 nonce) internal returns (uint256 rewardPaid) {
        require(!paused, "TataPoWMiner: mining paused");

        uint256 reward = getMiningReward();
        require(reward > 0, "TataPoWMiner: mining pool empty");

        bytes32 digest = keccak256(abi.encodePacked(challengeNumber, beneficiary, nonce));
        require(uint256(digest) <= miningTarget, "TataPoWMiner: hash above target");

        epochCount += 1;
        totalMinedTata += reward;
        minedCountOf[beneficiary] += 1;
        minedAmountOf[beneficiary] += reward;
        lastMiner = beneficiary;
        lastMinedAt = block.timestamp;

        if (epochCount % BLOCKS_PER_READJUSTMENT == 0) {
            _adjustDifficulty();
        }

        challengeNumber = keccak256(
            abi.encodePacked(digest, blockhash(block.number - 1), block.timestamp, epochCount, beneficiary)
        );

        emit Mined(beneficiary, epochCount, reward, nonce, digest, miningTarget);

        (bool ok, ) = payable(beneficiary).call{value: reward}("");
        require(ok, "TataPoWMiner: reward transfer failed");

        return reward;
    }

    function _adjustDifficulty() internal {
        uint256 elapsed = block.timestamp - lastDifficultyAdjustmentTime;
        uint256 expected = BLOCKS_PER_READJUSTMENT * targetBlockTime;
        if (elapsed < 1) {
            elapsed = 1;
        }

        if (elapsed < expected / 4) {
            elapsed = expected / 4;
        } else if (elapsed > expected * 4) {
            elapsed = expected * 4;
        }

        uint256 oldTarget = miningTarget;
        uint256 newTarget = (oldTarget * elapsed) / expected;
        if (newTarget < MIN_TARGET) {
            newTarget = MIN_TARGET;
        } else if (newTarget > MAX_TARGET) {
            newTarget = MAX_TARGET;
        }

        miningTarget = newTarget;
        lastDifficultyAdjustmentTime = block.timestamp;
        emit DifficultyAdjusted(epochCount, oldTarget, newTarget, elapsed);
    }

    function supportsPoolEditing() external pure returns (bool) {
        return true;
    }

    event RewardSettingsUpdated(uint256 newInitialReward, uint256 newHalvingInterval);
    event DifficultySettingsUpdated(uint256 newTargetBlockTime, uint256 newMiningTarget);
    event ReferencePriceUpdated(uint256 previousRefUsd8, uint256 newRefUsd8);

    function updateRewardSettings(uint256 _newInitialRewardWei, uint256 _newHalvingInterval) external onlyOwner {
        require(_newInitialRewardWei > 0, "TataPoWMiner: zero reward");
        require(_newHalvingInterval >= 100, "TataPoWMiner: halvingInterval < 100");
        initialReward = _newInitialRewardWei;
        halvingInterval = _newHalvingInterval;
        emit RewardSettingsUpdated(_newInitialRewardWei, _newHalvingInterval);
    }

    function updateDifficultySettings(uint256 _newTargetBlockTimeSeconds, uint256 _newMiningTarget) external onlyOwner {
        require(_newTargetBlockTimeSeconds >= 5 && _newTargetBlockTimeSeconds <= 600, "TataPoWMiner: invalid targetBlockTime");
        require(_newMiningTarget >= MIN_TARGET && _newMiningTarget <= MAX_TARGET, "TataPoWMiner: target out of bounds");
        targetBlockTime = _newTargetBlockTimeSeconds;
        miningTarget = _newMiningTarget;
        lastDifficultyAdjustmentTime = block.timestamp;
        emit DifficultySettingsUpdated(_newTargetBlockTimeSeconds, _newMiningTarget);
    }

    function updateReferencePriceUsd(uint256 _newReferencePriceUsd8) external onlyOwner {
        require(_newReferencePriceUsd8 > 0, "TataPoWMiner: zero reference price");
        uint256 prev = referencePriceUsd8;
        referencePriceUsd8 = _newReferencePriceUsd8;
        emit ReferencePriceUpdated(prev, _newReferencePriceUsd8);
    }

    function updateCoinPriceUsd(uint256 _newPriceUsd8) external onlyOwnerOrOracle {
        require(_newPriceUsd8 > 0, "TataPoWMiner: zero price");
        uint256 prev = currentPriceUsd8;
        currentPriceUsd8 = _newPriceUsd8;
        emit CoinPriceUpdated(prev, _newPriceUsd8, getMiningReward());
    }

    function setPriceOracle(address _newOracle) external onlyOwner {
        require(_newOracle != address(0), "TataPoWMiner: zero oracle");
        priceOracle = _newOracle;
        emit PriceOracleUpdated(_newOracle);
    }

    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit PausedUpdated(_paused);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "TataPoWMiner: zero owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function withdrawExcessReserve(uint256 amount, address payable to) external onlyOwner nonReentrant {
        require(to != address(0), "TataPoWMiner: zero recipient");
        require(amount <= address(this).balance, "TataPoWMiner: insufficient balance");
        emit ExcessReserveWithdrawn(to, amount);
        (bool ok, ) = to.call{value: amount}("");
        require(ok, "TataPoWMiner: withdraw failed");
    }
}
