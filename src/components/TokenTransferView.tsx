import React, { useCallback, useEffect, useState } from 'react';
import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  formatEther,
  formatUnits,
  getAddress,
  isAddress,
  parseEther,
  parseUnits,
} from 'ethers';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Network,
  PlusCircle,
  RefreshCw,
  Send,
  Trash2,
  Wallet,
} from 'lucide-react';
import { TATA_CHAIN_CONFIG } from '../config/chain';
import { EthereumProvider } from '../hooks/useMetaMask';
import { ExplorerTransaction, TataExplorerClient } from '../services/explorerClient';
import { AddressQrCard } from './AddressQrCard';
import { formatTata, formatUnixTimestamp, shortHash } from './Formatters';

const ERC20_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address owner) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)',
];

const SAVED_TOKENS_KEY = 'tataservice_saved_erc20_tokens';

interface SavedErc20Token {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
}

interface LoadedTokenState extends SavedErc20Token {
  balanceRaw: string;
  balanceFormatted: string;
}

function loadSavedTokens(): SavedErc20Token[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_TOKENS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedErc20Token[];
    return Array.isArray(parsed) ? parsed.filter((t) => isAddress(t.address)) : [];
  } catch {
    return [];
  }
}

function persistSavedTokens(list: SavedErc20Token[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SAVED_TOKENS_KEY, JSON.stringify(list));
}

export function TokenTransferView({
  client,
  rpcUrl,
  walletAccount,
  activeProvider,
  isReadOnly,
  isTataNetwork,
  balanceTata,
  initialRecipient,
  onOpenWalletModal,
  onSwitchToTataChain,
  onRefreshWallet,
  onSelectTx,
  onSelectAddress,
}: {
  client: TataExplorerClient;
  rpcUrl: string;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  balanceTata: string | null;
  initialRecipient?: string;
  onOpenWalletModal: () => void;
  onSwitchToTataChain: () => Promise<void>;
  onRefreshWallet: () => Promise<void>;
  onSelectTx: (hash: string) => void;
  onSelectAddress: (addr: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<'send' | 'receive'>('send');
  const [assetType, setAssetType] = useState<'native' | 'erc20'>('native');

  const [recipient, setRecipient] = useState(initialRecipient ?? '');
  const [amount, setAmount] = useState('');

  // ERC-20 state
  const [tokenAddressInput, setTokenAddressInput] = useState('');
  const [loadedToken, setLoadedToken] = useState<LoadedTokenState | null>(null);
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [savedTokens, setSavedTokens] = useState<SavedErc20Token[]>(() => loadSavedTokens());

  // Tx & history state
  const [sending, setSending] = useState(false);
  const [txStatus, setTxStatus] = useState<{ type: 'info' | 'success' | 'error'; message: string; hash?: string } | null>(
    null
  );
  const [recentTxs, setRecentTxs] = useState<ExplorerTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (initialRecipient) {
      setRecipient(initialRecipient);
      setActiveTab('send');
    }
  }, [initialRecipient]);

  const effectiveRpcUrl = (() => {
    if (typeof window === 'undefined') return rpcUrl;
    const host = window.location.hostname.toLowerCase();
    if ((host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1') && rpcUrl.includes(host)) {
      return 'https://exploretata.duckdns.org/rpc';
    }
    return rpcUrl;
  })();

  const loadRecentTransfers = useCallback(async () => {
    if (!walletAccount) {
      setRecentTxs([]);
      return;
    }
    setHistoryLoading(true);
    try {
      const detail = await client.getAddressDetail(walletAccount);
      setRecentTxs(detail.transactions ?? []);
    } catch {
      setRecentTxs([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [client, walletAccount]);

  useEffect(() => {
    void loadRecentTransfers();
  }, [loadRecentTransfers]);

  const inspectToken = useCallback(
    async (rawAddr: string, saveToList = true) => {
      const trimmed = rawAddr.trim();
      if (!isAddress(trimmed)) {
        setTokenError('Enter a valid 0x ERC-20 token contract address.');
        setLoadedToken(null);
        return;
      }
      const checksum = getAddress(trimmed);
      setTokenLoading(true);
      setTokenError(null);

      try {
        const provider = new JsonRpcProvider(effectiveRpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
          staticNetwork: true,
        });
        const code = await provider.getCode(checksum);
        if (code === '0x') {
          throw new Error('No smart contract found at this address on Chain 810161.');
        }

        const contract = new Contract(checksum, ERC20_ABI, provider);
        const [name, symbol, decimalsRaw, balRaw] = await Promise.all([
          (contract.name() as Promise<string>).catch(() => 'ERC-20 Token'),
          (contract.symbol() as Promise<string>).catch(() => 'TOKEN'),
          (contract.decimals() as Promise<bigint | number>).catch(() => 18),
          walletAccount ? (contract.balanceOf(walletAccount) as Promise<bigint>) : Promise.resolve(0n),
        ]);

        const decimals = Number(decimalsRaw);
        const nextToken: LoadedTokenState = {
          address: checksum,
          name,
          symbol,
          decimals,
          balanceRaw: balRaw.toString(),
          balanceFormatted: formatUnits(balRaw, decimals),
        };
        setLoadedToken(nextToken);
        setTokenAddressInput(checksum);

        if (saveToList) {
          setSavedTokens((prev) => {
            const filtered = prev.filter((item) => item.address.toLowerCase() !== checksum.toLowerCase());
            const updated = [{ address: checksum, name, symbol, decimals }, ...filtered].slice(0, 10);
            persistSavedTokens(updated);
            return updated;
          });
        }
      } catch (err) {
        setLoadedToken(null);
        setTokenError(err instanceof Error ? err.message : 'Unable to read ERC-20 token details');
      } finally {
        setTokenLoading(false);
      }
    },
    [effectiveRpcUrl, walletAccount]
  );

  useEffect(() => {
    if (assetType === 'erc20' && loadedToken && walletAccount) {
      void inspectToken(loadedToken.address, false);
    }
  }, [walletAccount, assetType]);

  const handleRemoveSavedToken = (addr: string) => {
    setSavedTokens((prev) => {
      const updated = prev.filter((item) => item.address.toLowerCase() !== addr.toLowerCase());
      persistSavedTokens(updated);
      return updated;
    });
  };

  const handleSetMax = () => {
    if (assetType === 'native') {
      if (!balanceTata) return;
      const numeric = Number(balanceTata);
      if (Number.isNaN(numeric) || numeric <= 0.002) {
        setAmount('0');
        return;
      }
      // Leave small gas buffer (0.002 TATA)
      const safeMax = Math.max(0, numeric - 0.002);
      setAmount(safeMax.toFixed(6).replace(/\.?0+$/, ''));
    } else if (loadedToken) {
      setAmount(loadedToken.balanceFormatted);
    }
  };

  const handleAddTokenToWallet = async () => {
    if (!activeProvider || !loadedToken) return;
    try {
      await activeProvider.request({
        method: 'wallet_watchAsset',
        params: {
          type: 'ERC20',
          options: {
            address: loadedToken.address,
            symbol: loadedToken.symbol.slice(0, 11),
            decimals: loadedToken.decimals,
          },
        } as unknown as Record<string, unknown>,
      });
    } catch {
      // Wallet may decline watchAsset; ignore silently
    }
  };

  const handleSendTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTxStatus(null);

    if (!activeProvider || !walletAccount || isReadOnly) {
      setTxStatus({ type: 'error', message: 'Connect a signing wallet first to send tokens.' });
      onOpenWalletModal();
      return;
    }

    if (!isTataNetwork) {
      setTxStatus({
        type: 'error',
        message: 'Switch your wallet network to TataService Blockchain (Chain ID 810161) first.',
      });
      return;
    }

    const toTrimmed = recipient.trim();
    if (!isAddress(toTrimmed)) {
      setTxStatus({ type: 'error', message: 'Enter a valid 42-character 0x recipient address.' });
      return;
    }

    const amtTrimmed = amount.trim();
    if (!amtTrimmed || Number(amtTrimmed) <= 0) {
      setTxStatus({ type: 'error', message: 'Enter a transfer amount greater than 0.' });
      return;
    }

    if (assetType === 'erc20' && !loadedToken) {
      setTxStatus({ type: 'error', message: 'Load a valid ERC-20 token contract address first.' });
      return;
    }

    setSending(true);
    try {
      const browserProv = new BrowserProvider(activeProvider);
      const signer = await browserProv.getSigner();
      const recipientChecksum = getAddress(toTrimmed);

      if (assetType === 'native') {
        const valueWei = parseEther(amtTrimmed);
        const balWei = await browserProv.getBalance(walletAccount);
        if (valueWei > balWei) {
          throw new Error(`Insufficient TATA balance (Available: ${formatEther(balWei)} TATA).`);
        }

        setTxStatus({ type: 'info', message: 'Waiting for wallet signature...' });
        const tx = await signer.sendTransaction({
          to: recipientChecksum,
          value: valueWei,
        });
        setTxStatus({
          type: 'info',
          message: `Transaction submitted (${shortHash(tx.hash)}). Waiting for confirmation...`,
          hash: tx.hash,
        });
        await tx.wait(1);
        setTxStatus({
          type: 'success',
          message: `Sent ${amtTrimmed} TATA successfully.`,
          hash: tx.hash,
        });
        setAmount('');
      } else if (loadedToken) {
        const amountUnits = parseUnits(amtTrimmed, loadedToken.decimals);
        if (amountUnits > BigInt(loadedToken.balanceRaw)) {
          throw new Error(
            `Insufficient ${loadedToken.symbol} balance (Available: ${loadedToken.balanceFormatted} ${loadedToken.symbol}).`
          );
        }

        const contract = new Contract(loadedToken.address, ERC20_ABI, signer);
        setTxStatus({ type: 'info', message: `Waiting for ${loadedToken.symbol} transfer signature...` });
        const tx = await contract.transfer(recipientChecksum, amountUnits);
        setTxStatus({
          type: 'info',
          message: `Token transfer submitted (${shortHash(tx.hash)}). Waiting for confirmation...`,
          hash: tx.hash,
        });
        await tx.wait(1);
        setTxStatus({
          type: 'success',
          message: `Sent ${amtTrimmed} ${loadedToken.symbol} successfully.`,
          hash: tx.hash,
        });
        setAmount('');
        await inspectToken(loadedToken.address, false);
      }

      await onRefreshWallet();
      await loadRecentTransfers();
    } catch (err) {
      setTxStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Transfer rejected or failed',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={TATA_CHAIN_CONFIG.logoUrl}
            alt="TATA"
            className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
          />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Token Transfer &amp; Receive</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Send or receive native TATA coin and any ERC-20 token on {TATA_CHAIN_CONFIG.chainName} (Chain ID 810161)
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
              <span>Connect Wallet to Transfer</span>
            </button>
          )}
        </div>
      </div>

      {/* Send / Receive Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
          {/* Segmented Tab Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('send')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'send'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Tokens</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('receive')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'receive'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>Receive Tokens</span>
            </button>
          </div>

          {activeTab === 'send' && (
            <div className="space-y-4">
              {/* Asset Selector */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAssetType('native');
                    setAmount('');
                    setTxStatus(null);
                  }}
                  className={`flex items-center gap-2.5 p-3 rounded-lg border text-left transition-colors ${
                    assetType === 'native'
                      ? 'border-teal-700 bg-teal-50/50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <img
                    src={TATA_CHAIN_CONFIG.logoUrl}
                    alt="TATA"
                    className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Native TATA</div>
                    <div className="text-[11px] font-mono text-slate-500 truncate tabular-nums">
                      {balanceTata !== null
                        ? `${Number(balanceTata).toLocaleString(undefined, { maximumFractionDigits: 4 })} TATA`
                        : 'Gas & Native Coin'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAssetType('erc20');
                    setAmount('');
                    setTxStatus(null);
                  }}
                  className={`flex items-center gap-2.5 p-3 rounded-lg border text-left transition-colors ${
                    assetType === 'erc20'
                      ? 'border-teal-700 bg-teal-50/50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    <Coins className="w-3.5 h-3.5 text-teal-700" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">ERC-20 Token</div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      {loadedToken ? `${loadedToken.symbol} · ${loadedToken.balanceFormatted}` : 'Any Contract Token'}
                    </div>
                  </div>
                </button>
              </div>

              {/* ERC-20 Token Selector */}
              {assetType === 'erc20' && (
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      ERC-20 Token Contract Address
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={tokenAddressInput}
                        onChange={(e) => setTokenAddressInput(e.target.value)}
                        placeholder="0x... (e.g. WTATA or custom token address)"
                        className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                      />
                      <button
                        type="button"
                        disabled={tokenLoading || !tokenAddressInput.trim()}
                        onClick={() => void inspectToken(tokenAddressInput, true)}
                        className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
                      >
                        {tokenLoading ? 'Loading...' : 'Load Token'}
                      </button>
                    </div>
                  </div>

                  {savedTokens.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-slate-500">Saved Tokens</div>
                      <div className="flex flex-wrap gap-1.5">
                        {savedTokens.map((t) => (
                          <div
                            key={t.address}
                            className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-md border text-xs ${
                              loadedToken?.address.toLowerCase() === t.address.toLowerCase()
                                ? 'bg-teal-50 border-teal-300 text-teal-900'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => void inspectToken(t.address, false)}
                              className="font-medium hover:text-teal-700"
                            >
                              {t.symbol}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveSavedToken(t.address)}
                              className="text-slate-400 hover:text-red-600 p-0.5"
                              aria-label={`Remove ${t.symbol}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {tokenError && <div className="text-xs text-red-700">{tokenError}</div>}

                  {loadedToken && (
                    <div className="p-2.5 bg-white border border-slate-200 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-900">{loadedToken.name}</span>{' '}
                        <span className="font-mono text-slate-500">({loadedToken.symbol})</span>
                        <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                          Balance: <span className="font-semibold text-slate-900">{loadedToken.balanceFormatted}</span>{' '}
                          {loadedToken.symbol}
                        </div>
                      </div>
                      {activeProvider && !isReadOnly && (
                        <button
                          type="button"
                          onClick={() => void handleAddTokenToWallet()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded whitespace-nowrap"
                        >
                          <PlusCircle className="w-3 h-3" />
                          <span>Add to Wallet</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Transfer Form */}
              <form onSubmit={handleSendTransfer} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Recipient Address (0x...)
                  </label>
                  <input
                    type="text"
                    required
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="0x3f48248FFE235a5205d1D781fB6c852c71fc1556"
                    className="w-full px-3 py-2.5 text-xs sm:text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Amount ({assetType === 'native' ? 'TATA' : loadedToken?.symbol || 'Token'})
                    </label>
                    <button
                      type="button"
                      onClick={handleSetMax}
                      className="text-[11px] font-semibold text-teal-700 hover:underline"
                    >
                      Use Max
                    </button>
                  </div>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>

                {!walletAccount || isReadOnly ? (
                  <button
                    type="button"
                    onClick={onOpenWalletModal}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors"
                  >
                    <Wallet className="w-4 h-4" />
                    <span>Connect Wallet to Send</span>
                  </button>
                ) : !isTataNetwork ? (
                  <button
                    type="button"
                    onClick={() => void onSwitchToTataChain()}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md transition-colors"
                  >
                    <Network className="w-4 h-4" />
                    <span>Switch Wallet to TataService (Chain 810161)</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={sending || (assetType === 'erc20' && !loadedToken)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md transition-colors"
                  >
                    <span>
                      {sending
                        ? 'Processing Transfer...'
                        : assetType === 'native'
                          ? 'Send TATA'
                          : `Send ${loadedToken?.symbol || 'Token'}`}
                    </span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                )}

                {txStatus && (
                  <div
                    className={`p-3 rounded-md border text-xs break-all ${
                      txStatus.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : txStatus.type === 'error'
                          ? 'bg-red-50 border-red-200 text-red-700'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div>{txStatus.message}</div>
                    {txStatus.hash && (
                      <button
                        type="button"
                        onClick={() => onSelectTx(txStatus.hash!)}
                        className="mt-1.5 font-mono font-semibold text-teal-800 hover:underline"
                      >
                        View Transaction: {txStatus.hash}
                      </button>
                    )}
                  </div>
                )}
              </form>
            </div>
          )}

          {activeTab === 'receive' && (
            <div className="space-y-4">
              {walletAccount ? (
                <AddressQrCard address={walletAccount} isContract={false} />
              ) : (
                <div className="p-6 rounded-lg border border-slate-200 bg-slate-50 text-center space-y-3">
                  <p className="text-sm text-slate-700">
                    Connect your wallet to display your receive QR code and share your address.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenWalletModal}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Connect Wallet</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Recent Wallet Transfers Sidebar */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Your Recent Transfers</h2>
              <div className="text-[11px] text-slate-500">
                {walletAccount ? shortHash(walletAccount, 8, 6) : 'No wallet connected'}
              </div>
            </div>
            {walletAccount && (
              <button
                type="button"
                onClick={() => void loadRecentTransfers()}
                className="p-1.5 text-slate-500 hover:text-slate-900 border border-slate-200 rounded-md"
                aria-label="Refresh transfer history"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          {!walletAccount ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Connect a wallet to inspect recent incoming and outgoing TATA transfers.
            </div>
          ) : historyLoading && recentTxs.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">Loading recent transfers...</div>
          ) : recentTxs.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No transfers recorded for this address yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
              {recentTxs.slice(0, 12).map((tx) => {
                const isOutgoing = tx.from_address?.toLowerCase() === walletAccount.toLowerCase();
                const counterparty = isOutgoing ? tx.to_address : tx.from_address;
                return (
                  <div key={tx.hash} className="px-4 py-3 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className={`font-semibold ${isOutgoing ? 'text-slate-900' : 'text-emerald-700'}`}>
                          {isOutgoing ? 'Sent' : 'Received'}
                        </span>
                        <span className="text-slate-400">·</span>
                        <button
                          type="button"
                          onClick={() => onSelectTx(tx.hash)}
                          className="font-mono text-teal-700 hover:underline truncate"
                        >
                          {shortHash(tx.hash, 8, 6)}
                        </button>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        {isOutgoing ? 'To: ' : 'From: '}
                        {counterparty ? (
                          <button
                            type="button"
                            onClick={() => onSelectAddress(counterparty)}
                            className="hover:text-teal-700"
                          >
                            {shortHash(counterparty, 6, 4)}
                          </button>
                        ) : (
                          <span>Contract Deploy</span>
                        )}
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span>{formatUnixTimestamp(tx.timestamp)}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-semibold tabular-nums text-slate-900">
                        {isOutgoing ? '-' : '+'}
                        {formatTata(tx.value_wei, 4)}
                      </div>
                      <div className={`text-[11px] font-medium ${tx.status === 1 ? 'text-emerald-700' : 'text-red-700'}`}>
                        {tx.status === 1 ? 'Confirmed' : 'Reverted'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
