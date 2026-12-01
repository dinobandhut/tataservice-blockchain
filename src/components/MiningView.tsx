import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BrowserProvider,
  Contract,
  ContractFactory,
  JsonRpcProvider,
  Wallet as EthersWallet,
  formatEther,
  getAddress,
  isAddress,
  parseEther,
} from 'ethers';
import {
  ArrowDownToLine,
  Award,
  Check,
  Copy,
  Cpu,
  Flame,
  KeyRound,
  Network,
  Pause,
  Pencil,
  Pickaxe,
  Play,
  PlusCircle,
  RefreshCw,
  Rocket,
  Share2,
  Terminal,
  Wallet,
  Zap,
} from 'lucide-react';
import { TATA_CHAIN_CONFIG, getSavedMinerAddress, saveMinerAddress } from '../config/chain';
import { TATA_POW_MINER_ABI, TATA_POW_MINER_BYTECODE } from '../contracts/tataPoWMinerArtifact';
import { EthereumProvider } from '../hooks/useMetaMask';
import { shortHash } from './Formatters';

const STORAGE_WORKER_KEY = 'tataservice_pow_worker_pk';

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
  initialRewardWei: bigint;
  eraRewardWei: bigint;
  referencePriceUsd8: bigint;
  currentPriceUsd8: bigint;
  halvingEra: bigint;
  nextHalvingEpoch: bigint;
  priceOracle: string;
  supportsEditing: boolean;
}

function usdToUsd8(rawUsd: string): bigint {
  const num = Number(rawUsd);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error('Coin price in USD must be greater than 0');
  }
  return BigInt(Math.max(1, Math.round(num * 1e8)));
}

function formatUsd8(usd8: bigint): string {
  const val = Number(usd8) / 1e8;
  if (val >= 1) return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;
}

interface MinedLogEntry {
  epoch: string;
  miner: string;
  rewardWei: bigint;
  nonce: string;
  txHash: string;
  blockNumber: number;
}

interface LeaderboardEntry {
  miner: string;
  blocks: number;
  totalWei: bigint;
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

function loadOrGetWorkerKey(): string | null {
  if (typeof window === 'undefined') return null;
  const saved = window.localStorage.getItem(STORAGE_WORKER_KEY)?.trim();
  return saved && /^0x[0-9a-fA-F]{64}$/.test(saved) ? saved : null;
}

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

  // Multi-thread Web Worker state
  const maxHardwareThreads =
    typeof navigator !== 'undefined' ? Math.min(8, Math.max(2, navigator.hardwareConcurrency || 4)) : 4;
  const [threadCount, setThreadCount] = useState<number>(() => Math.min(4, maxHardwareThreads));
  const [isMining, setIsMining] = useState(false);
  const [continuousMode, setContinuousMode] = useState(true);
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

  // Auto-Mine Gas Worker Key (zero-popup continuous mining via mineFor)
  const [workerPk, setWorkerPk] = useState<string | null>(() => loadOrGetWorkerKey());
  const [workerBalanceTata, setWorkerBalanceTata] = useState<string | null>(null);
  const [useAutoGasKey, setUseAutoGasKey] = useState<boolean>(() => Boolean(loadOrGetWorkerKey()));
  const [toppingUpGas, setToppingUpGas] = useState(false);

  const workersRef = useRef<Worker[]>([]);
  const shouldKeepMiningRef = useRef(false);
  const statsRef = useRef<MiningPoolStats | null>(null);
  const startWorkersRef = useRef<((pool: MiningPoolStats) => void) | null>(null);

  // Deploy & Fund form state (Bitcoin-style 10 Lakh TATA geometric halving preset)
  const [deployReward, setDeployReward] = useState('50');
  const [deployHalving, setDeployHalving] = useState('10000');
  const [deployTargetTime, setDeployTargetTime] = useState('20');
  const [deployPreset, setDeployPreset] = useState<'easy' | 'medium' | 'hard'>('easy');
  const [deployInitialFund, setDeployInitialFund] = useState('1000000');
  const [deployBasePriceUsd, setDeployBasePriceUsd] = useState('0.01');
  const [deploying, setDeploying] = useState(false);
  const [deployStatus, setDeployStatus] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
    address?: string;
  } | null>(null);

  // Add funding & admin edit state
  const [fundAmount, setFundAmount] = useState('100000');
  const [funding, setFunding] = useState(false);
  const [newCoinPriceUsd, setNewCoinPriceUsd] = useState('0.01');
  const [updatingPrice, setUpdatingPrice] = useState(false);
  const [editInitialReward, setEditInitialReward] = useState('50');
  const [editHalvingInterval, setEditHalvingInterval] = useState('10000');
  const [savingReward, setSavingReward] = useState(false);
  const [editTargetBlockTime, setEditTargetBlockTime] = useState('20');
  const [editDifficultyPreset, setEditDifficultyPreset] = useState<'easy' | 'medium' | 'hard'>('easy');
  const [savingDifficulty, setSavingDifficulty] = useState(false);
  const [editRefPriceUsd, setEditRefPriceUsd] = useState('0.01');
  const [savingRefPrice, setSavingRefPrice] = useState(false);
  const [editOracleAddr, setEditOracleAddr] = useState('');
  const [savingOracle, setSavingOracle] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawTo, setWithdrawTo] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);
  const [adminActionMsg, setAdminActionMsg] = useState<string | null>(null);

  const effectiveRpcUrl = (() => {
    if (typeof window === 'undefined') return rpcUrl;
    const host = window.location.hostname.toLowerCase();
    if ((host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1') && rpcUrl.includes(host)) {
      return 'https://rpctata.duckdns.org/rpc';
    }
    return rpcUrl;
  })();

  const workerAddress = useMemo(() => {
    if (!workerPk) return null;
    try {
      return new EthersWallet(workerPk).address;
    } catch {
      return null;
    }
  }, [workerPk]);

  const refreshWorkerBalance = useCallback(async () => {
    if (!workerAddress) {
      setWorkerBalanceTata(null);
      return;
    }
    try {
      const provider = new JsonRpcProvider(effectiveRpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
        staticNetwork: true,
      });
      const bal = await provider.getBalance(workerAddress);
      setWorkerBalanceTata(formatEther(bal));
    } catch {
      setWorkerBalanceTata(null);
    }
  }, [effectiveRpcUrl, workerAddress]);

  useEffect(() => {
    void refreshWorkerBalance();
  }, [refreshWorkerBalance]);

  const copyWithFeedback = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const terminateWorkers = useCallback(() => {
    for (const w of workersRef.current) {
      try {
        w.postMessage({ type: 'stop' });
        w.terminate();
      } catch {
        // Ignore termination failures
      }
    }
    workersRef.current = [];
  }, []);

  const stopMining = useCallback(() => {
    shouldKeepMiningRef.current = false;
    terminateWorkers();
    setIsMining(false);
  }, [terminateWorkers]);

  useEffect(() => {
    return () => {
      shouldKeepMiningRef.current = false;
      terminateWorkers();
    };
  }, [terminateWorkers]);

  const loadPoolStats = useCallback(
    async (targetAddr?: string): Promise<MiningPoolStats | null> => {
      const addrToLoad = (targetAddr ?? contractInput).trim();
      if (!addrToLoad) {
        setStats(null);
        setRecentMined([]);
        return null;
      }
      if (!isAddress(addrToLoad)) {
        setPoolError('Enter a valid 42-character 0x TataPoWMiner contract address.');
        setStats(null);
        return null;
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
        const [info, economics, supportsEdit, ownerAddr, userStats, latestBlock] = await Promise.all([
          minerContract.getMiningInfo(),
          minerContract.getEconomicsInfo().catch(() => null),
          minerContract.supportsPoolEditing().catch(() => false),
          minerContract.owner().catch(() => '0x0000000000000000000000000000000000000000'),
          walletAccount
            ? Promise.all([
                minerContract.minedCountOf(walletAccount) as Promise<bigint>,
                minerContract.minedAmountOf(walletAccount) as Promise<bigint>,
              ])
            : Promise.resolve([0n, 0n] as [bigint, bigint]),
          provider.getBlockNumber(),
        ]);

        const halvingInt = BigInt(info[9]);
        const epochs = BigInt(info[3]);
        const currentReward = BigInt(info[2]);

        const nextStats: MiningPoolStats = {
          address: checksum,
          challengeNumber: String(info[0]),
          miningTarget: BigInt(info[1]),
          currentRewardWei: currentReward,
          epochCount: epochs,
          totalMinedWei: BigInt(info[4]),
          poolBalanceWei: BigInt(info[5]),
          difficulty: BigInt(info[6]),
          paused: Boolean(info[7]),
          targetBlockTime: BigInt(info[8]),
          halvingInterval: halvingInt,
          owner: String(ownerAddr),
          userMinedBlocks: userStats[0],
          userMinedWei: userStats[1],
          initialRewardWei: economics ? BigInt(economics[0]) : currentReward,
          eraRewardWei: economics ? BigInt(economics[1]) : currentReward,
          referencePriceUsd8: economics ? BigInt(economics[3]) : 1_000_000n,
          currentPriceUsd8: economics ? BigInt(economics[4]) : 1_000_000n,
          halvingEra: economics ? BigInt(economics[5]) : epochs / (halvingInt || 1n),
          nextHalvingEpoch: economics ? BigInt(economics[6]) : (epochs / (halvingInt || 1n) + 1n) * halvingInt,
          priceOracle: economics ? String(economics[7]) : String(ownerAddr),
          supportsEditing: Boolean(supportsEdit),
        };
        if (economics) {
          setNewCoinPriceUsd((Number(BigInt(economics[4])) / 1e8).toString());
          setEditRefPriceUsd((Number(BigInt(economics[3])) / 1e8).toString());
          setEditInitialReward(formatEther(BigInt(economics[0])));
          setEditOracleAddr(String(economics[7]));
        }
        setEditHalvingInterval(halvingInt.toString());
        setEditTargetBlockTime(BigInt(info[8]).toString());

        statsRef.current = nextStats;
        setStats(nextStats);
        saveMinerAddress(checksum);
        setContractInput(checksum);

        const fromBlock = Math.max(0, latestBlock - 1800);
        const logs = await minerContract.queryFilter('Mined', fromBlock, latestBlock).catch(() => []);
        const parsedLogs: MinedLogEntry[] = logs
          .slice(-50)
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
        return nextStats;
      } catch (err) {
        setStats(null);
        setPoolError(err instanceof Error ? err.message : 'Unable to load mining pool contract.');
        return null;
      } finally {
        setLoadingPool(false);
      }
    },
    [contractInput, effectiveRpcUrl, walletAccount]
  );

  const isChainAdmin =
    Boolean(walletAccount) && walletAccount!.toLowerCase() === TATA_CHAIN_CONFIG.ownerAddress.toLowerCase();
  const isOwner =
    Boolean(stats && walletAccount) && stats!.owner.toLowerCase() === walletAccount!.toLowerCase();
  const canManagePool = isChainAdmin || isOwner;

  useEffect(() => {
    if (contractInput && isAddress(contractInput)) {
      void loadPoolStats(contractInput);
    } else if (isChainAdmin && !contractInput) {
      setActiveTab('deploy');
    }
  }, [walletAccount, isChainAdmin]);

  useEffect(() => {
    if (!canManagePool && activeTab === 'deploy') {
      setActiveTab('mine');
    }
  }, [canManagePool, activeTab]);

  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    const map = new Map<string, LeaderboardEntry>();
    for (const entry of recentMined) {
      const key = entry.miner.toLowerCase();
      const prev = map.get(key);
      if (prev) {
        prev.blocks += 1;
        prev.totalWei += entry.rewardWei;
      } else {
        map.set(key, { miner: entry.miner, blocks: 1, totalWei: entry.rewardWei });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.blocks - a.blocks || Number(b.totalWei - a.totalWei));
  }, [recentMined]);

  const submitMinedNonce = useCallback(
    async (nonceStr: string, poolAddr: string, autoMode: boolean): Promise<boolean> => {
      if (!walletAccount) return false;
      const beneficiary = getAddress(walletAccount);

      setClaiming(true);
      try {
        if (autoMode && workerPk) {
          const rpcProv = new JsonRpcProvider(effectiveRpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
            staticNetwork: true,
          });
          const gasWallet = new EthersWallet(workerPk, rpcProv);
          const gasBal = await rpcProv.getBalance(gasWallet.address);
          if (gasBal < parseEther('0.0005')) {
            throw new Error(
              `Auto-Miner Gas Key (${shortHash(gasWallet.address, 6, 4)}) needs at least 0.001 TATA for gas.`
            );
          }

          setMiningMessage({
            type: 'info',
            text: `Block found (nonce ${nonceStr})! Auto-claiming directly to ${shortHash(beneficiary, 6, 4)}...`,
          });

          const minerContract = new Contract(poolAddr, TATA_POW_MINER_ABI, gasWallet);
          const tx = await minerContract.mineFor(beneficiary, BigInt(nonceStr));
          setMiningMessage({
            type: 'info',
            text: `Auto-claim tx ${shortHash(tx.hash)} submitted. Waiting for confirmation...`,
            txHash: tx.hash,
          });
          await tx.wait(1);
          setMiningMessage({
            type: 'success',
            text: `Block mined & reward sent straight to ${shortHash(beneficiary, 6, 4)}!`,
            txHash: tx.hash,
          });
        } else {
          if (!activeProvider || isReadOnly) {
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

          setMiningMessage({
            type: 'info',
            text: `Block found (nonce ${nonceStr})! Confirm transaction in your wallet to claim TATA...`,
          });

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
        }

        setFoundSolution(null);
        const [freshStats] = await Promise.all([
          loadPoolStats(poolAddr),
          onRefreshWallet(),
          refreshWorkerBalance(),
        ]);

        if (
          shouldKeepMiningRef.current &&
          continuousMode &&
          freshStats &&
          !freshStats.paused &&
          freshStats.poolBalanceWei > 0n
        ) {
          startWorkersRef.current?.(freshStats);
        } else {
          shouldKeepMiningRef.current = false;
          setIsMining(false);
        }
        return true;
      } catch (err) {
        setMiningMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Mining transaction cancelled or failed.',
        });
        shouldKeepMiningRef.current = false;
        setIsMining(false);
        return false;
      } finally {
        setClaiming(false);
      }
    },
    [
      walletAccount,
      workerPk,
      effectiveRpcUrl,
      activeProvider,
      isReadOnly,
      isTataNetwork,
      onOpenWalletModal,
      loadPoolStats,
      onRefreshWallet,
      refreshWorkerBalance,
      continuousMode,
    ]
  );

  const startWorkers = useCallback(
    (pool: MiningPoolStats) => {
      if (!walletAccount) return;
      terminateWorkers();

      const beneficiary = getAddress(walletAccount);
      const count = Math.max(1, Math.min(8, threadCount));
      const seedOffset = BigInt(Math.floor(Math.random() * 10_000_000_000)).toString();
      const startedAt = performance.now();
      let totalHashes = 0;

      setIsMining(true);
      setHashesChecked(0);
      setHashRate(0);
      setFoundSolution(null);

      let solved = false;
      for (let i = 0; i < count; i++) {
        const worker = new Worker(new URL('../workers/powMiner.worker.ts', import.meta.url), {
          type: 'module',
        });

        worker.onmessage = (event: MessageEvent<{ type: string; nonce?: string; digest?: string; hashesDelta?: number }>) => {
          const data = event.data;
          if (data.type === 'progress') {
            totalHashes += data.hashesDelta ?? 0;
            const elapsedSec = Math.max(0.05, (performance.now() - startedAt) / 1000);
            setHashesChecked(totalHashes);
            setHashRate(Math.round(totalHashes / elapsedSec));
          } else if (data.type === 'found' && !solved && data.nonce && data.digest) {
            solved = true;
            totalHashes += data.hashesDelta ?? 0;
            setHashesChecked(totalHashes);
            terminateWorkers();
            setFoundSolution({ nonce: data.nonce, digest: data.digest, challenge: pool.challengeNumber });
            setIsMining(false);

            const canAutoClaim = (useAutoGasKey && Boolean(workerPk)) || continuousMode;
            if (canAutoClaim) {
              void submitMinedNonce(data.nonce, pool.address, useAutoGasKey && Boolean(workerPk));
            } else {
              setMiningMessage({
                type: 'success',
                text: `Valid block found after ${totalHashes.toLocaleString()} hashes! Click Claim Block Reward below.`,
              });
            }
          }
        };

        worker.postMessage({
          type: 'start',
          challenge: pool.challengeNumber,
          beneficiary,
          target: pool.miningTarget.toString(),
          workerIndex: i,
          totalWorkers: count,
          seedOffset,
        });

        workersRef.current.push(worker);
      }
    },
    [walletAccount, threadCount, terminateWorkers, useAutoGasKey, workerPk, continuousMode, submitMinedNonce]
  );

  useEffect(() => {
    startWorkersRef.current = startWorkers;
  }, [startWorkers]);

  const handleStartMining = async () => {
    if (!stats) {
      setMiningMessage({ type: 'error', text: 'Load or deploy a TataPoWMiner contract first.' });
      return;
    }
    if (!walletAccount || (isReadOnly && !(useAutoGasKey && workerPk))) {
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

    shouldKeepMiningRef.current = true;
    setMiningMessage({
      type: 'info',
      text: `Mining live on ${threadCount} CPU Web Worker thread${threadCount > 1 ? 's' : ''}...`,
    });
    startWorkers(stats);
  };

  const handleGenerateWorkerKey = () => {
    const randomWallet = EthersWallet.createRandom();
    window.localStorage.setItem(STORAGE_WORKER_KEY, randomWallet.privateKey);
    setWorkerPk(randomWallet.privateKey);
    setUseAutoGasKey(true);
    setMiningMessage({
      type: 'info',
      text: `Created Auto-Miner Gas Key (${shortHash(randomWallet.address, 8, 6)}). Fund it with 0.05 TATA for automatic zero-popup mining.`,
    });
  };

  const handleTopUpWorkerGas = async () => {
    if (!workerAddress || !activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    if (!isTataNetwork) {
      await onSwitchToTataChain();
      return;
    }
    setToppingUpGas(true);
    try {
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const tx = await signer.sendTransaction({
        to: workerAddress,
        value: parseEther('0.05'),
      });
      setMiningMessage({
        type: 'info',
        text: `Sending 0.05 TATA gas to Auto-Miner key (${shortHash(tx.hash)})...`,
        txHash: tx.hash,
      });
      await tx.wait(1);
      setMiningMessage({
        type: 'success',
        text: `Auto-Miner Gas Key funded with 0.05 TATA! Enable Auto-Miner and press Start Mining TATA.`,
        txHash: tx.hash,
      });
      await Promise.all([refreshWorkerBalance(), onRefreshWallet()]);
    } catch (err) {
      setMiningMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gas top-up cancelled or failed.',
      });
    } finally {
      setToppingUpGas(false);
    }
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
      const basePriceUsd8 = usdToUsd8(deployBasePriceUsd.trim());

      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();

      setDeployStatus({ type: 'info', text: 'Confirm contract deployment transaction in your wallet...' });
      const factory = new ContractFactory(TATA_POW_MINER_ABI, TATA_POW_MINER_BYTECODE, signer);
      const deployed = await factory.deploy(
        rewardWei,
        halvingNum,
        targetTimeNum,
        initialTargetBig,
        basePriceUsd8,
        {
          value: fundWei,
        }
      );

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

  const handleUpdateCoinPrice = async (priceUsdInput: string) => {
    if (!stats || !activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setUpdatingPrice(true);
    setAdminActionMsg(null);
    try {
      const nextUsd8 = usdToUsd8(priceUsdInput.trim());
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const contract = new Contract(stats.address, TATA_POW_MINER_ABI, signer);
      const tx = await contract.updateCoinPriceUsd(nextUsd8);
      setAdminActionMsg(`Updating TATA price to $${priceUsdInput} on-chain (${shortHash(tx.hash)})...`);
      await tx.wait(1);
      setAdminActionMsg(`Coin price updated to $${priceUsdInput}! Block reward automatically adjusted.`);
      await loadPoolStats(stats.address);
    } catch (err) {
      setAdminActionMsg(err instanceof Error ? err.message : 'Coin price update failed');
    } finally {
      setUpdatingPrice(false);
    }
  };

  const handleSaveRewardSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stats || !activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setSavingReward(true);
    setAdminActionMsg(null);
    try {
      const rewardWei = parseEther(editInitialReward.trim());
      const halvingNum = BigInt(editHalvingInterval.trim());
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const contract = new Contract(stats.address, TATA_POW_MINER_ABI, signer);
      const tx = await contract.updateRewardSettings(rewardWei, halvingNum);
      setAdminActionMsg(`Saving reward & halving settings (${shortHash(tx.hash)})...`);
      await tx.wait(1);
      setAdminActionMsg(`Updated block reward to ${editInitialReward} TATA and halving to ${editHalvingInterval} blocks!`);
      await loadPoolStats(stats.address);
    } catch (err) {
      setAdminActionMsg(err instanceof Error ? err.message : 'Failed to update reward settings');
    } finally {
      setSavingReward(false);
    }
  };

  const handleSaveDifficultySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stats || !activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setSavingDifficulty(true);
    setAdminActionMsg(null);
    try {
      const targetTimeNum = BigInt(editTargetBlockTime.trim());
      const nextTarget = BigInt(DIFFICULTY_PRESETS[editDifficultyPreset].target);
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const contract = new Contract(stats.address, TATA_POW_MINER_ABI, signer);
      const tx = await contract.updateDifficultySettings(targetTimeNum, nextTarget);
      setAdminActionMsg(`Updating difficulty & block time (${shortHash(tx.hash)})...`);
      await tx.wait(1);
      setAdminActionMsg(`Updated difficulty to ${editDifficultyPreset.toUpperCase()} and target block time to ${editTargetBlockTime}s!`);
      await loadPoolStats(stats.address);
    } catch (err) {
      setAdminActionMsg(err instanceof Error ? err.message : 'Failed to update difficulty settings');
    } finally {
      setSavingDifficulty(false);
    }
  };

  const handleSaveRefPrice = async () => {
    if (!stats || !activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setSavingRefPrice(true);
    setAdminActionMsg(null);
    try {
      const nextRefUsd8 = usdToUsd8(editRefPriceUsd.trim());
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const contract = new Contract(stats.address, TATA_POW_MINER_ABI, signer);
      const tx = await contract.updateReferencePriceUsd(nextRefUsd8);
      setAdminActionMsg(`Updating base reference price to $${editRefPriceUsd} (${shortHash(tx.hash)})...`);
      await tx.wait(1);
      setAdminActionMsg(`Base reference price updated to $${editRefPriceUsd}!`);
      await loadPoolStats(stats.address);
    } catch (err) {
      setAdminActionMsg(err instanceof Error ? err.message : 'Failed to update base reference price');
    } finally {
      setSavingRefPrice(false);
    }
  };

  const handleSetPriceOracle = async () => {
    if (!stats || !activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setSavingOracle(true);
    setAdminActionMsg(null);
    try {
      const oracleChecksum = getAddress(editOracleAddr.trim());
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const contract = new Contract(stats.address, TATA_POW_MINER_ABI, signer);
      const tx = await contract.setPriceOracle(oracleChecksum);
      setAdminActionMsg(`Updating price oracle to ${shortHash(oracleChecksum)} (${shortHash(tx.hash)})...`);
      await tx.wait(1);
      setAdminActionMsg(`Price oracle updated to ${oracleChecksum}!`);
      await loadPoolStats(stats.address);
    } catch (err) {
      setAdminActionMsg(err instanceof Error ? err.message : 'Failed to update price oracle');
    } finally {
      setSavingOracle(false);
    }
  };

  const handleWithdrawReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stats || !activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setWithdrawing(true);
    setAdminActionMsg(null);
    try {
      const amountWei = parseEther(withdrawAmount.trim());
      const recipient = getAddress((withdrawTo.trim() || walletAccount).trim());
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const contract = new Contract(stats.address, TATA_POW_MINER_ABI, signer);
      const tx = await contract.withdrawExcessReserve(amountWei, recipient);
      setAdminActionMsg(`Withdrawing ${withdrawAmount} TATA to ${shortHash(recipient)} (${shortHash(tx.hash)})...`);
      await tx.wait(1);
      setAdminActionMsg(`Withdrew ${withdrawAmount} TATA to ${shortHash(recipient)}!`);
      setWithdrawAmount('');
      await Promise.all([loadPoolStats(stats.address), onRefreshWallet()]);
    } catch (err) {
      setAdminActionMsg(err instanceof Error ? err.message : 'Withdraw reserve failed');
    } finally {
      setWithdrawing(false);
    }
  };

  const shareUrl =
    typeof window !== 'undefined' && stats
      ? `${window.location.origin}/?miner=${stats.address}`
      : '';

  const cliScript = `// TataService Blockchain (Chain ID 810161) - 24/7 PoW CLI Miner
// Setup: npm install ethers
import { Contract, JsonRpcProvider, Wallet, getBytes, keccak256 } from 'ethers';

const RPC_URL = 'https://rpctata.duckdns.org/rpc';
const MINER_CONTRACT = '${stats?.address || '0xYOUR_DEPLOYED_TATA_POW_MINER_ADDRESS'}';
const PRIVATE_KEY = process.env.MINER_PRIVATE_KEY; // Gas worker private key
const REWARD_TO = process.env.REWARD_ADDRESS || ''; // Optional cold wallet address

const ABI = [
  'function getMiningInfo() view returns (bytes32,uint256,uint256,uint256,uint256,uint256,uint256,bool,uint256,uint256)',
  'function mineFor(address beneficiary, uint256 nonce) returns (uint256)'
];

async function main() {
  if (!PRIVATE_KEY) throw new Error('Set MINER_PRIVATE_KEY env var first');
  const provider = new JsonRpcProvider(RPC_URL, 810161, { staticNetwork: true });
  const wallet = new Wallet(PRIVATE_KEY, provider);
  const beneficiary = REWARD_TO || wallet.address;
  const miner = new Contract(MINER_CONTRACT, ABI, wallet);
  console.log('Mining rewards to:', beneficiary);

  while (true) {
    const [challenge, target, reward, epoch, , poolBal, diff, paused] = await miner.getMiningInfo();
    if (paused || poolBal === 0n || reward === 0n) {
      console.log('Pool paused or empty. Waiting 15s...');
      await new Promise((r) => setTimeout(r, 15000));
      continue;
    }
    const buf = new Uint8Array(84);
    buf.set(getBytes(challenge), 0);
    buf.set(getBytes(beneficiary), 32);
    console.log(\`Epoch #\${epoch} | Difficulty: \${diff}x | Searching...\`);

    let nonce = BigInt(Math.floor(Math.random() * 1e10));
    let hashes = 0;
    const t0 = Date.now();
    while (true) {
      let tmp = nonce;
      for (let b = 83; b >= 52; b--) {
        buf[b] = Number(tmp & 0xffn);
        tmp >>= 8n;
        if (tmp === 0n && b <= 75) { buf.fill(0, 52, b); break; }
      }
      const digest = keccak256(buf);
      hashes++;
      if (BigInt(digest) <= target) {
        const rate = Math.round(hashes / Math.max(1, (Date.now() - t0) / 1000));
        console.log(\`FOUND! Nonce=\${nonce} | \${hashes} hashes (\${rate} H/s)\`);
        const tx = await miner.mineFor(beneficiary, nonce);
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
              Multi-thread keccak256 Proof-of-Work mining with auto-difficulty, halving, and continuous auto-claim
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
      <div className={`grid ${canManagePool ? 'grid-cols-3 max-w-xl' : 'grid-cols-2 max-w-md'} gap-1 p-1 bg-slate-200/70 rounded-lg`}>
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
        {canManagePool && (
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
        )}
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
              {canManagePool ? (
                <>
                  <p className="text-xs text-slate-500 max-w-lg mx-auto">
                    Deploy the official TataPoWMiner contract with your 1,000,000 TATA reserve, or paste an existing pool address above.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('deploy')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Deploy &amp; Fund Mining Pool</span>
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-500 max-w-lg mx-auto">
                    Official Mining Pool deployment is restricted to the TataService Owner wallet (
                    <span className="font-mono text-slate-700">{shortHash(TATA_CHAIN_CONFIG.ownerAddress, 6, 4)}</span>
                    ). Connect the owner wallet to deploy, or paste a deployed pool address above to start mining.
                  </p>
                  {!walletAccount && (
                    <button
                      type="button"
                      onClick={onOpenWalletModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>Connect Wallet</span>
                    </button>
                  )}
                </>
              )}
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
                  <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                    Price {formatUsd8(stats.currentPriceUsd8)} · Era #{stats.halvingEra.toString()}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <div className="text-xs text-slate-500">Blocks Mined (Next Halving)</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                    #{stats.epochCount.toString()}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      / #{stats.nextHalvingEpoch.toString()}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                    Paid: {Number(formatEther(stats.totalMinedWei)).toLocaleString(undefined, { maximumFractionDigits: 2 })} TATA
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

              {/* Bitcoin-Style Halving + Price-Scaled Reward Strip */}
              <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-900">
                    Bitcoin-Style Halving &amp; Price-Inverse Reward Active
                  </div>
                  <div className="text-slate-500">
                    Base Price {formatUsd8(stats.referencePriceUsd8)} → Era Reward{' '}
                    <span className="font-mono font-medium text-slate-800">
                      {Number(formatEther(stats.eraRewardWei)).toLocaleString(undefined, { maximumFractionDigits: 4 })} TATA
                    </span>{' '}
                    · At Current Price {formatUsd8(stats.currentPriceUsd8)} → Live Reward{' '}
                    <span className="font-mono font-semibold text-teal-700">
                      {Number(formatEther(stats.currentRewardWei)).toLocaleString(undefined, { maximumFractionDigits: 4 })} TATA
                    </span>{' '}
                    (halves every {stats.halvingInterval.toString()} blocks)
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-600">
                  {[1n, 2n, 5n, 10n].map((mult) => {
                    const simPrice = stats.referencePriceUsd8 * mult;
                    const simReward = stats.eraRewardWei / mult;
                    return (
                      <span key={mult.toString()} className="px-2 py-1 rounded bg-slate-50 border border-slate-200">
                        {formatUsd8(simPrice)} → {Number(formatEther(simReward)).toLocaleString(undefined, { maximumFractionDigits: 2 })} TATA
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Miner Workspace & Leaderboard */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-teal-700" />
                        <h2 className="text-sm font-semibold text-slate-900">Multi-Thread Web Worker Miner</h2>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                          <span>CPU Threads:</span>
                          <select
                            disabled={isMining}
                            value={threadCount}
                            onChange={(e) => setThreadCount(Number(e.target.value))}
                            className="px-2 py-1 text-xs font-mono bg-slate-50 border border-slate-300 rounded"
                          >
                            {[1, 2, 4, 6, 8]
                              .filter((n) => n <= maxHardwareThreads || n === 1)
                              .map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={continuousMode}
                            onChange={(e) => setContinuousMode(e.target.checked)}
                            className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                          />
                          <span>Continuous</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                        <div className="text-[11px] text-slate-500">Live Hashrate</div>
                        <div className="mt-0.5 text-base font-mono font-bold tabular-nums text-slate-900">
                          {hashRate >= 1000
                            ? `${(hashRate / 1000).toFixed(2)} kH/s`
                            : `${hashRate.toLocaleString()} H/s`}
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

                    {/* Auto-Miner Gas Key Panel */}
                    <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                          <Zap className="w-3.5 h-3.5 text-teal-700" />
                          <span>Zero-Popup Auto-Claim Mode</span>
                        </div>
                        {workerAddress ? (
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={useAutoGasKey}
                              onChange={(e) => setUseAutoGasKey(e.target.checked)}
                              className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                            />
                            <span>Use Gas Key ({workerBalanceTata ? `${Number(workerBalanceTata).toFixed(4)} TATA` : '...'})</span>
                          </label>
                        ) : (
                          <button
                            type="button"
                            onClick={handleGenerateWorkerKey}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Enable Auto-Miner Key</span>
                          </button>
                        )}
                      </div>
                      {workerAddress && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                          <span className="font-mono">
                            Worker Gas Addr: {shortHash(workerAddress, 8, 6)} · Pays rewards directly to{' '}
                            {walletAccount ? shortHash(walletAccount, 6, 4) : 'your wallet'}
                          </span>
                          <button
                            type="button"
                            disabled={toppingUpGas}
                            onClick={() => void handleTopUpWorkerGas()}
                            className="px-2.5 py-1 font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded"
                          >
                            {toppingUpGas ? 'Sending...' : '+ Top Up 0.05 TATA Gas'}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Primary Action Controls */}
                    <div className="flex flex-wrap gap-3">
                      {!walletAccount ? (
                        <button
                          type="button"
                          onClick={onOpenWalletModal}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                        >
                          <Wallet className="w-4 h-4" />
                          <span>Connect Wallet to Start Mining</span>
                        </button>
                      ) : !useAutoGasKey && !isTataNetwork ? (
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
                          onClick={() => void handleStartMining()}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
                        >
                          <Play className="w-4 h-4" />
                          <span>{claiming ? 'Claiming Block...' : 'Start Mining TATA'}</span>
                        </button>
                      )}

                      {foundSolution && !claiming && (
                        <button
                          type="button"
                          onClick={() =>
                            void submitMinedNonce(foundSolution.nonce, stats.address, useAutoGasKey && Boolean(workerPk))
                          }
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
                </div>

                {/* Sidebar: Recent Mined Blocks + Top Miners Leaderboard */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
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
                      <div className="divide-y divide-slate-100 max-h-[260px] overflow-y-auto">
                        {recentMined.slice(0, 12).map((m) => (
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

                  {leaderboard.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
                        <Award className="w-4 h-4 text-teal-700" />
                        <h2 className="text-sm font-semibold text-slate-900">Top Miners Leaderboard</h2>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {leaderboard.slice(0, 8).map((row, idx) => (
                          <div key={row.miner} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-mono text-slate-400 w-5">#{idx + 1}</span>
                              <button
                                type="button"
                                onClick={() => onSelectAddress(row.miner)}
                                className="font-mono text-teal-700 hover:underline truncate"
                              >
                                {shortHash(row.miner, 8, 6)}
                              </button>
                            </div>
                            <div className="text-right font-mono shrink-0 tabular-nums">
                              <span className="text-slate-600 mr-2">{row.blocks} blk</span>
                              <span className="font-semibold text-slate-900">
                                {Number(formatEther(row.totalWei)).toLocaleString(undefined, { maximumFractionDigits: 2 })} TATA
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: DEPLOY & FUND MINING CONTRACT (OWNER ONLY) */}
      {activeTab === 'deploy' && canManagePool && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Initial Block Reward (TATA)
                </label>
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mining Reserve Deducted from Wallet (TATA)
                </label>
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bitcoin Halving Interval (Blocks, min 100)
                </label>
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Base Coin Price (USD — Reward scales down if price rises)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.000001"
                  required
                  value={deployBasePriceUsd}
                  onChange={(e) => setDeployBasePriceUsd(e.target.value)}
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
            </div>

            {/* Live Bitcoin-style Halving & Price-Scaling Preview */}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="font-semibold text-slate-900">
                Bitcoin-Style Emission &amp; Price Reward Schedule
              </div>
              <div className="text-slate-600 leading-relaxed">
                Pool Reserve:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {Number(deployInitialFund || 0).toLocaleString()} TATA
                </span>{' '}
                (10 Lakh TATA preset) · Halving:{' '}
                <span className="font-mono text-slate-800">
                  {Number(deployReward || 0)} → {Number(deployReward || 0) / 2} → {Number(deployReward || 0) / 4} →{' '}
                  {Number(deployReward || 0) / 8} TATA
                </span>{' '}
                every <span className="font-mono">{Number(deployHalving || 0).toLocaleString()}</span> blocks.
              </div>
              <div className="text-slate-600">
                If coin price rises above{' '}
                <span className="font-mono font-semibold text-slate-900">${deployBasePriceUsd || '0.01'}</span>: 2× price →{' '}
                <span className="font-mono">{Number(deployReward || 0) / 2} TATA</span> · 5× price →{' '}
                <span className="font-mono">{Number(deployReward || 0) / 5} TATA</span> · 10× price →{' '}
                <span className="font-mono">{Number(deployReward || 0) / 10} TATA</span>.
              </div>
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

                {(isOwner ||
                  (walletAccount && stats.priceOracle.toLowerCase() === walletAccount.toLowerCase())) && (
                  <div className="pt-4 border-t border-slate-100 space-y-4">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Pencil className="w-3.5 h-3.5 text-teal-700" />
                      <span>Edit TataPoWMiner Settings</span>
                    </div>

                    {!isTataNetwork && (
                      <button
                        type="button"
                        onClick={() => void onSwitchToTataChain()}
                        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md"
                      >
                        <Network className="w-3.5 h-3.5" />
                        <span>Switch Wallet to Chain 810161 to Save Edits</span>
                      </button>
                    )}

                    {/* 1. Edit Coin Price (USD) */}
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Edit Coin Price (USD) — Price ↑ = Reward ↓
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="any"
                          min="0.000001"
                          value={newCoinPriceUsd}
                          onChange={(e) => setNewCoinPriceUsd(e.target.value)}
                          className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                        />
                        <button
                          type="button"
                          disabled={updatingPrice}
                          onClick={() => void handleUpdateCoinPrice(newCoinPriceUsd)}
                          className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md whitespace-nowrap"
                        >
                          {updatingPrice ? 'Saving...' : 'Save Price'}
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {['0.01', '0.02', '0.05', '0.10', '1.00'].map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setNewCoinPriceUsd(p)}
                            className="px-2 py-1 text-[11px] font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded border border-slate-200"
                          >
                            ${p}
                          </button>
                        ))}
                      </div>
                    </div>

                    {isOwner && (
                      <>
                        {!stats.supportsEditing && (
                          <div className="p-2.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                            This deployed contract ({shortHash(stats.address, 6, 4)}) supports live{' '}
                            <span className="font-semibold">Price Edit, Fund, Pause/Resume &amp; Withdraw Reserve</span>.
                            Deploy a fresh TataPoWMiner to unlock in-place editing of Reward, Halving &amp; Difficulty.
                          </div>
                        )}

                        {/* 2. Edit Block Reward & Halving Interval */}
                        <form onSubmit={handleSaveRewardSettings} className="space-y-2 pt-2 border-t border-slate-100">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                Edit Block Reward (TATA)
                              </label>
                              <input
                                type="number"
                                step="any"
                                min="0.0001"
                                disabled={!stats.supportsEditing}
                                value={editInitialReward}
                                onChange={(e) => setEditInitialReward(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                Edit Halving (Blocks)
                              </label>
                              <input
                                type="number"
                                min="100"
                                disabled={!stats.supportsEditing}
                                value={editHalvingInterval}
                                onChange={(e) => setEditHalvingInterval(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </div>
                          </div>
                          <button
                            type="submit"
                            disabled={!stats.supportsEditing || savingReward}
                            className="w-full px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md"
                          >
                            {savingReward ? 'Saving Reward Settings...' : 'Save Reward & Halving'}
                          </button>
                        </form>

                        {/* 3. Edit Difficulty & Block Time */}
                        <form onSubmit={handleSaveDifficultySettings} className="space-y-2 pt-2 border-t border-slate-100">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                Edit Difficulty
                              </label>
                              <select
                                disabled={!stats.supportsEditing}
                                value={editDifficultyPreset}
                                onChange={(e) => setEditDifficultyPreset(e.target.value as 'easy' | 'medium' | 'hard')}
                                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-500"
                              >
                                <option value="easy">Easy (Phone ~1-3s)</option>
                                <option value="medium">Medium (~5-15s)</option>
                                <option value="hard">Hard (Server/Rig)</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                                Block Time (Sec)
                              </label>
                              <input
                                type="number"
                                min="5"
                                max="600"
                                disabled={!stats.supportsEditing}
                                value={editTargetBlockTime}
                                onChange={(e) => setEditTargetBlockTime(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </div>
                          </div>
                          <button
                            type="submit"
                            disabled={!stats.supportsEditing || savingDifficulty}
                            className="w-full px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md"
                          >
                            {savingDifficulty ? 'Saving Difficulty...' : 'Save Difficulty & Block Time'}
                          </button>
                        </form>

                        {/* 4. Edit Base Price & Price Oracle */}
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">
                              Edit Base Reference Price (USD)
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="number"
                                step="any"
                                min="0.000001"
                                disabled={!stats.supportsEditing}
                                value={editRefPriceUsd}
                                onChange={(e) => setEditRefPriceUsd(e.target.value)}
                                className="flex-1 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-500"
                              />
                              <button
                                type="button"
                                disabled={!stats.supportsEditing || savingRefPrice}
                                onClick={() => void handleSaveRefPrice()}
                                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md whitespace-nowrap"
                              >
                                {savingRefPrice ? 'Saving...' : 'Save Base'}
                              </button>
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">
                              Edit Price Oracle Address
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={editOracleAddr}
                                onChange={(e) => setEditOracleAddr(e.target.value)}
                                placeholder="0x..."
                                className="flex-1 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                              />
                              <button
                                type="button"
                                disabled={savingOracle}
                                onClick={() => void handleSetPriceOracle()}
                                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md whitespace-nowrap"
                              >
                                {savingOracle ? 'Saving...' : 'Set Oracle'}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* 5. Withdraw Reserve (TATA) */}
                        <form onSubmit={handleWithdrawReserve} className="space-y-2 pt-2 border-t border-slate-100">
                          <div className="flex items-center justify-between">
                            <label className="block text-[11px] font-medium text-slate-700">
                              Withdraw Pool Reserve (TATA)
                            </label>
                            <button
                              type="button"
                              onClick={() => setWithdrawAmount(formatEther(stats.poolBalanceWei))}
                              className="text-[11px] font-mono text-teal-700 hover:underline"
                            >
                              Max ({Number(formatEther(stats.poolBalanceWei)).toLocaleString(undefined, { maximumFractionDigits: 2 })})
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="number"
                              step="any"
                              min="0.0001"
                              required
                              placeholder="Amount TATA"
                              value={withdrawAmount}
                              onChange={(e) => setWithdrawAmount(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                            />
                            <input
                              type="text"
                              placeholder={`To (${walletAccount ? shortHash(walletAccount, 6, 4) : '0x...'})`}
                              value={withdrawTo}
                              onChange={(e) => setWithdrawTo(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={withdrawing || stats.poolBalanceWei === 0n}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-50 border border-red-200 rounded-md"
                          >
                            <ArrowDownToLine className="w-3.5 h-3.5" />
                            <span>{withdrawing ? 'Withdrawing TATA...' : 'Withdraw Reserve to Wallet'}</span>
                          </button>
                        </form>

                        {/* 6. Pause / Resume */}
                        <div className="pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => void handleTogglePause()}
                            className={`w-full px-4 py-2 text-xs font-medium rounded-md border ${
                              stats.paused
                                ? 'text-white bg-emerald-700 hover:bg-emerald-800 border-emerald-700'
                                : 'text-slate-700 bg-slate-100 hover:bg-slate-200 border-slate-300'
                            }`}
                          >
                            {stats.paused ? 'Resume Mining Pool (Currently Paused)' : 'Pause Mining Pool'}
                          </button>
                        </div>
                      </>
                    )}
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
                Run this script on any PC, Linux VPS, or Android Termux to mine TATA continuously and send rewards directly to your main wallet.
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
