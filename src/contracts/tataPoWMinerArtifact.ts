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

export const TATA_POW_MINER_BYTECODE = "0x608060405260016002556040516118d33803806118d3833981016040819052610027916102ed565b5f851161007b5760405162461bcd60e51b815260206004820152601960248201527f54617461506f574d696e65723a207a65726f207265776172640000000000000060448201526064015b60405180910390fd5b60648410156100d85760405162461bcd60e51b815260206004820152602360248201527f54617461506f574d696e65723a2068616c76696e67496e74657276616c203c2060448201526203130360ec1b6064820152608401610072565b600583101580156100eb57506102588311155b6101455760405162461bcd60e51b815260206004820152602560248201527f54617461506f574d696e65723a20696e76616c696420746172676574426c6f636044820152646b54696d6560d81b6064820152608401610072565b600160c01b821015801561015d5750600160f41b8211155b6101b45760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a20746172676574206f7574206f6620626f756e604482015261647360f01b6064820152608401610072565b5f811161020e5760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a207a65726f207265666572656e636520707269604482015261636560f01b6064820152608401610072565b5f8054336001600160a01b0319918216811790925560018054909116909117815560038690556004859055600584905560098390556006829055600782905542600c5561025b9043610329565b60408051914060208301526001600160601b03193060601b169082015246605482015242607482015260940160408051601f19818403018152919052805160209091012060085534156102e3576040805134808252602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a25b505050505061034e565b5f5f5f5f5f60a08688031215610301575f5ffd5b5050835160208501516040860151606087015160809097015192989197509594509092509050565b8181038181111561034857634e487b7160e01b5f52601160045260245ffd5b92915050565b6115788061035b5f395ff3fe6080604052600436106101ff575f3560e01c806370f37d2711610113578063b640a95d1161009d578063c9186ddc1161006d578063c9186ddc146105b7578063e6f5554914610617578063f2fde38b14610642578063f49bf0f014610661578063f7ba2c0d14610676575f5ffd5b8063b640a95d1461054d578063b6baffe314610564578063b730427214610578578063bd6417f51461058c575f5ffd5b80638a769d35116100e35780638a769d35146104d15780638ae0368b146104e65780638da5cb5b146104fb5780639fd71b1014610519578063abee967c14610538575f5ffd5b806370f37d271461048a5780637cbe3d34146104925780637d8edf91146104a7578063829965cc146104bc575f5ffd5b806334cbedc4116101945780634d474898116101645780634d474898146103f357806351b5aadb14610412578063530e784f146104265780635c975abb146104455780636a47aa0614610475575f5ffd5b806334cbedc414610396578063402071eb146103b557806345a2e57f146103ca578063490203a7146103df575f5ffd5b80631f0589c1116101cf5780631f0589c1146102eb5780632487c1c0146103435780632630c12f1461035857806330d6a97514610377575f5ffd5b80630b755adf1461024b57806310b4ed8114610287578063145750b5146102ad57806316c38b3c146102cc575f5ffd5b36610247573415610245576040805134815247602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a25b005b5f5ffd5b348015610256575f5ffd5b50600e5461026a906001600160a01b031681565b6040516001600160a01b0390911681526020015b60405180910390f35b348015610292575f5ffd5b5061029f64e8d4a5100081565b60405190815260200161027e565b3480156102b8575f5ffd5b506102456102c7366004611382565b61068d565b3480156102d7575f5ffd5b506102456102e6366004611399565b6107a4565b3480156102f6575f5ffd5b506102ff610825565b604080519889526020890197909752958701949094526060860192909252608085015260a084015260c08301526001600160a01b031660e08201526101000161027e565b34801561034e575f5ffd5b5061029f600d5481565b348015610363575f5ffd5b5060015461026a906001600160a01b031681565b348015610382575f5ffd5b5061029f6103913660046113d6565b61089e565b3480156103a1575f5ffd5b5061029f6103b03660046113d6565b610931565b3480156103c0575f5ffd5b5061029f60075481565b3480156103d5575f5ffd5b5061029f600c5481565b3480156103ea575f5ffd5b5061029f61097e565b3480156103fe575f5ffd5b5061029f61040d366004611382565b6109fe565b34801561041d575f5ffd5b5061029f610a3a565b348015610431575f5ffd5b50610245610440366004611400565b610a67565b348015610450575f5ffd5b5060015461046590600160a01b900460ff1681565b604051901515815260200161027e565b348015610480575f5ffd5b5061029f60045481565b610245610b2f565b34801561049d575f5ffd5b5061029f60065481565b3480156104b2575f5ffd5b5061029f60055481565b3480156104c7575f5ffd5b5061029f600a5481565b3480156104dc575f5ffd5b5061029f60095481565b3480156104f1575f5ffd5b5061029f60085481565b348015610506575f5ffd5b505f5461026a906001600160a01b031681565b348015610524575f5ffd5b5061024561053336600461141b565b610bba565b348015610543575f5ffd5b5061029f60035481565b348015610558575f5ffd5b5061029f600160c01b81565b34801561056f575f5ffd5b5061029f610da6565b348015610583575f5ffd5b5061029f600a81565b348015610597575f5ffd5b5061029f6105a6366004611400565b600f6020525f908152604090205481565b3480156105c2575f5ffd5b506105cb610dbe565b604080519a8b5260208b0199909952978901969096526060880194909452608087019290925260a086015260c0850152151560e08401526101008301526101208201526101400161027e565b348015610622575f5ffd5b5061029f610631366004611400565b60106020525f908152604090205481565b34801561064d575f5ffd5b5061024561065c366004611400565b610e1b565b34801561066c575f5ffd5b5061029f600b5481565b348015610681575f5ffd5b5061029f600160f41b81565b5f546001600160a01b03163314806106af57506001546001600160a01b031633145b6107005760405162461bcd60e51b815260206004820152601c60248201527f54617461506f574d696e65723a206e6f7420617574686f72697a65640000000060448201526064015b60405180910390fd5b5f811161074f5760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f207072696365000000000000000060448201526064016106f7565b60078054908290557f9fbbe5acd1c50b583d57ac23e0f51487cc2b630bf30aa8b05ebe7897eac5de1c818361078261097e565b6040805193845260208401929092529082015260600160405180910390a15050565b5f546001600160a01b031633146107cd5760405162461bcd60e51b81526004016106f790611449565b60018054821515600160a01b0260ff60a01b199091161790556040517f31311016d7204faff81880133e3db244ae8a8b9ce15e83e2432258226d15f9429061081a90831515815260200190565b60405180910390a150565b5f5f5f5f5f5f5f5f5f600454600a5461083e91906114a8565b905060035461084b610a3a565b61085361097e565b60065460075460045486906108698260016114bb565b61087391906114ce565b600154969f50949d50929b509099509750955093506001600160a01b03169150509091929394959697565b5f6002546001146108c15760405162461bcd60e51b81526004016106f7906114e5565b600280556001600160a01b03831661091b5760405162461bcd60e51b815260206004820152601e60248201527f54617461506f574d696e65723a207a65726f2062656e6566696369617279000060448201526064016106f7565b6109258383610ef3565b60016002559392505050565b6008546040805160208101929092526001600160601b0319606085901b1690820152605481018290525f906074016040516020818303038152906040528051906020012090505b92915050565b5f4780820361098e575f91505090565b5f610997610a3a565b9050805f036109a8575f9250505090565b600654600754829110156109e7576007546006546109c690846114ce565b6109d091906114a8565b905064e8d4a510008110156109e7575064e8d4a510005b8281116109f457806109f6565b825b935050505090565b5f600254600114610a215760405162461bcd60e51b81526004016106f7906114e5565b60028055610a2f3383610ef3565b600160025592915050565b5f5f600454600a54610a4c91906114a8565b905060408110610a5d575f91505090565b600354901c919050565b5f546001600160a01b03163314610a905760405162461bcd60e51b81526004016106f790611449565b6001600160a01b038116610ae65760405162461bcd60e51b815260206004820152601960248201527f54617461506f574d696e65723a207a65726f206f7261636c650000000000000060448201526064016106f7565b600180546001600160a01b0319166001600160a01b0383169081179091556040517fefe8ab924ca486283a79dc604baa67add51afb82af1db8ac386ebbba643cdffd905f90a250565b5f3411610b7e5760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f2076616c7565000000000000000060448201526064016106f7565b6040805134815247602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a2565b5f546001600160a01b03163314610be35760405162461bcd60e51b81526004016106f790611449565b600254600114610c055760405162461bcd60e51b81526004016106f7906114e5565b600280556001600160a01b038116610c5f5760405162461bcd60e51b815260206004820152601c60248201527f54617461506f574d696e65723a207a65726f20726563697069656e740000000060448201526064016106f7565b47821115610cba5760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a20696e73756666696369656e742062616c616e604482015261636560f01b60648201526084016106f7565b806001600160a01b03167f8ac21b5a9be75583d9306c1e8e2a81d461e3b7daae305d62926d7baa9680d5c983604051610cf591815260200190565b60405180910390a25f816001600160a01b0316836040515f6040518083038185875af1925050503d805f8114610d46576040519150601f19603f3d011682016040523d82523d5f602084013e610d4b565b606091505b5050905080610d9c5760405162461bcd60e51b815260206004820152601d60248201527f54617461506f574d696e65723a207769746864726177206661696c656400000060448201526064016106f7565b5050600160025550565b5f600954600160f41b610db991906114a8565b905090565b5f5f5f5f5f5f5f5f5f5f600854600954610dd661097e565b600a54600b5447610de5610da6565b600160149054906101000a900460ff16600554600454995099509950995099509950995099509950995090919293949596979899565b5f546001600160a01b03163314610e445760405162461bcd60e51b81526004016106f790611449565b6001600160a01b038116610e9a5760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f206f776e6572000000000000000060448201526064016106f7565b5f80546040516001600160a01b03808516939216917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e091a35f80546001600160a01b0319166001600160a01b0392909216919091179055565b6001545f90600160a01b900460ff1615610f4f5760405162461bcd60e51b815260206004820152601b60248201527f54617461506f574d696e65723a206d696e696e6720706175736564000000000060448201526064016106f7565b5f610f5861097e565b90505f8111610fa95760405162461bcd60e51b815260206004820152601f60248201527f54617461506f574d696e65723a206d696e696e6720706f6f6c20656d7074790060448201526064016106f7565b60085460408051602080820193909352606087901b6001600160601b031916818301526054808201879052825180830390910181526074909101909152805191012060095481111561103d5760405162461bcd60e51b815260206004820152601f60248201527f54617461506f574d696e65723a20686173682061626f7665207461726765740060448201526064016106f7565b6001600a5f82825461104f91906114bb565b9250508190555081600b5f82825461106791906114bb565b90915550506001600160a01b0385165f908152600f602052604081208054600192906110949084906114bb565b90915550506001600160a01b0385165f90815260106020526040812080548492906110c09084906114bb565b9091555050600e80546001600160a01b0319166001600160a01b03871617905542600d55600a80546110f2919061151c565b5f0361110057611100611275565b8061110c60014361152f565b600a546040516111529392409142918a90602001948552602085019390935260408401919091526060808401919091521b6001600160601b031916608082015260940190565b60408051601f198184030181528282528051602091820120600855600a546009548685529184018890529183018490526060830152906001600160a01b038716907f609add12bb464429c8b36f6869defd5a5f41bfb128554b72c40a775dee2bf8289060800160405180910390a35f856001600160a01b0316836040515f6040518083038185875af1925050503d805f8114611209576040519150601f19603f3d011682016040523d82523d5f602084013e61120e565b606091505b505090508061126b5760405162461bcd60e51b8152602060048201526024808201527f54617461506f574d696e65723a20726577617264207472616e736665722066616044820152631a5b195960e21b60648201526084016106f7565b5090949350505050565b5f600c5442611284919061152f565b90505f600554600a61129691906114ce565b905060018210156112a657600191505b6112b16004826114a8565b8210156112ca576112c36004826114a8565b91506112ea565b6112d58160046114ce565b8211156112ea576112e78160046114ce565b91505b6009545f826112f985846114ce565b61130391906114a8565b9050600160c01b81101561131c5750600160c01b61132f565b600160f41b81111561132f5750600160f41b5b600981905542600c55600a5460408051848152602081018490529081018690527f693ece4e350392cfc16f35838f2e8c109e64f763f4b793dd1874e57c96cdb6439060600160405180910390a250505050565b5f60208284031215611392575f5ffd5b5035919050565b5f602082840312156113a9575f5ffd5b813580151581146113b8575f5ffd5b9392505050565b6001600160a01b03811681146113d3575f5ffd5b50565b5f5f604083850312156113e7575f5ffd5b82356113f2816113bf565b946020939093013593505050565b5f60208284031215611410575f5ffd5b81356113b8816113bf565b5f5f6040838503121561142c575f5ffd5b82359150602083013561143e816113bf565b809150509250929050565b60208082526017908201527f54617461506f574d696e65723a206e6f74206f776e6572000000000000000000604082015260600190565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f826114b6576114b6611480565b500490565b8082018082111561097857610978611494565b808202811582820484141761097857610978611494565b6020808252601c908201527f54617461506f574d696e65723a207265656e7472616e742063616c6c00000000604082015260600190565b5f8261152a5761152a611480565b500690565b818103818111156109785761097861149456fea26469706673582212207d50088fde8afcc96a71c02cb6e08bde14482218406d931296f31cfef50f222764736f6c63430008260033";
