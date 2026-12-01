// Auto-compiled from contracts/src/core/TataPoWMiner.sol (solc 0.8.38+commit.1835d247.Emscripten.clang, cancun, runs=200)
export const TATA_POW_MINER_ABI = [
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_initialRewardWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_halvingInterval",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_targetBlockTimeSeconds",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_initialTarget",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_referencePriceUsd8",
        "type": "uint256"
      }
    ],
    "stateMutability": "payable",
    "type": "constructor"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "previousPriceUsd8",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newPriceUsd8",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newEffectiveReward",
        "type": "uint256"
      }
    ],
    "name": "CoinPriceUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "epoch",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "oldTarget",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newTarget",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "elapsedSeconds",
        "type": "uint256"
      }
    ],
    "name": "DifficultyAdjusted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newTargetBlockTime",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newMiningTarget",
        "type": "uint256"
      }
    ],
    "name": "DifficultySettingsUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "ExcessReserveWithdrawn",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "miner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "epoch",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "reward",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "nonce",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "bytes32",
        "name": "digest",
        "type": "bytes32"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newTarget",
        "type": "uint256"
      }
    ],
    "name": "Mined",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "previousOwner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "newOwner",
        "type": "address"
      }
    ],
    "name": "OwnershipTransferred",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "bool",
        "name": "paused",
        "type": "bool"
      }
    ],
    "name": "PausedUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "funder",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newPoolBalance",
        "type": "uint256"
      }
    ],
    "name": "PoolFunded",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "newOracle",
        "type": "address"
      }
    ],
    "name": "PriceOracleUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "previousRefUsd8",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newRefUsd8",
        "type": "uint256"
      }
    ],
    "name": "ReferencePriceUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newInitialReward",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newHalvingInterval",
        "type": "uint256"
      }
    ],
    "name": "RewardSettingsUpdated",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "BLOCKS_PER_READJUSTMENT",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_TARGET",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MIN_REWARD_FLOOR_WEI",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MIN_TARGET",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "challengeNumber",
    "outputs": [
      {
        "internalType": "bytes32",
        "name": "",
        "type": "bytes32"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "currentPriceUsd8",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "epochCount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "fundPool",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getDifficulty",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getEconomicsInfo",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "_initialReward",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_eraReward",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_effectiveReward",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_referencePriceUsd8",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_currentPriceUsd8",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_halvingEra",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_nextHalvingEpoch",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "_priceOracle",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getHalvingEraReward",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "miner",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "nonce",
        "type": "uint256"
      }
    ],
    "name": "getMiningDigest",
    "outputs": [
      {
        "internalType": "bytes32",
        "name": "",
        "type": "bytes32"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getMiningInfo",
    "outputs": [
      {
        "internalType": "bytes32",
        "name": "_challengeNumber",
        "type": "bytes32"
      },
      {
        "internalType": "uint256",
        "name": "_miningTarget",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_currentReward",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_epochCount",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_totalMinedTata",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_poolBalance",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_difficulty",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "_paused",
        "type": "bool"
      },
      {
        "internalType": "uint256",
        "name": "_targetBlockTime",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_halvingInterval",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getMiningReward",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "halvingInterval",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "initialReward",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "lastDifficultyAdjustmentTime",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "lastMinedAt",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "lastMiner",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "nonce",
        "type": "uint256"
      }
    ],
    "name": "mine",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "rewardPaid",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "beneficiary",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "nonce",
        "type": "uint256"
      }
    ],
    "name": "mineFor",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "rewardPaid",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "minedAmountOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "minedCountOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "miningTarget",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "owner",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "paused",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "priceOracle",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "referencePriceUsd8",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bool",
        "name": "_paused",
        "type": "bool"
      }
    ],
    "name": "setPaused",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "_newOracle",
        "type": "address"
      }
    ],
    "name": "setPriceOracle",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "supportsPoolEditing",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "targetBlockTime",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "totalMinedTata",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "newOwner",
        "type": "address"
      }
    ],
    "name": "transferOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_newPriceUsd8",
        "type": "uint256"
      }
    ],
    "name": "updateCoinPriceUsd",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_newTargetBlockTimeSeconds",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_newMiningTarget",
        "type": "uint256"
      }
    ],
    "name": "updateDifficultySettings",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_newReferencePriceUsd8",
        "type": "uint256"
      }
    ],
    "name": "updateReferencePriceUsd",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "_newInitialRewardWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "_newHalvingInterval",
        "type": "uint256"
      }
    ],
    "name": "updateRewardSettings",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      },
      {
        "internalType": "address payable",
        "name": "to",
        "type": "address"
      }
    ],
    "name": "withdrawExcessReserve",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "stateMutability": "payable",
    "type": "receive"
  }
] as const;

export const TATA_POW_MINER_BYTECODE = "0x60806040526001600255604051611caf380380611caf833981016040819052610027916102ed565b5f851161007b5760405162461bcd60e51b815260206004820152601960248201527f54617461506f574d696e65723a207a65726f207265776172640000000000000060448201526064015b60405180910390fd5b60648410156100d85760405162461bcd60e51b815260206004820152602360248201527f54617461506f574d696e65723a2068616c76696e67496e74657276616c203c2060448201526203130360ec1b6064820152608401610072565b600583101580156100eb57506102588311155b6101455760405162461bcd60e51b815260206004820152602560248201527f54617461506f574d696e65723a20696e76616c696420746172676574426c6f636044820152646b54696d6560d81b6064820152608401610072565b600160c01b821015801561015d5750600160f41b8211155b6101b45760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a20746172676574206f7574206f6620626f756e604482015261647360f01b6064820152608401610072565b5f811161020e5760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a207a65726f207265666572656e636520707269604482015261636560f01b6064820152608401610072565b5f8054336001600160a01b0319918216811790925560018054909116909117815560038690556004859055600584905560098390556006829055600782905542600c5561025b9043610329565b60408051914060208301526001600160601b03193060601b169082015246605482015242607482015260940160408051601f19818403018152919052805160209091012060085534156102e3576040805134808252602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a25b505050505061034e565b5f5f5f5f5f60a08688031215610301575f5ffd5b5050835160208501516040860151606087015160809097015192989197509594509092509050565b8181038181111561034857634e487b7160e01b5f52601160045260245ffd5b92915050565b6119548061035b5f395ff3fe60806040526004361061022b575f3560e01c80637ae1fa4f11610129578063b640a95d116100a8578063e6f555491161006d578063e6f5554914610694578063f2fde38b146106bf578063f49bf0f0146106de578063f553a52d146106f3578063f7ba2c0d14610712575f5ffd5b8063b640a95d146105ca578063b6baffe3146105e1578063b7304272146105f5578063bd6417f514610609578063c9186ddc14610634575f5ffd5b80638ae0368b116100ee5780638ae0368b146105505780638da5cb5b146105655780639d546ccf146105835780639fd71b1014610596578063abee967c146105b5575f5ffd5b80637ae1fa4f146104dd5780637cbe3d34146104fc5780637d8edf9114610511578063829965cc146105265780638a769d351461053b575f5ffd5b8063402071eb116101b5578063530e784f1161017a578063530e784f146104525780635c975abb146104715780636a47aa06146104a15780636f01d421146104b657806370f37d27146104d5575f5ffd5b8063402071eb146103e157806345a2e57f146103f6578063490203a71461040b5780634d4748981461041f57806351b5aadb1461043e575f5ffd5b80631f0589c1116101fb5780631f0589c1146103175780632487c1c01461036f5780632630c12f1461038457806330d6a975146103a357806334cbedc4146103c2575f5ffd5b80630b755adf1461027757806310b4ed81146102b3578063145750b5146102d957806316c38b3c146102f8575f5ffd5b36610273573415610271576040805134815247602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a25b005b5f5ffd5b348015610282575f5ffd5b50600e54610296906001600160a01b031681565b6040516001600160a01b0390911681526020015b60405180910390f35b3480156102be575f5ffd5b506102cb64e8d4a5100081565b6040519081526020016102aa565b3480156102e4575f5ffd5b506102716102f336600461173e565b610729565b348015610303575f5ffd5b50610271610312366004611755565b610841565b348015610322575f5ffd5b5061032b6108c2565b604080519889526020890197909752958701949094526060860192909252608085015260a084015260c08301526001600160a01b031660e0820152610100016102aa565b34801561037a575f5ffd5b506102cb600d5481565b34801561038f575f5ffd5b50600154610296906001600160a01b031681565b3480156103ae575f5ffd5b506102cb6103bd366004611792565b61093b565b3480156103cd575f5ffd5b506102cb6103dc366004611792565b6109ce565b3480156103ec575f5ffd5b506102cb60075481565b348015610401575f5ffd5b506102cb600c5481565b348015610416575f5ffd5b506102cb610a1b565b34801561042a575f5ffd5b506102cb61043936600461173e565b610a9b565b348015610449575f5ffd5b506102cb610ad7565b34801561045d575f5ffd5b5061027161046c3660046117bc565b610b04565b34801561047c575f5ffd5b5060015461049190600160a01b900460ff1681565b60405190151581526020016102aa565b3480156104ac575f5ffd5b506102cb60045481565b3480156104c1575f5ffd5b506102716104d03660046117d7565b610bcc565b610271610ce1565b3480156104e8575f5ffd5b506102716104f736600461173e565b610d6c565b348015610507575f5ffd5b506102cb60065481565b34801561051c575f5ffd5b506102cb60055481565b348015610531575f5ffd5b506102cb600a5481565b348015610546575f5ffd5b506102cb60095481565b34801561055b575f5ffd5b506102cb60085481565b348015610570575f5ffd5b505f54610296906001600160a01b031681565b34801561058e575f5ffd5b506001610491565b3480156105a1575f5ffd5b506102716105b03660046117f7565b610e2d565b3480156105c0575f5ffd5b506102cb60035481565b3480156105d5575f5ffd5b506102cb600160c01b81565b3480156105ec575f5ffd5b506102cb611019565b348015610600575f5ffd5b506102cb600a81565b348015610614575f5ffd5b506102cb6106233660046117bc565b600f6020525f908152604090205481565b34801561063f575f5ffd5b50610648611031565b604080519a8b5260208b0199909952978901969096526060880194909452608087019290925260a086015260c0850152151560e0840152610100830152610120820152610140016102aa565b34801561069f575f5ffd5b506102cb6106ae3660046117bc565b60106020525f908152604090205481565b3480156106ca575f5ffd5b506102716106d93660046117bc565b61108e565b3480156106e9575f5ffd5b506102cb600b5481565b3480156106fe575f5ffd5b5061027161070d3660046117d7565b611166565b34801561071d575f5ffd5b506102cb600160f41b81565b5f546001600160a01b031633148061074b57506001546001600160a01b031633145b61079c5760405162461bcd60e51b815260206004820152601c60248201527f54617461506f574d696e65723a206e6f7420617574686f72697a65640000000060448201526064015b60405180910390fd5b5f81116107eb5760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f20707269636500000000000000006044820152606401610793565b60078054908290557f9fbbe5acd1c50b583d57ac23e0f51487cc2b630bf30aa8b05ebe7897eac5de1c818361081e610a1b565b604080519384526020840192909252908201526060015b60405180910390a15050565b5f546001600160a01b0316331461086a5760405162461bcd60e51b815260040161079390611825565b60018054821515600160a01b0260ff60a01b199091161790556040517f31311016d7204faff81880133e3db244ae8a8b9ce15e83e2432258226d15f942906108b790831515815260200190565b60405180910390a150565b5f5f5f5f5f5f5f5f5f600454600a546108db9190611884565b90506003546108e8610ad7565b6108f0610a1b565b6006546007546004548690610906826001611897565b61091091906118aa565b600154969f50949d50929b509099509750955093506001600160a01b03169150509091929394959697565b5f60025460011461095e5760405162461bcd60e51b8152600401610793906118c1565b600280556001600160a01b0383166109b85760405162461bcd60e51b815260206004820152601e60248201527f54617461506f574d696e65723a207a65726f2062656e656669636961727900006044820152606401610793565b6109c283836112af565b60016002559392505050565b6008546040805160208101929092526001600160601b0319606085901b1690820152605481018290525f906074016040516020818303038152906040528051906020012090505b92915050565b5f47808203610a2b575f91505090565b5f610a34610ad7565b9050805f03610a45575f9250505090565b60065460075482911015610a8457600754600654610a6390846118aa565b610a6d9190611884565b905064e8d4a51000811015610a84575064e8d4a510005b828111610a915780610a93565b825b935050505090565b5f600254600114610abe5760405162461bcd60e51b8152600401610793906118c1565b60028055610acc33836112af565b600160025592915050565b5f5f600454600a54610ae99190611884565b905060408110610afa575f91505090565b600354901c919050565b5f546001600160a01b03163314610b2d5760405162461bcd60e51b815260040161079390611825565b6001600160a01b038116610b835760405162461bcd60e51b815260206004820152601960248201527f54617461506f574d696e65723a207a65726f206f7261636c65000000000000006044820152606401610793565b600180546001600160a01b0319166001600160a01b0383169081179091556040517fefe8ab924ca486283a79dc604baa67add51afb82af1db8ac386ebbba643cdffd905f90a250565b5f546001600160a01b03163314610bf55760405162461bcd60e51b815260040161079390611825565b5f8211610c445760405162461bcd60e51b815260206004820152601960248201527f54617461506f574d696e65723a207a65726f20726577617264000000000000006044820152606401610793565b6064811015610ca15760405162461bcd60e51b815260206004820152602360248201527f54617461506f574d696e65723a2068616c76696e67496e74657276616c203c2060448201526203130360ec1b6064820152608401610793565b6003829055600481905560408051838152602081018390527fcab7eeccebb46138c7a2931acb21e89b744ffa61a5c3fd91e91a686a5524c4f09101610835565b5f3411610d305760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f2076616c756500000000000000006044820152606401610793565b6040805134815247602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a2565b5f546001600160a01b03163314610d955760405162461bcd60e51b815260040161079390611825565b5f8111610def5760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a207a65726f207265666572656e636520707269604482015261636560f01b6064820152608401610793565b600680549082905560408051828152602081018490527f7e5961baff7a7b5bace8a83e065d799957d31ae289ea50d80ba7e14fba7c14609101610835565b5f546001600160a01b03163314610e565760405162461bcd60e51b815260040161079390611825565b600254600114610e785760405162461bcd60e51b8152600401610793906118c1565b600280556001600160a01b038116610ed25760405162461bcd60e51b815260206004820152601c60248201527f54617461506f574d696e65723a207a65726f20726563697069656e74000000006044820152606401610793565b47821115610f2d5760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a20696e73756666696369656e742062616c616e604482015261636560f01b6064820152608401610793565b806001600160a01b03167f8ac21b5a9be75583d9306c1e8e2a81d461e3b7daae305d62926d7baa9680d5c983604051610f6891815260200190565b60405180910390a25f816001600160a01b0316836040515f6040518083038185875af1925050503d805f8114610fb9576040519150601f19603f3d011682016040523d82523d5f602084013e610fbe565b606091505b505090508061100f5760405162461bcd60e51b815260206004820152601d60248201527f54617461506f574d696e65723a207769746864726177206661696c65640000006044820152606401610793565b5050600160025550565b5f600954600160f41b61102c9190611884565b905090565b5f5f5f5f5f5f5f5f5f5f600854600954611049610a1b565b600a54600b5447611058611019565b600160149054906101000a900460ff16600554600454995099509950995099509950995099509950995090919293949596979899565b5f546001600160a01b031633146110b75760405162461bcd60e51b815260040161079390611825565b6001600160a01b03811661110d5760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f206f776e657200000000000000006044820152606401610793565b5f80546040516001600160a01b03808516939216917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e091a35f80546001600160a01b0319166001600160a01b0392909216919091179055565b5f546001600160a01b0316331461118f5760405162461bcd60e51b815260040161079390611825565b600582101580156111a257506102588211155b6111fc5760405162461bcd60e51b815260206004820152602560248201527f54617461506f574d696e65723a20696e76616c696420746172676574426c6f636044820152646b54696d6560d81b6064820152608401610793565b600160c01b81101580156112145750600160f41b8111155b61126b5760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a20746172676574206f7574206f6620626f756e604482015261647360f01b6064820152608401610793565b6005829055600981905542600c5560408051838152602081018390527f48e08fe9b754efd05cd47cb6ab5d1dcee153852be7e8bdadce3f4b3d222aefe59101610835565b6001545f90600160a01b900460ff161561130b5760405162461bcd60e51b815260206004820152601b60248201527f54617461506f574d696e65723a206d696e696e672070617573656400000000006044820152606401610793565b5f611314610a1b565b90505f81116113655760405162461bcd60e51b815260206004820152601f60248201527f54617461506f574d696e65723a206d696e696e6720706f6f6c20656d707479006044820152606401610793565b60085460408051602080820193909352606087901b6001600160601b03191681830152605480820187905282518083039091018152607490910190915280519101206009548111156113f95760405162461bcd60e51b815260206004820152601f60248201527f54617461506f574d696e65723a20686173682061626f766520746172676574006044820152606401610793565b6001600a5f82825461140b9190611897565b9250508190555081600b5f8282546114239190611897565b90915550506001600160a01b0385165f908152600f60205260408120805460019290611450908490611897565b90915550506001600160a01b0385165f908152601060205260408120805484929061147c908490611897565b9091555050600e80546001600160a01b0319166001600160a01b03871617905542600d55600a80546114ae91906118f8565b5f036114bc576114bc611631565b806114c860014361190b565b600a5460405161150e9392409142918a90602001948552602085019390935260408401919091526060808401919091521b6001600160601b031916608082015260940190565b60408051601f198184030181528282528051602091820120600855600a546009548685529184018890529183018490526060830152906001600160a01b038716907f609add12bb464429c8b36f6869defd5a5f41bfb128554b72c40a775dee2bf8289060800160405180910390a35f856001600160a01b0316836040515f6040518083038185875af1925050503d805f81146115c5576040519150601f19603f3d011682016040523d82523d5f602084013e6115ca565b606091505b50509050806116275760405162461bcd60e51b8152602060048201526024808201527f54617461506f574d696e65723a20726577617264207472616e736665722066616044820152631a5b195960e21b6064820152608401610793565b5090949350505050565b5f600c5442611640919061190b565b90505f600554600a61165291906118aa565b9050600182101561166257600191505b61166d600482611884565b8210156116865761167f600482611884565b91506116a6565b6116918160046118aa565b8211156116a6576116a38160046118aa565b91505b6009545f826116b585846118aa565b6116bf9190611884565b9050600160c01b8110156116d85750600160c01b6116eb565b600160f41b8111156116eb5750600160f41b5b600981905542600c55600a5460408051848152602081018490529081018690527f693ece4e350392cfc16f35838f2e8c109e64f763f4b793dd1874e57c96cdb6439060600160405180910390a250505050565b5f6020828403121561174e575f5ffd5b5035919050565b5f60208284031215611765575f5ffd5b81358015158114611774575f5ffd5b9392505050565b6001600160a01b038116811461178f575f5ffd5b50565b5f5f604083850312156117a3575f5ffd5b82356117ae8161177b565b946020939093013593505050565b5f602082840312156117cc575f5ffd5b81356117748161177b565b5f5f604083850312156117e8575f5ffd5b50508035926020909101359150565b5f5f60408385031215611808575f5ffd5b82359150602083013561181a8161177b565b809150509250929050565b60208082526017908201527f54617461506f574d696e65723a206e6f74206f776e6572000000000000000000604082015260600190565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f826118925761189261185c565b500490565b80820180821115610a1557610a15611870565b8082028115828204841417610a1557610a15611870565b6020808252601c908201527f54617461506f574d696e65723a207265656e7472616e742063616c6c00000000604082015260600190565b5f826119065761190661185c565b500690565b81810381811115610a1557610a1561187056fea2646970667358221220a997144bc43f1f222fdc7639154821371e03068191401236580112168540c8b764736f6c63430008260033";
