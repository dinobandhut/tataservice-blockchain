import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrowserProvider,
  Contract,
  ContractFactory,
  JsonRpcProvider,
  formatEther,
  getAddress,
  isAddress,
  parseEther,
  solidityPackedKeccak256,
} from 'ethers';
import {
  Check,
  Copy,
  Cpu,
  Flame,
  Network,
  Pause,
  Pickaxe,
  Play,
  PlusCircle,
  RefreshCw,
  Rocket,
  Share2,
  Terminal,
  Wallet,
} from 'lucide-react';
import { TATA_CHAIN_CONFIG, getSavedMinerAddress, saveMinerAddress } from '../config/chain';
import { TATA_POW_MINER_ABI, TATA_POW_MINER_BYTECODE } from '../contracts/tataPoWMinerArtifact';
import { EthereumProvider } from '../hooks/useMetaMask';
import { shortHash } from './Formatters';

interface MiningPoolStats {
  address: string;
  challengeNumber: string;
  miningTarget: bigint;
  currentRewardWei: bigint;
  epochCount: bigint;
  totalMinedWei: bigint;
  poolBalanceWei: bigint;
  difficulty: bigint;
  paused: boolean;
  targetBlockTime: bigint;
  halvingInterval: bigint;
  owner: string;
  userMinedBlocks: bigint;
  userMinedWei: bigint;
}

interface MinedLogEntry {
  epoch: string;
  miner: string;
  rewardWei: bigint;
  nonce: string;
  txHash: string;
  blockNumber: number;
}

const DIFFICULTY_PRESETS = {
  easy: {
    label: 'Easy (Phone & Browser ~1-3s)',
    target: (2n ** 241n).toString(),
  },
  medium: {
    label: 'Medium (~5-15s Browser / <1s PC)',
    target: (2n ** 238n).toString(),
  },
  hard: {
    label: 'Hard (Dedicated Server / CLI Rig)',
    target: (2n ** 232n).toString(),
  },
} as const;

export function MiningView({
  rpcUrl,
  walletAccount,
  activeProvider,
  isReadOnly,
  isTataNetwork,
  balanceTata,
  onOpenWalletModal,
  onSwitchToTataChain,
  onRefreshWallet,
  onSelectTx,
  onSelectAddress,
}: {
  rpcUrl: string;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  balanceTata: string | null;
  onOpenWalletModal: () => void;
  onSwitchToTataChain: () => Promise<void>;
  onRefreshWallet: () => Promise<void>;
  onSelectTx: (hash: string) => void;
  onSelectAddress: (addr: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<'mine' | 'deploy' | 'cli'>('mine');
  const [contractInput, setContractInput] = useState<string>(() => getSavedMinerAddress());
  const [stats, setStats] = useState<MiningPoolStats | null>(null);
  const [recentMined, setRecentMined] = useState<MinedLogEntry[]>([]);
  const [loadingPool, setLoadingPool] = useState(false);
  const [poolError, setPoolError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Live Browser PoW Miner state
  const [isMining, setIsMining] = useState(false);
  const [autoSubmit, setAutoSubmit] = useState(true);
  const [hashRate, setHashRate] = useState<number>(0);
  const [hashesChecked, setHashesChecked] = useState<number>(0);
  const [foundSolution, setFoundSolution] = useState<{
    nonce: string;
    digest: string;
    challenge: string;
  } | null>(null);
  const [miningMessage, setMiningMessage] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
    txHash?: string;
  } | null>(null);
  const [claiming, setClaiming] = useState(false);

  const miningLoopRef = useRef(false);
  const statsRef = useRef<MiningPoolStats | null>(null);

  // Deploy & Fund form state
  const [deployReward, setDeployReward] = useState('10');
  const [deployHalving, setDeployHalving] = useState('100000');
  const [deployTargetTime, setDeployTargetTime] = useState('20');
  const [deployPreset, setDeployPreset] = useState<'easy' | 'medium' | 'hard'>('easy');
  const [deployInitialFund, setDeployInitialFund] = useState('1000');
  const [deploying, setDeploying] = useState(false);
  const [deployStatus, setDeployStatus] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
    address?: string;
  } | null>(null);

  // Add funding state
  const [fundAmount, setFundAmount] = useState('500');
  const [funding, setFunding] = useState(false);
  const [adminActionMsg, setAdminActionMsg] = useState<string | null>(null);

  const effectiveRpcUrl = (() => {
    if (typeof window === 'undefined') return rpcUrl;
    const host = window.location.hostname.toLowerCase();
    if ((host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1') && rpcUrl.includes(host)) {
      return 'https://rpctata.duckdns.org/rpc';
    }
    return rpcUrl;
  })();

  const copyWithFeedback = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const loadPoolStats = useCallback(
    async (targetAddr?: string) => {
      const addrToLoad = (targetAddr ?? contractInput).trim();
      if (!addrToLoad) {
        setStats(null);
        setRecentMined([]);
        return;
      }
      if (!isAddress(addrToLoad)) {
        setPoolError('Enter a valid 42-character 0x TataPoWMiner contract address.');
        setStats(null);
        return;
      }

      const checksum = getAddress(addrToLoad);
      setLoadingPool(true);
      setPoolError(null);

      try {
        const provider = new JsonRpcProvider(effectiveRpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
          staticNetwork: true,
        });
        const code = await provider.getCode(checksum);
        if (code === '0x') {
          throw new Error('No contract bytecode deployed at this address on Chain 810161.');
        }

        const minerContract = new Contract(checksum, TATA_POW_MINER_ABI, provider);
        const [info, ownerAddr, userStats, latestBlock] = await Promise.all([
          minerContract.getMiningInfo(),
          minerContract.owner().catch(() => '0x0000000000000000000000000000000000000000'),
          walletAccount
            ? Promise.all([
                minerContract.minedCountOf(walletAccount) as Promise<bigint>,
                minerContract.minedAmountOf(walletAccount) as Promise<bigint>,
              ])
            : Promise.resolve([0n, 0n] as [bigint, bigint]),
          provider.getBlockNumber(),
        ]);

        const nextStats: MiningPoolStats = {
          address: checksum,
          challengeNumber: String(info[0]),
          miningTarget: BigInt(info[1]),
          currentRewardWei: BigInt(info[2]),
          epochCount: BigInt(info[3]),
          totalMinedWei: BigInt(info[4]),
          poolBalanceWei: BigInt(info[5]),
          difficulty: BigInt(info[6]),
          paused: Boolean(info[7]),
          targetBlockTime: BigInt(info[8]),
          halvingInterval: BigInt(info[9]),
          owner: String(ownerAddr),
          userMinedBlocks: userStats[0],
          userMinedWei: userStats[1],
        };

        statsRef.current = nextStats;
        setStats(nextStats);
        saveMinerAddress(checksum);
        setContractInput(checksum);

        // Respect 2,000-block eth_getLogs cap on RPC gateway
        const fromBlock = Math.max(0, latestBlock - 1500);
        const logs = await minerContract.queryFilter('Mined', fromBlock, latestBlock).catch(() => []);
        const parsedLogs: MinedLogEntry[] = logs
          .slice(-15)
          .reverse()
          .map((ev) => {
            const log = ev as unknown as {
              args: [string, bigint, bigint, bigint, string, bigint];
              transactionHash: string;
              blockNumber: number;
            };
            return {
              miner: log.args[0],
              epoch: log.args[1].toString(),
              rewardWei: log.args[2],
              nonce: log.args[3].toString(),
              txHash: log.transactionHash,
              blockNumber: log.blockNumber,
            };
          });
        setRecentMined(parsedLogs);
      } catch (err) {
        setStats(null);
        setPoolError(err instanceof Error ? err.message : 'Unable to load mining pool contract.');
      } finally {
        setLoadingPool(false);
      }
    },
    [contractInput, effectiveRpcUrl, walletAccount]
  );

  useEffect(() => {
    if (contractInput && isAddress(contractInput)) {
      void loadPoolStats(contractInput);
    } else if (!contractInput) {
      setActiveTab('deploy');
    }
  }, [walletAccount]);

  const stopMining = useCallback(() => {
    miningLoopRef.current = false;
    setIsMining(false);
  }, []);

  useEffect(() => {
    return () => {
      miningLoopRef.current = false;
    };
  }, []);

  const submitMinedNonce = useCallback(
    async (nonceStr: string, poolAddr: string): Promise<boolean> => {
      if (!activeProvider || !walletAccount || isReadOnly) {
        setMiningMessage({ type: 'error', text: 'Connect a signing wallet first to claim block rewards.' });
        onOpenWalletModal();
        return false;
      }
      if (!isTataNetwork) {
        setMiningMessage({
          type: 'error',
          text: 'Switch your wallet to TataService Blockchain (Chain 810161) first.',
        });
        return false;
      }

      setClaiming(true);
      setMiningMessage({
        type: 'info',
        text: `Block found (nonce ${nonceStr})! Confirm transaction in your wallet to claim TATA...`,
      });

      try {
        const browserProv = new BrowserProvider(activeProvider);
        const signer = await browserProv.getSigner();
        const contract = new Contract(poolAddr, TATA_POW_MINER_ABI, signer);
        const tx = await contract.mine(BigInt(nonceStr));
        setMiningMessage({
          type: 'info',
          text: `Mining claim submitted (${shortHash(tx.hash)}). Waiting for confirmation...`,
          txHash: tx.hash,
        });
        await tx.wait(1);
        setMiningMessage({
          type: 'success',
          text: `Block mined successfully! TATA reward sent to your wallet.`,
          txHash: tx.hash,
        });
        setFoundSolution(null);
        await Promise.all([loadPoolStats(poolAddr), onRefreshWallet()]);
        return true;
      } catch (err) {
        setMiningMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Mining transaction cancelled or failed.',
        });
        return false;
      } finally {
        setClaiming(false);
      }
    },
    [activeProvider, walletAccount, isReadOnly, isTataNetwork, onOpenWalletModal, loadPoolStats, onRefreshWallet]
  );

  const startMining = async () => {
    if (!stats) {
      setMiningMessage({ type: 'error', text: 'Load or deploy a TataPoWMiner contract first.' });
      return;
    }
    if (!walletAccount || isReadOnly) {
      setMiningMessage({ type: 'error', text: 'Connect your wallet first so mined rewards go to your address.' });
      onOpenWalletModal();
      return;
    }
    if (stats.paused) {
      setMiningMessage({ type: 'error', text: 'Mining is currently paused by the pool owner.' });
      return;
    }
    if (stats.poolBalanceWei === 0n || stats.currentRewardWei === 0n) {
      setMiningMessage({ type: 'error', text: 'Mining pool balance is 0 TATA. Fund the pool to continue mining.' });
      return;
    }

    setFoundSolution(null);
    setMiningMessage({ type: 'info', text: 'Hashing live Proof-of-Work challenges in browser...' });
    setHashesChecked(0);
    setHashRate(0);
    setIsMining(true);
    miningLoopRef.current = true;

    const minerAddress = getAddress(walletAccount);
    const challenge = stats.challengeNumber;
    const target = stats.miningTarget;
    const poolAddr = stats.address;

    let nonce = BigInt(Math.floor(Math.random() * 1_000_000_000));
    let totalChecked = 0;
    const startMs = performance.now();

    const runChunk = async () => {
      if (!miningLoopRef.current) return;

      const chunkSize = 250;
      for (let i = 0; i < chunkSize; i++) {
        if (!miningLoopRef.current) return;
        const digest = solidityPackedKeccak256(
          ['bytes32', 'address', 'uint256'],
          [challenge, minerAddress, nonce]
        );
        totalChecked += 1;

        if (BigInt(digest) <= target) {
          miningLoopRef.current = false;
          setIsMining(false);
          setHashesChecked(totalChecked);
          const winningNonce = nonce.toString();
          setFoundSolution({ nonce: winningNonce, digest, challenge });

          if (autoSubmit) {
            await submitMinedNonce(winningNonce, poolAddr);
          } else {
            setMiningMessage({
              type: 'success',
              text: `Valid PoW block found after ${totalChecked.toLocaleString()} hashes! Click Claim Block Reward below.`,
            });
          }
          return;
        }
        nonce += 1n;
      }

      const elapsedSec = Math.max(0.05, (performance.now() - startMs) / 1000);
      setHashesChecked(totalChecked);
      setHashRate(Math.round(totalChecked / elapsedSec));

      window.setTimeout(() => {
        void runChunk();
      }, 0);
    };

    void runChunk();
  };

  const handleDeployMiner = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeployStatus(null);

    if (!activeProvider || !walletAccount || isReadOnly) {
      setDeployStatus({ type: 'error', text: 'Connect your signing wallet first to deploy the mining contract.' });
      onOpenWalletModal();
      return;
    }
    if (!isTataNetwork) {
      setDeployStatus({
        type: 'error',
        text: 'Switch your wallet to TataService Blockchain (Chain 810161) before deploying.',
      });
      return;
    }

    setDeploying(true);
    try {
      const rewardWei = parseEther(deployReward.trim());
      const halvingNum = BigInt(deployHalving.trim());
      const targetTimeNum = BigInt(deployTargetTime.trim());
      const initialTargetBig = BigInt(DIFFICULTY_PRESETS[deployPreset].target);
      const fundWei = deployInitialFund.trim() ? parseEther(deployInitialFund.trim()) : 0n;

      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();

      setDeployStatus({ type: 'info', text: 'Confirm contract deployment transaction in your wallet...' });
      const factory = new ContractFactory(TATA_POW_MINER_ABI, TATA_POW_MINER_BYTECODE, signer);
      const deployed = await factory.deploy(rewardWei, halvingNum, targetTimeNum, initialTargetBig, {
        value: fundWei,
      });

      setDeployStatus({
        type: 'info',
        text: `Deploying TataPoWMiner (${shortHash(deployed.deploymentTransaction()?.hash ?? '')}). Waiting for block confirmation...`,
      });
      await deployed.waitForDeployment();
      const newAddress = await deployed.getAddress();

      saveMinerAddress(newAddress);
      setContractInput(newAddress);
      setDeployStatus({
        type: 'success',
        text: `TataPoWMiner deployed & funded at ${newAddress}!`,
        address: newAddress,
      });

      await Promise.all([loadPoolStats(newAddress), onRefreshWallet()]);
      setActiveTab('mine');
    } catch (err) {
      setDeployStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Deployment rejected or failed.',
      });
    } finally {
      setDeploying(false);
    }
  };

  const handleFundPool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stats || !activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setFunding(true);
    setAdminActionMsg(null);
    try {
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const contract = new Contract(stats.address, TATA_POW_MINER_ABI, signer);
      const tx = await contract.fundPool({ value: parseEther(fundAmount.trim()) });
      setAdminActionMsg(`Funding tx submitted (${shortHash(tx.hash)}). Waiting...`);
      await tx.wait(1);
      setAdminActionMsg(`Successfully funded pool with ${fundAmount} TATA!`);
      await Promise.all([loadPoolStats(stats.address), onRefreshWallet()]);
    } catch (err) {
      setAdminActionMsg(err instanceof Error ? err.message : 'Funding failed');
    } finally {
      setFunding(false);
    }
  };

  const handleTogglePause = async () => {
    if (!stats || !activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setAdminActionMsg(null);
    try {
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const contract = new Contract(stats.address, TATA_POW_MINER_ABI, signer);
      const tx = await contract.setPaused(!stats.paused);
      setAdminActionMsg(`Submitting ${stats.paused ? 'Resume' : 'Pause'} transaction...`);
      await tx.wait(1);
      setAdminActionMsg(`Mining pool is now ${stats.paused ? 'ACTIVE' : 'PAUSED'}.`);
      await loadPoolStats(stats.address);
    } catch (err) {
      setAdminActionMsg(err instanceof Error ? err.message : 'Admin update failed');
    }
  };

  const shareUrl =
    typeof window !== 'undefined' && stats
      ? `${window.location.origin}/?miner=${stats.address}`
      : '';

  const cliScript = `// TataService Blockchain (Chain ID 810161) - 24/7 PoW CLI Miner
// Setup: npm install ethers
import { Contract, JsonRpcProvider, Wallet, solidityPackedKeccak256 } from 'ethers';

const RPC_URL = 'https://rpctata.duckdns.org/rpc';
const MINER_CONTRACT = '${stats?.address || '0xYOUR_DEPLOYED_TATA_POW_MINER_ADDRESS'}';
const PRIVATE_KEY = process.env.MINER_PRIVATE_KEY; // Set via: export MINER_PRIVATE_KEY=0x...

const ABI = [
  'function getMiningInfo() view returns (bytes32,uint256,uint256,uint256,uint256,uint256,uint256,bool,uint256,uint256)',
  'function mine(uint256 nonce) returns (uint256)'
];

async function main() {
  if (!PRIVATE_KEY) throw new Error('Set MINER_PRIVATE_KEY env var first');
  const provider = new JsonRpcProvider(RPC_URL, 810161, { staticNetwork: true });
  const wallet = new Wallet(PRIVATE_KEY, provider);
  const miner = new Contract(MINER_CONTRACT, ABI, wallet);
  console.log('Mining for address:', wallet.address);

  while (true) {
    const [challenge, target, reward, epoch, , poolBal, diff, paused] = await miner.getMiningInfo();
    if (paused || poolBal === 0n || reward === 0n) {
      console.log('Pool paused or empty. Waiting 15s...');
      await new Promise((r) => setTimeout(r, 15000));
      continue;
    }
    console.log(\`Epoch #\${epoch} | Difficulty: \${diff} | Searching...\`);
    let nonce = BigInt(Math.floor(Math.random() * 1e9));
    let hashes = 0;
    const t0 = Date.now();
    while (true) {
      const digest = solidityPackedKeccak256(['bytes32', 'address', 'uint256'], [challenge, wallet.address, nonce]);
      hashes++;
      if (BigInt(digest) <= target) {
        console.log(\`FOUND! Nonce=\${nonce} after \${hashes} hashes (\${Math.round(hashes / Math.max(1, (Date.now()-t0)/1000))} H/s)\`);
        const tx = await miner.mine(nonce);
        console.log('Submitted tx:', tx.hash);
        await tx.wait(1);
        console.log('Confirmed reward claimed!');
        break;
      }
      nonce++;
      if (hashes % 50000 === 0) {
        const [latestChallenge] = await miner.getMiningInfo();
        if (latestChallenge !== challenge) break;
      }
    }
  }
}
main().catch(console.error);`;

  const isOwner =
    Boolean(stats && walletAccount) && stats!.owner.toLowerCase() === walletAccount!.toLowerCase();

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
            <Pickaxe className="w-5 h-5 text-teal-700" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">TATA Proof-of-Work Mining</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Mine native TATA coins via on-chain keccak256 Proof-of-Work with auto-adjusting difficulty &amp; halving
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {walletAccount ? (
            <button
              type="button"
              onClick={onOpenWalletModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5 text-teal-700" />
              <span className="font-mono">{shortHash(walletAccount, 6, 4)}</span>
              {balanceTata !== null && (
                <span className="font-mono font-semibold text-teal-800 tabular-nums">
                  · {Number(balanceTata).toLocaleString(undefined, { maximumFractionDigits: 4 })} TATA
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenWalletModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Connect Wallet to Mine</span>
            </button>
          )}
        </div>
      </div>

      {/* Contract Selector Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-end gap-3">
        <div className="flex-1">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            TataPoWMiner Contract Address (Chain ID 810161)
          </label>
          <input
            type="text"
            value={contractInput}
            onChange={(e) => setContractInput(e.target.value)}
            placeholder="0x... (Deploy a new Mining Pool below or paste an existing contract address)"
            className="w-full px-3 py-2 text-xs sm:text-sm font-mono bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loadingPool || !contractInput.trim()}
            onClick={() => void loadPoolStats()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingPool ? 'animate-spin' : ''}`} />
            <span>{loadingPool ? 'Loading...' : 'Load Mining Pool'}</span>
          </button>
          {stats && (
            <button
              type="button"
              onClick={() => void copyWithFeedback('share', shareUrl)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md whitespace-nowrap"
            >
              {copiedKey === 'share' ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'share' ? 'Link Copied' : 'Share Pool Link'}</span>
            </button>
          )}
        </div>
      </div>

      {poolError && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-xs text-red-700">{poolError}</div>
      )}

      {/* Segmented Navigation */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg max-w-xl">
        <button
          type="button"
          onClick={() => setActiveTab('mine')}
          className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'mine' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Pickaxe className="w-3.5 h-3.5" />
          <span>Mine TATA</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('deploy')}
          className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'deploy' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>Deploy &amp; Fund</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('cli')}
          className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'cli' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>24/7 CLI Miner</span>
        </button>
      </div>

      {/* TAB 1: LIVE BROWSER & WALLET POW MINER */}
      {activeTab === 'mine' && (
        <div className="space-y-6">
          {!stats ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-center space-y-3">
              <div className="text-sm font-semibold text-slate-900">No Mining Pool Loaded Yet</div>
              <p className="text-xs text-slate-500 max-w-lg mx-auto">
                Deploy a brand new TataPoWMiner contract in 1 click using your TATA reserve, or paste an existing mining pool contract address above.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('deploy')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>Deploy &amp; Fund Mining Pool</span>
              </button>
            </div>
          ) : (
            <>
              {/* 4 KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <div className="text-xs text-slate-500">Mining Pool Reserve</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                    {Number(formatEther(stats.poolBalanceWei)).toLocaleString(undefined, { maximumFractionDigits: 4 })} TATA
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <div className="text-xs text-slate-500">Reward per Mined Block</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-teal-700">
                    {Number(formatEther(stats.currentRewardWei)).toLocaleString(undefined, { maximumFractionDigits: 4 })} TATA
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <div className="text-xs text-slate-500">Blocks Mined (Total Paid)</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                    #{stats.epochCount.toString()}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({Number(formatEther(stats.totalMinedWei)).toLocaleString(undefined, { maximumFractionDigits: 2 })} TATA)
                    </span>
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <div className="text-xs text-slate-500">Network Difficulty</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                    {stats.difficulty.toString()}×{' '}
                    <span className={`text-xs font-medium ${stats.paused ? 'text-red-700' : 'text-emerald-700'}`}>
                      · {stats.paused ? 'Paused' : 'Active'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Miner Workspace Card */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-teal-700" />
                      <h2 className="text-sm font-semibold text-slate-900">Browser Hash Miner (keccak256 PoW)</h2>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoSubmit}
                        onChange={(e) => setAutoSubmit(e.target.checked)}
                        className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                      />
                      <span>Auto-Prompt Wallet on Block Found</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">Live Hashrate</div>
                      <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-slate-900">
                        {hashRate.toLocaleString()} H/s
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">Hashes Computed</div>
                      <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-slate-900">
                        {hashesChecked.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">Your Mined Earnings</div>
                      <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-teal-700">
                        {Number(formatEther(stats.userMinedWei)).toLocaleString(undefined, { maximumFractionDigits: 4 })} TATA
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-md bg-slate-50 border border-slate-200 space-y-1.5 text-xs font-mono">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Challenge:</span>
                      <span className="text-slate-800 truncate">{stats.challengeNumber}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Target Threshold:</span>
                      <span className="text-slate-800 truncate">0x{stats.miningTarget.toString(16)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Your Blocks Found:</span>
                      <span className="text-slate-800">{stats.userMinedBlocks.toString()}</span>
                    </div>
                  </div>

                  {/* Primary Action Controls */}
                  <div className="flex flex-wrap gap-3">
                    {!walletAccount || isReadOnly ? (
                      <button
                        type="button"
                        onClick={onOpenWalletModal}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                      >
                        <Wallet className="w-4 h-4" />
                        <span>Connect Wallet to Start Mining</span>
                      </button>
                    ) : !isTataNetwork ? (
                      <button
                        type="button"
                        onClick={() => void onSwitchToTataChain()}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md"
                      >
                        <Network className="w-4 h-4" />
                        <span>Switch Wallet to Chain 810161</span>
                      </button>
                    ) : isMining ? (
                      <button
                        type="button"
                        onClick={stopMining}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-md"
                      >
                        <Pause className="w-4 h-4" />
                        <span>Stop Mining</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={claiming || stats.paused || stats.poolBalanceWei === 0n}
                        onClick={() => void startMining()}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
                      >
                        <Play className="w-4 h-4" />
                        <span>Start Mining TATA</span>
                      </button>
                    )}

                    {foundSolution && !claiming && (
                      <button
                        type="button"
                        onClick={() => void submitMinedNonce(foundSolution.nonce, stats.address)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
                      >
                        <Flame className="w-4 h-4" />
                        <span>Claim Block Reward</span>
                      </button>
                    )}
                  </div>

                  {miningMessage && (
                    <div
                      className={`p-3 rounded-md border text-xs break-all ${
                        miningMessage.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : miningMessage.type === 'error'
                            ? 'bg-red-50 border-red-200 text-red-700'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <div>{miningMessage.text}</div>
                      {miningMessage.txHash && (
                        <button
                          type="button"
                          onClick={() => onSelectTx(miningMessage.txHash!)}
                          className="mt-1.5 font-mono font-semibold text-teal-800 hover:underline"
                        >
                          View Tx: {miningMessage.txHash}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Recent Mined Blocks Table */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">Recent Mined Blocks</h2>
                      <div className="text-[11px] text-slate-500">On-chain PoW Mined events</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadPoolStats(stats.address)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 border border-slate-200 rounded-md"
                      aria-label="Refresh mined blocks"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingPool ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  {recentMined.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No PoW blocks mined on this pool yet. Click Start Mining TATA to mine Epoch #1!
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                      {recentMined.map((m) => (
                        <div key={m.txHash} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-slate-900">Epoch #{m.epoch}</span>
                              <span className="text-slate-300">·</span>
                              <button
                                type="button"
                                onClick={() => onSelectAddress(m.miner)}
                                className="font-mono text-teal-700 hover:underline"
                              >
                                {shortHash(m.miner, 6, 4)}
                              </button>
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 truncate">
                              <button
                                type="button"
                                onClick={() => onSelectTx(m.txHash)}
                                className="hover:text-teal-700"
                              >
                                {shortHash(m.txHash, 8, 6)}
                              </button>{' '}
                              · Block #{m.blockNumber}
                            </div>
                          </div>
                          <div className="text-right font-mono font-semibold text-emerald-700 shrink-0 tabular-nums">
                            +{Number(formatEther(m.rewardWei)).toLocaleString(undefined, { maximumFractionDigits: 4 })} TATA
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: DEPLOY & FUND MINING CONTRACT */}
      {activeTab === 'deploy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Deploy New TataPoWMiner */}
          <form
            onSubmit={handleDeployMiner}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">Deploy New TataPoWMiner Contract</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Launches a real on-chain Proof-of-Work mining pool directly from your connected wallet (no Remix IDE required).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Reward per Block (TATA)</label>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  required
                  value={deployReward}
                  onChange={(e) => setDeployReward(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Initial Pool Funding (TATA)</label>
                <input
                  type="number"
                  step="any"
                  min="1"
                  required
                  value={deployInitialFund}
                  onChange={(e) => setDeployInitialFund(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Halving Interval (Blocks, min 100)</label>
                <input
                  type="number"
                  min="100"
                  required
                  value={deployHalving}
                  onChange={(e) => setDeployHalving(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Target Block Time (Seconds, 5-600)</label>
                <input
                  type="number"
                  min="5"
                  max="600"
                  required
                  value={deployTargetTime}
                  onChange={(e) => setDeployTargetTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Starting Difficulty Preset</label>
              <select
                value={deployPreset}
                onChange={(e) => setDeployPreset(e.target.value as 'easy' | 'medium' | 'hard')}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-md"
              >
                <option value="easy">{DIFFICULTY_PRESETS.easy.label}</option>
                <option value="medium">{DIFFICULTY_PRESETS.medium.label}</option>
                <option value="hard">{DIFFICULTY_PRESETS.hard.label}</option>
              </select>
            </div>

            {!walletAccount || isReadOnly ? (
              <button
                type="button"
                onClick={onOpenWalletModal}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
              >
                <Wallet className="w-4 h-4" />
                <span>Connect Wallet to Deploy</span>
              </button>
            ) : !isTataNetwork ? (
              <button
                type="button"
                onClick={() => void onSwitchToTataChain()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md"
              >
                <Network className="w-4 h-4" />
                <span>Switch Wallet to Chain 810161</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={deploying}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
              >
                <Rocket className="w-4 h-4" />
                <span>{deploying ? 'Deploying Mining Contract...' : 'Deploy & Launch Mining Pool'}</span>
              </button>
            )}

            {deployStatus && (
              <div
                className={`p-3 rounded-md border text-xs break-all ${
                  deployStatus.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : deployStatus.type === 'error'
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {deployStatus.text}
              </div>
            )}
          </form>

          {/* Fund & Manage Loaded Pool */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Fund &amp; Manage Active Pool</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {stats ? `Active Pool: ${shortHash(stats.address, 8, 6)}` : 'Load or deploy a mining pool first'}
              </p>
            </div>

            {stats ? (
              <>
                <form onSubmit={handleFundPool} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Add Reward Reserve (TATA)</label>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={fundAmount}
                      onChange={(e) => setFundAmount(e.target.value)}
                      className="w-full px-3 py-2 text-xs sm:text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={funding}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>{funding ? 'Sending TATA...' : 'Fund Mining Pool'}</span>
                  </button>
                </form>

                {isOwner && (
                  <div className="pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => void handleTogglePause()}
                      className="w-full px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md"
                    >
                      {stats.paused ? 'Resume Mining Pool' : 'Pause Mining Pool'}
                    </button>
                  </div>
                )}

                {adminActionMsg && (
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700 break-all">
                    {adminActionMsg}
                  </div>
                )}
              </>
            ) : (
              <div className="text-xs text-slate-500">
                Once your TataPoWMiner contract is deployed, you can top up its TATA reward reserve or pause/resume mining here.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: 24/7 EXTERNAL CLI MINER */}
      {activeTab === 'cli' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">24/7 Node.js / Termux CLI Miner</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Run this script on any PC, Linux VPS, or Android Termux to mine TATA automatically and auto-claim rewards on-chain.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyWithFeedback('cli', cliScript)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md"
            >
              {copiedKey === 'cli' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'cli' ? 'Copied Script' : 'Copy Miner Script'}</span>
            </button>
          </div>

          <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {cliScript}
          </pre>
        </div>
      )}
    </div>
  );
}
