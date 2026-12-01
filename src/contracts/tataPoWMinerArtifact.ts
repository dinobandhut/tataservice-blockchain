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

export const TATA_POW_MINER_BYTECODE = '0x60806040526001805560405161144338038061144383398101604081905261002691610278565b5f841161007a5760405162461bcd60e51b815260206004820152601960248201527f54617461506f574d696e65723a207a65726f207265776172640000000000000060448201526064015b60405180910390fd5b60648310156100d75760405162461bcd60e51b815260206004820152602360248201527f54617461506f574d696e65723a2068616c76696e67496e74657276616c203c2060448201526203130360ec1b6064820152608401610071565b600582101580156100ea57506102588211155b6101445760405162461bcd60e51b815260206004820152602560248201527f54617461506f574d696e65723a20696e76616c696420746172676574426c6f636044820152646b54696d6560d81b6064820152608401610071565b600160c01b811015801561015c5750600160f41b8111155b6101b35760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a20746172676574206f7574206f6620626f756e604482015261647360f01b6064820152608401610071565b5f80546001600160a01b031916331790556002849055600383905560048290556006819055426009556101e76001436102ab565b60408051914060208301526001600160601b03193060601b169082015246605482015242607482015260940160408051601f198184030181529190528051602090910120600555341561026f576040805134808252602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a25b505050506102d0565b5f5f5f5f6080858703121561028b575f5ffd5b505082516020840151604085015160609095015191969095509092509050565b818103818111156102ca57634e487b7160e01b5f52601160045260245ffd5b92915050565b611166806102dd5f395ff3fe608060405260043610610198575f3560e01c80638a769d35116100e7578063b730427211610087578063e6f5554911610062578063e6f55549146104a4578063f2fde38b146104cf578063f49bf0f0146104ee578063f7ba2c0d14610503575f5ffd5b8063b730427214610405578063bd6417f514610419578063c9186ddc14610444575f5ffd5b80639fd71b10116100c25780639fd71b10146103a6578063abee967c146103c5578063b640a95d146103da578063b6baffe3146103f1575f5ffd5b80638a769d351461035e5780638ae0368b146103735780638da5cb5b14610388575f5ffd5b8063490203a7116101525780636a47aa061161012d5780636a47aa061461031757806370f37d271461032c5780637d8edf9114610334578063829965cc14610349575f5ffd5b8063490203a7146102b55780634d474898146102c95780635c975abb146102e8575f5ffd5b80630b755adf146101e457806316c38b3c146102205780632487c1c01461023f57806330d6a9751461026257806334cbedc41461028157806345a2e57f146102a0575f5ffd5b366101e05734156101de576040805134815247602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a25b005b5f5ffd5b3480156101ef575f5ffd5b50600b54610203906001600160a01b031681565b6040516001600160a01b0390911681526020015b60405180910390f35b34801561022b575f5ffd5b506101de61023a366004610f70565b61051a565b34801561024a575f5ffd5b50610254600a5481565b604051908152602001610217565b34801561026d575f5ffd5b5061025461027c366004610fad565b6105a3565b34801561028c575f5ffd5b5061025461029b366004610fad565b610636565b3480156102ab575f5ffd5b5061025460095481565b3480156102c0575f5ffd5b50610254610683565b3480156102d4575f5ffd5b506102546102e3366004610fd7565b6106e3565b3480156102f3575f5ffd5b505f5461030790600160a01b900460ff1681565b6040519015158152602001610217565b348015610322575f5ffd5b5061025460035481565b6101de61071f565b34801561033f575f5ffd5b5061025460045481565b348015610354575f5ffd5b5061025460075481565b348015610369575f5ffd5b5061025460065481565b34801561037e575f5ffd5b5061025460055481565b348015610393575f5ffd5b505f54610203906001600160a01b031681565b3480156103b1575f5ffd5b506101de6103c0366004610fee565b6107aa565b3480156103d0575f5ffd5b5061025460025481565b3480156103e5575f5ffd5b50610254600160c01b81565b3480156103fc575f5ffd5b50610254610996565b348015610410575f5ffd5b50610254600a81565b348015610424575f5ffd5b5061025461043336600461101c565b600c6020525f908152604090205481565b34801561044f575f5ffd5b506104586109ae565b604080519a8b5260208b0199909952978901969096526060880194909452608087019290925260a086015260c0850152151560e084015261010083015261012082015261014001610217565b3480156104af575f5ffd5b506102546104be36600461101c565b600d6020525f908152604090205481565b3480156104da575f5ffd5b506101de6104e936600461101c565b610a0a565b3480156104f9575f5ffd5b5061025460085481565b34801561050e575f5ffd5b50610254600160f41b81565b5f546001600160a01b0316331461054c5760405162461bcd60e51b815260040161054390611037565b60405180910390fd5b5f8054821515600160a01b0260ff60a01b199091161790556040517f31311016d7204faff81880133e3db244ae8a8b9ce15e83e2432258226d15f9429061059890831515815260200190565b60405180910390a150565b5f6001546001146105c65760405162461bcd60e51b81526004016105439061106e565b60026001556001600160a01b0383166106215760405162461bcd60e51b815260206004820152601e60248201527f54617461506f574d696e65723a207a65726f2062656e656669636961727900006044820152606401610543565b61062b8383610ae2565b600180559392505050565b6005546040805160208101929092526001600160601b0319606085901b1690820152605481018290525f906074016040516020818303038152906040528051906020012090505b92915050565b5f47808203610693575f91505090565b5f6003546007546106a491906110cd565b9050604081106106b6575f9250505090565b600254811c5f8190036106cc575f935050505090565b8281116106d957806106db565b825b935050505090565b5f6001546001146107065760405162461bcd60e51b81526004016105439061106e565b60026001556107153383610ae2565b6001805592915050565b5f341161076e5760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f2076616c756500000000000000006044820152606401610543565b6040805134815247602082015233917fce66f10ae4269ec7bfd83e4659aed202bd4efb93d241bae453642969c2f079d3910160405180910390a2565b5f546001600160a01b031633146107d35760405162461bcd60e51b815260040161054390611037565b6001546001146107f55760405162461bcd60e51b81526004016105439061106e565b60026001556001600160a01b0381166108505760405162461bcd60e51b815260206004820152601c60248201527f54617461506f574d696e65723a207a65726f20726563697069656e74000000006044820152606401610543565b478211156108ab5760405162461bcd60e51b815260206004820152602260248201527f54617461506f574d696e65723a20696e73756666696369656e742062616c616e604482015261636560f01b6064820152608401610543565b806001600160a01b03167f8ac21b5a9be75583d9306c1e8e2a81d461e3b7daae305d62926d7baa9680d5c9836040516108e691815260200190565b60405180910390a25f816001600160a01b0316836040515f6040518083038185875af1925050503d805f8114610937576040519150601f19603f3d011682016040523d82523d5f602084013e61093c565b606091505b505090508061098d5760405162461bcd60e51b815260206004820152601d60248201527f54617461506f574d696e65723a207769746864726177206661696c65640000006044820152606401610543565b50506001805550565b5f600654600160f41b6109a991906110cd565b905090565b5f5f5f5f5f5f5f5f5f5f6005546006546109c6610683565b600754600854476109d5610996565b5f60149054906101000a900460ff16600454600354995099509950995099509950995099509950995090919293949596979899565b5f546001600160a01b03163314610a335760405162461bcd60e51b815260040161054390611037565b6001600160a01b038116610a895760405162461bcd60e51b815260206004820152601860248201527f54617461506f574d696e65723a207a65726f206f776e657200000000000000006044820152606401610543565b5f80546040516001600160a01b03808516939216917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e091a35f80546001600160a01b0319166001600160a01b0392909216919091179055565b5f8054600160a01b900460ff1615610b3c5760405162461bcd60e51b815260206004820152601b60248201527f54617461506f574d696e65723a206d696e696e672070617573656400000000006044820152606401610543565b5f610b45610683565b90505f8111610b965760405162461bcd60e51b815260206004820152601f60248201527f54617461506f574d696e65723a206d696e696e6720706f6f6c20656d707479006044820152606401610543565b60055460408051602080820193909352606087901b6001600160601b0319168183015260548082018790528251808303909101815260749091019091528051910120600654811115610c2a5760405162461bcd60e51b815260206004820152601f60248201527f54617461506f574d696e65723a20686173682061626f766520746172676574006044820152606401610543565b600160075f828254610c3c91906110e0565b925050819055508160085f828254610c5491906110e0565b90915550506001600160a01b0385165f908152600c60205260408120805460019290610c819084906110e0565b90915550506001600160a01b0385165f908152600d602052604081208054849290610cad9084906110e0565b9091555050600b80546001600160a01b0319166001600160a01b03871617905542600a908155600754610ce091906110f3565b5f03610cee57610cee610e63565b80610cfa600143611106565b600754604051610d409392409142918a90602001948552602085019390935260408401919091526060808401919091521b6001600160601b031916608082015260940190565b60408051601f1981840301815282825280516020918201206005556007546006548685529184018890529183018490526060830152906001600160a01b038716907f609add12bb464429c8b36f6869defd5a5f41bfb128554b72c40a775dee2bf8289060800160405180910390a35f856001600160a01b0316836040515f6040518083038185875af1925050503d805f8114610df7576040519150601f19603f3d011682016040523d82523d5f602084013e610dfc565b606091505b5050905080610e595760405162461bcd60e51b8152602060048201526024808201527f54617461506f574d696e65723a20726577617264207472616e736665722066616044820152631a5b195960e21b6064820152608401610543565b5090949350505050565b5f60095442610e729190611106565b90505f600454600a610e849190611119565b90506001821015610e9457600191505b610e9f6004826110cd565b821015610eb857610eb16004826110cd565b9150610ed8565b610ec3816004611119565b821115610ed857610ed5816004611119565b91505b6006545f82610ee78584611119565b610ef191906110cd565b9050600160c01b811015610f0a5750600160c01b610f1d565b600160f41b811115610f1d5750600160f41b5b60068190554260095560075460408051848152602081018490529081018690527f693ece4e350392cfc16f35838f2e8c109e64f763f4b793dd1874e57c96cdb6439060600160405180910390a250505050565b5f60208284031215610f80575f5ffd5b81358015158114610f8f575f5ffd5b9392505050565b6001600160a01b0381168114610faa575f5ffd5b50565b5f5f60408385031215610fbe575f5ffd5b8235610fc981610f96565b946020939093013593505050565b5f60208284031215610fe7575f5ffd5b5035919050565b5f5f60408385031215610fff575f5ffd5b82359150602083013561101181610f96565b809150509250929050565b5f6020828403121561102c575f5ffd5b8135610f8f81610f96565b60208082526017908201527f54617461506f574d696e65723a206e6f74206f776e6572000000000000000000604082015260600190565b6020808252601c908201527f54617461506f574d696e65723a207265656e7472616e742063616c6c00000000604082015260600190565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f826110db576110db6110a5565b500490565b8082018082111561067d5761067d6110b9565b5f82611101576111016110a5565b500690565b8181038181111561067d5761067d6110b9565b808202811582820484141761067d5761067d6110b956fea2646970667358221220746467493a5f8246ead44475f8de6c5003b7441776988e41cdbcbdfecd07193564736f6c63430008260033';
