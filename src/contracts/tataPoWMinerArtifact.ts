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
      }
    ],
    "stateMutability": "payable",
    "type": "constructor"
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

export const TATA_POW_MINER_BYTECODE = '0x60806040526001805560405161135e38038061135e83398101604081905261002691610278565b5f841161007a5760405162461bcd60e51b815260206004820152601960248201527f54617461506f574d696e65723a207a65726f207265776172640000000000000060448201526064015b60405180910390fd5b60648310156100d75760405162461bcd60e51b815260206004820152602360248201527f54617461506f574d696e65723a2068616c76696e67496e74657276616c203c2060448201526203130360ec1b6064820152608401610071565b600582101580156100ea57506102588211155b6101445760405162461bcd60e51b815260206004820152602560248201527f54617461506f574d696e65723a20696e76616c696420746172676574426c6f636044820152646b54696d6560d81b6064820152608401610071565b600160c01b811015801561015c5750600160f41b8111155b6101b35760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a20746172676574206f7574206f6620626f756e604482015261647360f01b6064820152608401610071565b5f80546001600160a01b031916331790556002849055600383905560048290556006819055426009556101e76001436102ab565b60408051914060208301526001600160601b03193060601b169082015246605482015242607482015260940160408051601f198184030181529190528051602090910120600555341561026f576040805134808252602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a25b505050506102d0565b5f5f5f5f6080858703121561028b575f5ffd5b505082516020840151604085015160609095015191969095509092509050565b818103818111156102ca57634e487b7160e01b5f52601160045260245ffd5b92915050565b611081806102dd5f395ff3fe60806040526004361061017e575f3560e01c80638ae0368b116100cd578063b730427211610087578063e6f5554911610062578063e6f555491461046b578063f2fde38b14610496578063f49bf0f0146104b5578063f7ba2c0d146104ca575f5ffd5b8063b7304272146103cc578063bd6417f5146103e0578063c9186ddc1461040b575f5ffd5b80638ae0368b1461033a5780638da5cb5b1461034f5780639fd71b101461036d578063abee967c1461038c578063b640a95d146103a1578063b6baffe3146103b8575f5ffd5b80634d4748981161013857806370f37d271161011357806370f37d27146102f35780637d8edf91146102fb578063829965cc146103105780638a769d3514610325575f5ffd5b80634d474898146102905780635c975abb146102af5780636a47aa06146102de575f5ffd5b80630b755adf146101ca57806316c38b3c146102065780632487c1c01461022557806334cbedc41461024857806345a2e57f14610267578063490203a71461027c575f5ffd5b366101c65734156101c4576040805134815247602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a25b005b5f5ffd5b3480156101d5575f5ffd5b50600b546101e9906001600160a01b031681565b6040516001600160a01b0390911681526020015b60405180910390f35b348015610211575f5ffd5b506101c4610220366004610ec2565b6104e1565b348015610230575f5ffd5b5061023a600a5481565b6040519081526020016101fd565b348015610253575f5ffd5b5061023a610262366004610eff565b61056a565b348015610272575f5ffd5b5061023a60095481565b348015610287575f5ffd5b5061023a6105b7565b34801561029b575f5ffd5b5061023a6102aa366004610f29565b610617565b3480156102ba575f5ffd5b505f546102ce90600160a01b900460ff1681565b60405190151581526020016101fd565b3480156102e9575f5ffd5b5061023a60035481565b6101c46109c2565b348015610306575f5ffd5b5061023a60045481565b34801561031b575f5ffd5b5061023a60075481565b348015610330575f5ffd5b5061023a60065481565b348015610345575f5ffd5b5061023a60055481565b34801561035a575f5ffd5b505f546101e9906001600160a01b031681565b348015610378575f5ffd5b506101c4610387366004610f40565b610a4d565b348015610397575f5ffd5b5061023a60025481565b3480156103ac575f5ffd5b5061023a600160c01b81565b3480156103c3575f5ffd5b5061023a610c69565b3480156103d7575f5ffd5b5061023a600a81565b3480156103eb575f5ffd5b5061023a6103fa366004610f6e565b600c6020525f908152604090205481565b348015610416575f5ffd5b5061041f610c81565b604080519a8b5260208b0199909952978901969096526060880194909452608087019290925260a086015260c0850152151560e0840152610100830152610120820152610140016101fd565b348015610476575f5ffd5b5061023a610485366004610f6e565b600d6020525f908152604090205481565b3480156104a1575f5ffd5b506101c46104b0366004610f6e565b610cdd565b3480156104c0575f5ffd5b5061023a60085481565b3480156104d5575f5ffd5b5061023a600160f41b81565b5f546001600160a01b031633146105135760405162461bcd60e51b815260040161050a90610f89565b60405180910390fd5b5f8054821515600160a01b0260ff60a01b199091161790556040517f31311016d7204faff81880133e3db244ae8a8b9ce15e83e2432258226d15f9429061055f90831515815260200190565b60405180910390a150565b6005546040805160208101929092526001600160601b0319606085901b1690820152605481018290525f906074016040516020818303038152906040528051906020012090505b92915050565b5f478082036105c7575f91505090565b5f6003546007546105d89190610fe8565b9050604081106105ea575f9250505090565b600254811c5f819003610600575f935050505090565b82811161060d578061060f565b825b935050505090565b5f60015460011461066a5760405162461bcd60e51b815260206004820152601c60248201527f54617461506f574d696e65723a207265656e7472616e742063616c6c00000000604482015260640161050a565b60026001555f54600160a01b900460ff16156106c85760405162461bcd60e51b815260206004820152601b60248201527f54617461506f574d696e65723a206d696e696e67207061757365640000000000604482015260640161050a565b5f6106d16105b7565b90505f81116107225760405162461bcd60e51b815260206004820152601f60248201527f54617461506f574d696e65723a206d696e696e6720706f6f6c20656d70747900604482015260640161050a565b600554604080516020808201939093523360601b6001600160601b03191681830152605480820187905282518083039091018152607490910190915280519101206006548111156107b55760405162461bcd60e51b815260206004820152601f60248201527f54617461506f574d696e65723a20686173682061626f76652074617267657400604482015260640161050a565b600160075f8282546107c79190610ffb565b925050819055508160085f8282546107df9190610ffb565b9091555050335f908152600c60205260408120805460019290610803908490610ffb565b9091555050335f908152600d602052604081208054849290610826908490610ffb565b9091555050600b80546001600160a01b0319163317905542600a908155600754610850919061100e565b5f0361085e5761085e610db5565b8061086a600143611021565b6007546040516108b09392409142913390602001948552602085019390935260408401919091526060808401919091521b6001600160601b031916608082015260940190565b60408051808303601f19018152828252805160209182012060055560075460065486855291840188905291830184905260608301529033907f609add12bb464429c8b36f6869defd5a5f41bfb128554b72c40a775dee2bf8289060800160405180910390a36040515f90339084908381818185875af1925050503d805f8114610954576040519150601f19603f3d011682016040523d82523d5f602084013e610959565b606091505b50509050806109b65760405162461bcd60e51b8152602060048201526024808201527f54617461506f574d696e65723a20726577617264207472616e736665722066616044820152631a5b195960e21b606482015260840161050a565b50506001805592915050565b5f3411610a115760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f2076616c75650000000000000000604482015260640161050a565b6040805134815247602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a2565b5f546001600160a01b03163314610a765760405162461bcd60e51b815260040161050a90610f89565b600154600114610ac85760405162461bcd60e51b815260206004820152601c60248201527f54617461506f574d696e65723a207265656e7472616e742063616c6c00000000604482015260640161050a565b60026001556001600160a01b038116610b235760405162461bcd60e51b815260206004820152601c60248201527f54617461506f574d696e65723a207a65726f20726563697069656e7400000000604482015260640161050a565b47821115610b7e5760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a20696e73756666696369656e742062616c616e604482015261636560f01b606482015260840161050a565b806001600160a01b03167f8ac21b5a9be75583d9306c1e8e2a81d461e3b7daae305d62926d7baa9680d5c983604051610bb991815260200190565b60405180910390a25f816001600160a01b0316836040515f6040518083038185875af1925050503d805f8114610c0a576040519150601f19603f3d011682016040523d82523d5f602084013e610c0f565b606091505b5050905080610c605760405162461bcd60e51b815260206004820152601d60248201527f54617461506f574d696e65723a207769746864726177206661696c6564000000604482015260640161050a565b50506001805550565b5f600654600160f41b610c7c9190610fe8565b905090565b5f5f5f5f5f5f5f5f5f5f600554600654610c996105b7565b60075460085447610ca8610c69565b5f60149054906101000a900460ff16600454600354995099509950995099509950995099509950995090919293949596979899565b5f546001600160a01b03163314610d065760405162461bcd60e51b815260040161050a90610f89565b6001600160a01b038116610d5c5760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f206f776e65720000000000000000604482015260640161050a565b5f80546040516001600160a01b03808516939216917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e091a35f80546001600160a01b0319166001600160a01b0392909216919091179055565b5f60095442610dc49190611021565b90505f600454600a610dd69190611034565b90506001821015610de657600191505b610df1600482610fe8565b821015610e0a57610e03600482610fe8565b9150610e2a565b610e15816004611034565b821115610e2a57610e27816004611034565b91505b6006545f82610e398584611034565b610e439190610fe8565b9050600160c01b811015610e5c5750600160c01b610e6f565b600160f41b811115610e6f5750600160f41b5b60068190554260095560075460408051848152602081018490529081018690527f693ece4e350392cfc16f35838f2e8c109e64f763f4b793dd1874e57c96cdb6439060600160405180910390a250505050565b5f60208284031215610ed2575f5ffd5b81358015158114610ee1575f5ffd5b9392505050565b6001600160a01b0381168114610efc575f5ffd5b50565b5f5f60408385031215610f10575f5ffd5b8235610f1b81610ee8565b946020939093013593505050565b5f60208284031215610f39575f5ffd5b5035919050565b5f5f60408385031215610f51575f5ffd5b823591506020830135610f6381610ee8565b809150509250929050565b5f60208284031215610f7e575f5ffd5b8135610ee181610ee8565b60208082526017908201527f54617461506f574d696e65723a206e6f74206f776e6572000000000000000000604082015260600190565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f82610ff657610ff6610fc0565b500490565b808201808211156105b1576105b1610fd4565b5f8261101c5761101c610fc0565b500690565b818103818111156105b1576105b1610fd4565b80820281158282048414176105b1576105b1610fd456fea2646970667358221220d88267843cf466ddfe10ef7c454eb2df1da596adedf846a6f91759270a2282a664736f6c63430008260033';
