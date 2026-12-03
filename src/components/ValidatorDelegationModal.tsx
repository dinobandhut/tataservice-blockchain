import React, { useCallback, useEffect, useState } from 'react';
import {
  BrowserProvider,
  Contract,
  ContractFactory,
  JsonRpcProvider,
  formatEther,
  getAddress,
  isAddress,
  parseEther,
} from 'ethers';
import {
  ArrowDownToLine,
  Check,
  Coins,
  Copy,
  Network,
  Plus,
  RefreshCw,
  Rocket,
  RotateCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { TATA_CHAIN_CONFIG, saveDelegationAddress } from '../config/chain';
import {
  TATA_VALIDATOR_DELEGATION_ABI,
  TATA_VALIDATOR_DELEGATION_BYTECODE,
} from '../contracts/tataValidatorDelegationArtifact';
import { EthereumProvider } from '../hooks/useMetaMask';
import { shortHash } from './Formatters';

export type DelegationActionTab = 'stake' | 'addCoin' | 'renew' | 'unstake' | 'claim';

export interface SelectedValidatorTarget {
  validatorIndex: number;
  pubkey: string;
  status: string;
  actualBalanceGwei: string;
}

interface PositionState {
  stakedWei: bigint;
  pendingRewardWei: bigint;
  pendingUnstakeWei: bigint;
  unstakeUnlockAt: number;
  renewedUntil: number;
  renewalCount: number;
  poolTotalStakedWei: bigint;
  poolDelegatorCount: number;
  aprBps: number;
  minStakeWei: bigint;
  renewalTermSeconds: number;
  unbondingSeconds: number;
  rewardReserveWei: bigint;
  contractOwner: string;
  paused: boolean;
}

function formatTataDisplay(wei: bigint, decimals = 4): string {
  const num = Number(formatEther(wei));
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

function formatUnixDate(seconds: number): string {
  if (!seconds || seconds <= 0) return 'Not started';
  return new Date(seconds * 1000).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatDuration(seconds: number): string {
  if (seconds <= 0) return 'Instant';
  if (seconds < 3600) return `${Math.ceil(seconds / 60)} min`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hrs`;
  return `${Math.round(seconds / 86400)} days`;
}

export function ValidatorDelegationModal({
  target,
  delegationAddr,
  onChangeDelegationAddr,
  rpcUrl,
  walletAccount,
  activeProvider,
  isReadOnly,
  isTataNetwork,
  onOpenWalletModal,
  onSwitchToTataChain,
  onRefreshWallet,
  onClose,
}: {
  target: SelectedValidatorTarget;
  delegationAddr: string;
  onChangeDelegationAddr: (addr: string) => void;
  rpcUrl: string;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  onOpenWalletModal: () => void;
  onSwitchToTataChain: () => Promise<void>;
  onRefreshWallet: () => Promise<void>;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<DelegationActionTab>('stake');
  const [draftContractAddr, setDraftContractAddr] = useState(delegationAddr);
  const [deployReserveTata, setDeployReserveTata] = useState('1000');

  const [position, setPosition] = useState<PositionState | null>(null);
  const [loadingState, setLoadingState] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [showCustomVaultInput, setShowCustomVaultInput] = useState(false);
  const [copiedVault, setCopiedVault] = useState(false);

  const [stakeTata, setStakeTata] = useState('10');
  const [addCoinTata, setAddCoinTata] = useState('5');
  const [unstakeTata, setUnstakeTata] = useState('');
  const [fundReserveTata, setFundReserveTata] = useState('500');

  useEffect(() => {
    setDraftContractAddr(delegationAddr);
  }, [delegationAddr]);

  const isChainOwner =
    Boolean(walletAccount) && walletAccount!.toLowerCase() === TATA_CHAIN_CONFIG.ownerAddress.toLowerCase();
  const isVaultOwner =
    Boolean(position?.contractOwner && walletAccount) &&
    position!.contractOwner.toLowerCase() === walletAccount!.toLowerCase();

  const loadPosition = useCallback(
    async (addrOverride?: string) => {
      const targetAddr = (addrOverride ?? delegationAddr).trim();
      if (!targetAddr) {
        setPosition(null);
        return;
      }
      if (!isAddress(targetAddr)) {
        setMsg({ type: 'error', text: 'Enter a valid 42-character TataValidatorDelegation contract address.' });
        return;
      }

      const checksum = getAddress(targetAddr);
      setLoadingState(true);
      try {
        const provider = new JsonRpcProvider(rpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
          staticNetwork: true,
        });
        const code = await provider.getCode(checksum);
        if (code === '0x') {
          throw new Error('No TataValidatorDelegation contract deployed at this address.');
        }
        const contract = new Contract(checksum, TATA_VALIDATOR_DELEGATION_ABI, provider);
        const queryUser = walletAccount && isAddress(walletAccount) ? getAddress(walletAccount) : '0x0000000000000000000000000000000000000000';

        const [
          posTuple,
          aprBps,
          minStakeWei,
          renewalTermSeconds,
          unbondingSeconds,
          rewardReserveWei,
          contractOwner,
          paused,
        ] = await Promise.all([
          contract.getDelegatorPosition(BigInt(target.validatorIndex), queryUser) as Promise<
            [bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint]
          >,
          contract.aprBps() as Promise<bigint>,
          contract.minStakeWei() as Promise<bigint>,
          contract.renewalTermSeconds() as Promise<bigint>,
          contract.unbondingSeconds() as Promise<bigint>,
          contract.rewardReserveWei() as Promise<bigint>,
          contract.owner() as Promise<string>,
          contract.paused() as Promise<boolean>,
        ]);

        setPosition({
          stakedWei: BigInt(posTuple[0]),
          pendingRewardWei: BigInt(posTuple[1]),
          pendingUnstakeWei: BigInt(posTuple[2]),
          unstakeUnlockAt: Number(posTuple[3]),
          renewedUntil: Number(posTuple[4]),
          renewalCount: Number(posTuple[5]),
          poolTotalStakedWei: BigInt(posTuple[6]),
          poolDelegatorCount: Number(posTuple[7]),
          aprBps: Number(aprBps),
          minStakeWei: BigInt(minStakeWei),
          renewalTermSeconds: Number(renewalTermSeconds),
          unbondingSeconds: Number(unbondingSeconds),
          rewardReserveWei: BigInt(rewardReserveWei),
          contractOwner,
          paused: Boolean(paused),
        });
        saveDelegationAddress(checksum);
        onChangeDelegationAddr(checksum);
      } catch (err) {
        setPosition(null);
        setMsg({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to query TataValidatorDelegation contract.',
        });
      } finally {
        setLoadingState(false);
      }
    },
    [delegationAddr, onChangeDelegationAddr, rpcUrl, target.validatorIndex, walletAccount]
  );

  useEffect(() => {
    if (delegationAddr && isAddress(delegationAddr)) {
      void loadPosition(delegationAddr);
    }
  }, [delegationAddr, walletAccount, target.validatorIndex, loadPosition]);

  const requireSigner = async () => {
    if (!activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      throw new Error('Connect a signing wallet (MetaMask, Trust Wallet, OKX, etc.) first.');
    }
    if (!isTataNetwork) {
      await onSwitchToTataChain();
      throw new Error('Switch your wallet to TataService Blockchain (Chain 810161) and try again.');
    }
    const browserProvider = new BrowserProvider(activeProvider);
    return browserProvider.getSigner();
  };

  const handleDeployVault = async () => {
    setMsg(null);
    setBusy(true);
    try {
      const signer = await requireSigner();
      if (!isChainOwner) {
        throw new Error('Only the official owner wallet can deploy the shared Delegation Vault.');
      }
      const reserveWei = deployReserveTata.trim() ? parseEther(deployReserveTata.trim()) : 0n;
      setMsg({ type: 'info', text: 'Confirm TataValidatorDelegation deployment in your wallet...' });
      const factory = new ContractFactory(
        TATA_VALIDATOR_DELEGATION_ABI,
        TATA_VALIDATOR_DELEGATION_BYTECODE,
        signer
      );
      const deployed = await factory.deploy(TATA_CHAIN_CONFIG.ownerAddress, { value: reserveWei });
      setMsg({
        type: 'info',
        text: `Deploying Delegation Vault (${shortHash(deployed.deploymentTransaction()?.hash ?? '')})...`,
      });
      await deployed.waitForDeployment();
      const addr = await deployed.getAddress();
      saveDelegationAddress(addr);
      onChangeDelegationAddr(addr);
      setDraftContractAddr(addr);
      setMsg({ type: 'success', text: `Delegation Vault deployed at ${addr}!` });
      await Promise.all([loadPosition(addr), onRefreshWallet()]);
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Deployment failed.' });
    } finally {
      setBusy(false);
    }
  };

  const runContractTx = async (
    actionLabel: string,
    fn: (contract: Contract) => Promise<{ hash: string; wait: (confirms?: number) => Promise<unknown> }>
  ) => {
    if (!delegationAddr || !isAddress(delegationAddr)) {
      setMsg({ type: 'error', text: 'Load or deploy the TataValidatorDelegation contract first.' });
      return;
    }
    setMsg(null);
    setBusy(true);
    try {
      const signer = await requireSigner();
      const contract = new Contract(delegationAddr, TATA_VALIDATOR_DELEGATION_ABI, signer);
      setMsg({ type: 'info', text: `Confirm ${actionLabel} in your wallet...` });
      const tx = await fn(contract);
      setMsg({ type: 'info', text: `${actionLabel} submitted (${shortHash(tx.hash)})...` });
      await tx.wait(1);
      setMsg({ type: 'success', text: `${actionLabel} confirmed on-chain!` });
      await Promise.all([loadPosition(delegationAddr), onRefreshWallet()]);
    } catch (err) {
      setMsg({
        type: 'error',
        text: err instanceof Error ? err.message : `${actionLabel} failed.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleStake = (e: React.FormEvent) => {
    e.preventDefault();
    const wei = parseEther(stakeTata.trim() || '0');
    void runContractTx(`Stake ${stakeTata} TATA on Validator #${target.validatorIndex}`, (c) =>
      c.stake(BigInt(target.validatorIndex), target.pubkey, { value: wei })
    );
  };

  const handleAddCoin = (e: React.FormEvent) => {
    e.preventDefault();
    const wei = parseEther(addCoinTata.trim() || '0');
    if (position && position.stakedWei === 0n) {
      void runContractTx(`Initial Stake ${addCoinTata} TATA on Validator #${target.validatorIndex}`, (c) =>
        c.stake(BigInt(target.validatorIndex), target.pubkey, { value: wei })
      );
      return;
    }
    void runContractTx(`Add ${addCoinTata} TATA to Validator #${target.validatorIndex}`, (c) =>
      c.addCoin(BigInt(target.validatorIndex), { value: wei })
    );
  };

  const handleRenew = () => {
    void runContractTx(`Renew & Compound Validator #${target.validatorIndex} Stake`, (c) =>
      c.renewStake(BigInt(target.validatorIndex))
    );
  };

  const handleUnstake = (e: React.FormEvent) => {
    e.preventDefault();
    const wei = parseEther(unstakeTata.trim() || '0');
    void runContractTx(`Unstake ${unstakeTata} TATA from Validator #${target.validatorIndex}`, (c) =>
      c.unstake(BigInt(target.validatorIndex), wei)
    ).then(() => setUnstakeTata(''));
  };

  const handleClaimRewards = () => {
    void runContractTx(`Claim Rewards from Validator #${target.validatorIndex}`, (c) =>
      c.claimRewards(BigInt(target.validatorIndex))
    );
  };

  const handleClaimUnstaked = () => {
    void runContractTx(`Claim Unstaked TATA from Validator #${target.validatorIndex}`, (c) =>
      c.claimUnstaked(BigInt(target.validatorIndex))
    );
  };

  const handleClaimAll = () => {
    void runContractTx(`Claim All Available TATA from Validator #${target.validatorIndex}`, (c) =>
      c.claimAll(BigInt(target.validatorIndex))
    );
  };

  const handleFundReserve = (e: React.FormEvent) => {
    e.preventDefault();
    const wei = parseEther(fundReserveTata.trim() || '0');
    void runContractTx(`Fund ${fundReserveTata} TATA Reward Reserve`, (c) =>
      c.fundRewardReserve({ value: wei })
    );
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const unstakeUnlocked = Boolean(
    position && position.pendingUnstakeWei > 0n && nowSec >= position.unstakeUnlockAt
  );
  const claimableRewardWei = position
    ? position.pendingRewardWei <= position.rewardReserveWei
      ? position.pendingRewardWei
      : position.rewardReserveWei
    : 0n;
  const totalClaimableNowWei =
    claimableRewardWei + (unstakeUnlocked && position ? position.pendingUnstakeWei : 0n);

  const aprPercent = position ? (position.aprBps / 100).toFixed(2) : '12.00';
  const minStakeNum = position ? Number(formatEther(position.minStakeWei)) : 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-xl">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 sticky top-0 bg-white z-10">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900 truncate">
                Validator #{target.validatorIndex} Delegation
              </h2>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 font-mono">
              <span>BLS {shortHash(target.pubkey, 8, 6)}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-sans font-medium">{target.status}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{aprPercent}% APR</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delegation panel"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Wallet / Network Prompt */}
          {(!walletAccount || isReadOnly) && (
            <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-700">
                Connect your wallet to stake, add coins, renew, unstake, or claim TATA.
              </span>
              <button
                type="button"
                onClick={onOpenWalletModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Connect Wallet</span>
              </button>
            </div>
          )}

          {walletAccount && !isReadOnly && !isTataNetwork && (
            <button
              type="button"
              onClick={() => void onSwitchToTataChain()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md"
            >
              <Network className="w-4 h-4" />
              <span>Switch Wallet to TataService Blockchain (Chain 810161)</span>
            </button>
          )}

          {/* Delegation Vault Status Bar (Auto-connected for public users) */}
          <div className="space-y-2.5 pb-4 border-b border-slate-200">
            {position && !showCustomVaultInput ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-slate-500">Delegation Vault:</span>
                  <span className="font-mono font-medium text-slate-900">
                    {shortHash(delegationAddr, 8, 6)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(delegationAddr);
                      setCopiedVault(true);
                      setTimeout(() => setCopiedVault(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded"
                  >
                    {copiedVault ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-700" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCustomVaultInput(true)}
                  className="text-[11px] font-medium text-teal-700 hover:underline"
                >
                  Change Vault
                </button>
              </div>
            ) : (
              <>
                {!position && !isChainOwner && !showCustomVaultInput ? (
                  <div className="p-3 rounded-md bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                    <span>
                      The official Delegation Vault has not been deployed by the network owner yet. Once deployed, it connects automatically for all users.
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCustomVaultInput(true)}
                      className="text-[11px] font-semibold underline whitespace-nowrap"
                    >
                      Enter Address Manually
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                    <div className="flex-1">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        TataValidatorDelegation Contract Address
                      </label>
                      <input
                        type="text"
                        value={draftContractAddr}
                        onChange={(e) => setDraftContractAddr(e.target.value)}
                        placeholder="0x... (Deploy below as owner or paste vault address)"
                        className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={loadingState || !draftContractAddr.trim()}
                        onClick={() => {
                          setMsg(null);
                          setShowCustomVaultInput(false);
                          void loadPosition(draftContractAddr);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md whitespace-nowrap"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingState ? 'animate-spin' : ''}`} />
                        <span>Load</span>
                      </button>
                      {showCustomVaultInput && (
                        <button
                          type="button"
                          onClick={() => setShowCustomVaultInput(false)}
                          className="px-3 py-2 text-xs text-slate-600 border border-slate-300 rounded-md"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {!position && isChainOwner && (
              <div className="pt-2 flex flex-col sm:flex-row sm:items-end gap-2">
                <div className="sm:w-44">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Initial Reward Reserve (TATA)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={deployReserveTata}
                    onChange={(e) => setDeployReserveTata(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDeployVault()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>{busy ? 'Deploying...' : 'Deploy Delegation Contract (Owner)'}</span>
                </button>
              </div>
            )}
          </div>

          {/* 4-Column Position KPI Strip */}
          {position && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-200 text-xs">
              <div>
                <div className="text-slate-500">Your Staked</div>
                <div className="mt-1 font-mono font-semibold text-sm text-slate-900 tabular-nums">
                  {formatTataDisplay(position.stakedWei)} TATA
                </div>
              </div>
              <div>
                <div className="text-slate-500">Accrued Rewards</div>
                <div className="mt-1 font-mono font-semibold text-sm text-emerald-700 tabular-nums">
                  {formatTataDisplay(position.pendingRewardWei, 6)} TATA
                </div>
              </div>
              <div>
                <div className="text-slate-500">Pending Unstake</div>
                <div className="mt-1 font-mono font-semibold text-sm text-slate-900 tabular-nums">
                  {formatTataDisplay(position.pendingUnstakeWei)} TATA
                </div>
              </div>
              <div>
                <div className="text-slate-500">
                  Renewals ({position.renewalCount})
                </div>
                <div className="mt-1 font-mono font-medium text-xs text-slate-800">
                  {position.stakedWei > 0n ? formatUnixDate(position.renewedUntil) : 'No active stake'}
                </div>
              </div>
            </div>
          )}

          {/* 5 Workflow Tabs: Staking, Coin Add, Renewal, Unstaking, Claim */}
          <div className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['stake', 'Staking'],
                ['addCoin', 'Coin Add'],
                ['renew', 'Renewal'],
                ['unstake', 'Unstake'],
                ['claim', 'Claim'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveTab(key);
                  setMsg(null);
                }}
                className={`py-2 px-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                  activeTab === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Tab 1: Staking */}
          {activeTab === 'stake' && (
            <form onSubmit={handleStake} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    Stake Amount (TATA, min {minStakeNum} TATA)
                  </label>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    Pool Total: {position ? formatTataDisplay(position.poolTotalStakedWei) : '0'} TATA
                  </span>
                </div>
                <input
                  type="number"
                  min={minStakeNum}
                  step="any"
                  required
                  value={stakeTata}
                  onChange={(e) => setStakeTata(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-md"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {['10', '50', '100', '500'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setStakeTata(preset)}
                      className="px-2.5 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded"
                    >
                      {preset} TATA
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  Estimated yearly reward ({aprPercent}% APR):{' '}
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {((Number(stakeTata || 0) * Number(aprPercent)) / 100).toFixed(2)} TATA/yr
                  </span>
                </span>
                <span className="font-mono">
                  Unbonding: {position ? formatDuration(position.unbondingSeconds) : 'Instant'}
                </span>
              </div>
              <button
                type="submit"
                disabled={busy || !position}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{busy ? 'Processing...' : `Stake TATA on Validator #${target.validatorIndex}`}</span>
              </button>
            </form>
          )}

          {/* Tab 2: Coin Add (Top up existing stake) */}
          {activeTab === 'addCoin' && (
            <form onSubmit={handleAddCoin} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    Add More TATA Coins to Validator #{target.validatorIndex}
                  </label>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    Current: {position ? formatTataDisplay(position.stakedWei) : '0'} TATA
                  </span>
                </div>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={addCoinTata}
                  onChange={(e) => setAddCoinTata(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-md"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {['5', '25', '100', '250'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAddCoinTata(preset)}
                      className="px-2.5 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded"
                    >
                      +{preset} TATA
                    </button>
                  ))}
                </div>
              </div>
              <div className="text-xs text-slate-600 flex items-center justify-between">
                <span>New total stake after adding:</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {(
                    (position ? Number(formatEther(position.stakedWei)) : 0) + Number(addCoinTata || 0)
                  ).toLocaleString(undefined, { maximumFractionDigits: 4 })}{' '}
                  TATA
                </span>
              </div>
              <button
                type="submit"
                disabled={busy || !position}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {busy
                    ? 'Processing...'
                    : position && position.stakedWei === 0n
                      ? `Stake Initial ${addCoinTata || 0} TATA`
                      : `Add ${addCoinTata || 0} TATA Coins`}
                </span>
              </button>
            </form>
          )}

          {/* Tab 3: Renewal (Auto-compound rewards + extend term) */}
          {activeTab === 'renew' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Current Staked Principal</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {position ? formatTataDisplay(position.stakedWei) : '0'} TATA
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Rewards Auto-Compounded on Renewal</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    +{formatTataDisplay(claimableRewardWei, 6)} TATA
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">New Renewal Cycle</span>
                  <span className="font-mono text-slate-800">
                    +{position ? formatDuration(position.renewalTermSeconds) : '30 days'} from today
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <span className="font-medium text-slate-800">New Active Stake</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {position ? formatTataDisplay(position.stakedWei + claimableRewardWei) : '0'} TATA
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={busy || !position || position.stakedWei === 0n}
                onClick={handleRenew}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
              >
                <RotateCw className="w-4 h-4" />
                <span>{busy ? 'Renewing...' : 'Renew & Compound Stake'}</span>
              </button>
            </div>
          )}

          {/* Tab 4: Unstaking */}
          {activeTab === 'unstake' && (
            <form onSubmit={handleUnstake} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">Unstake Amount (TATA)</label>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    Available: {position ? formatTataDisplay(position.stakedWei) : '0'} TATA
                  </span>
                </div>
                <input
                  type="number"
                  min="0.0001"
                  step="any"
                  required
                  value={unstakeTata}
                  onChange={(e) => setUnstakeTata(e.target.value)}
                  placeholder="Enter amount to unstake"
                  className="w-full px-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-md"
                />
                {position && position.stakedWei > 0n && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[
                      { label: '25%', divisor: 4n },
                      { label: '50%', divisor: 2n },
                      { label: 'MAX', divisor: 1n },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setUnstakeTata(formatEther(position.stakedWei / opt.divisor))}
                        className="px-2.5 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="text-xs text-slate-600">
                After unstaking, go to the <span className="font-semibold text-slate-800">Claim</span> tab to
                withdraw your TATA to your wallet (Unbonding:{' '}
                <span className="font-mono">
                  {position ? formatDuration(position.unbondingSeconds) : 'Instant'}
                </span>
                ).
              </div>
              <button
                type="submit"
                disabled={busy || !position || position.stakedWei === 0n}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md"
              >
                <ArrowDownToLine className="w-4 h-4" />
                <span>{busy ? 'Unstaking...' : 'Unstake TATA'}</span>
              </button>
            </form>
          )}

          {/* Tab 5: Claim (Rewards + Unstaked TATA) */}
          {activeTab === 'claim' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Claimable Staking Rewards</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatTataDisplay(claimableRewardWei, 6)} TATA
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Pending Unstaked Principal</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {position ? formatTataDisplay(position.pendingUnstakeWei) : '0'} TATA{' '}
                    {position && position.pendingUnstakeWei > 0n && (
                      <span className="text-[11px] font-normal text-slate-500">
                        ({unstakeUnlocked ? 'Unlocked' : `Unlocks ${formatUnixDate(position.unstakeUnlockAt)}`})
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <span className="text-slate-500">Pool Reward Reserve</span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {position ? formatTataDisplay(position.rewardReserveWei) : '0'} TATA
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy || !position || totalClaimableNowWei === 0n}
                onClick={handleClaimAll}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
              >
                <Coins className="w-4 h-4" />
                <span>
                  {busy
                    ? 'Claiming...'
                    : `Claim All (${formatTataDisplay(totalClaimableNowWei, 4)} TATA)`}
                </span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy || !position || claimableRewardWei === 0n}
                  onClick={handleClaimRewards}
                  className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md"
                >
                  Claim Rewards Only
                </button>
                <button
                  type="button"
                  disabled={busy || !position || !unstakeUnlocked}
                  onClick={handleClaimUnstaked}
                  className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md"
                >
                  Claim Unstaked Only
                </button>
              </div>
            </div>
          )}

          {/* Owner Reserve Top-up (only visible to vault owner) */}
          {position && (isVaultOwner || isChainOwner) && (
            <form onSubmit={handleFundReserve} className="pt-4 border-t border-slate-200 flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[160px]">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Owner: Fund Reward Reserve (TATA)
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={fundReserveTata}
                  onChange={(e) => setFundReserveTata(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                Add Reward Reserve
              </button>
            </form>
          )}

          {/* Status Message */}
          {msg && (
            <div
              className={`p-3 rounded-md border text-xs break-all ${
                msg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : msg.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {msg.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
