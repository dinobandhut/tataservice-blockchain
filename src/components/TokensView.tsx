import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { isAddress } from 'ethers';
import {
  Check,
  Coins,
  Copy,
  ExternalLink,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { TATA_CHAIN_CONFIG } from '../config/chain';
import {
  DiscoveredToken,
  TataExplorerClient,
  TokenSearchResult,
} from '../services/explorerClient';
import { shortHash } from './Formatters';

function formatSupplyDisplay(formatted: string): string {
  const num = Number(formatted);
  if (!Number.isFinite(num)) return formatted;
  return num.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

export function TokensView({
  apiUrl,
  rpcUrl,
  walletAccount,
  onOpenWalletModal,
  onSelectAddress,
}: {
  apiUrl: string;
  rpcUrl: string;
  walletAccount: string | null;
  onOpenWalletModal: () => void;
  onSelectAddress: (addr: string) => void;
}) {
  const effectiveEndpoints = useMemo(() => {
    if (typeof window === 'undefined') return { apiUrl, rpcUrl };
    const host = window.location.hostname.toLowerCase();
    const isPreviewHost = host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1';
    return {
      apiUrl: isPreviewHost && apiUrl.includes(host) ? 'https://exploretata.duckdns.org/api/v1' : apiUrl,
      rpcUrl: isPreviewHost && rpcUrl.includes(host) ? 'https://rpctata.duckdns.org/rpc' : rpcUrl,
    };
  }, [apiUrl, rpcUrl]);

  const client = useMemo(
    () => new TataExplorerClient(effectiveEndpoints.apiUrl, effectiveEndpoints.rpcUrl),
    [effectiveEndpoints]
  );

  const isOwner =
    Boolean(walletAccount) &&
    walletAccount!.toLowerCase() === TATA_CHAIN_CONFIG.ownerAddress.toLowerCase();

  // Public Token / Address Search state
  const [searchAddr, setSearchAddr] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<TokenSearchResult | null>(null);

  // Owner-only All Blockchain Tokens Directory state
  const [ownerTokens, setOwnerTokens] = useState<DiscoveredToken[]>([]);
  const [loadingOwnerTokens, setLoadingOwnerTokens] = useState(false);
  const [ownerError, setOwnerError] = useState<string | null>(null);

  // Copy feedback keyed by address
  const [copiedAddr, setCopiedAddr] = useState<string | null>(null);

  const handleCopyAddress = async (addr: string) => {
    try {
      await navigator.clipboard.writeText(addr);
      setCopiedAddr(addr.toLowerCase());
      setTimeout(() => {
        setCopiedAddr((prev) => (prev === addr.toLowerCase() ? null : prev));
      }, 2000);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const loadOwnerTokens = useCallback(async () => {
    if (!isOwner || !walletAccount) {
      setOwnerTokens([]);
      return;
    }
    setLoadingOwnerTokens(true);
    setOwnerError(null);
    try {
      const list = await client.getAllCreatedTokens(walletAccount);
      setOwnerTokens(list);
    } catch (err) {
      setOwnerError(err instanceof Error ? err.message : 'Unable to scan tokens on blockchain.');
    } finally {
      setLoadingOwnerTokens(false);
    }
  }, [client, isOwner, walletAccount]);

  useEffect(() => {
    if (isOwner) {
      void loadOwnerTokens();
    } else {
      setOwnerTokens([]);
      setOwnerError(null);
    }
  }, [isOwner, loadOwnerTokens]);

  const runSearch = async (targetAddress: string) => {
    setSearchError(null);
    const addr = targetAddress.trim();
    if (!isAddress(addr)) {
      setSearchError('Enter a valid 42-character Contract or Wallet Address (0x...).');
      setSearchResult(null);
      return;
    }

    setSearching(true);
    try {
      const result = await client.lookupAddressTokens(addr, walletAccount ?? undefined);
      setSearchResult(result);
    } catch (err) {
      setSearchResult(null);
      setSearchError(err instanceof Error ? err.message : 'Unable to fetch token details.');
    } finally {
      setSearching(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(searchAddr);
  };

  return (
    <div className="space-y-8">
      {/* Public Token Search (Works with Token Contract Address or Wallet Address) */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4 text-teal-700" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">Token Lookup</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Search by Contract or Wallet Address (0x...) to view token count, Token Name, Contract Address, and Total Supply.
              </p>
            </div>
          </div>

          {walletAccount && (
            <button
              type="button"
              onClick={() => {
                setSearchAddr(walletAccount);
                void runSearch(walletAccount);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Check My Address</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchAddr}
              onChange={(e) => setSearchAddr(e.target.value)}
              placeholder="Paste Token Contract or Wallet Address (0x...)"
              className="w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm font-mono bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-5 py-2.5 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>

        {searchError && (
          <div className="p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-700">
            {searchError}
          </div>
        )}

        {searchResult && (
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-600">
                {searchResult.kind === 'contract' ? (
                  <>
                    Token contract verified for{' '}
                    <span className="font-mono font-medium text-slate-900">
                      {shortHash(searchResult.searchedAddress, 8, 6)}
                    </span>
                  </>
                ) : (
                  <>
                    Tokens held in{' '}
                    <span className="font-mono font-medium text-slate-900">
                      {shortHash(searchResult.searchedAddress, 8, 6)}
                    </span>
                    :{' '}
                    <span className="font-mono font-semibold text-teal-800 tabular-nums">
                      {searchResult.tokens.length} {searchResult.tokens.length === 1 ? 'Token' : 'Tokens'}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => onSelectAddress(searchResult.searchedAddress)}
                className="inline-flex items-center gap-1 text-teal-700 hover:underline font-medium"
              >
                <span>Open in Explorer</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {searchResult.tokens.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg">
                0 ERC-20 tokens found for this address.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 font-medium">Token Name</th>
                      <th className="py-3 px-4 font-medium">Contract Address</th>
                      <th className="py-3 px-4 font-medium text-right">Total Supply</th>
                      {(searchResult.kind === 'wallet' || walletAccount) && (
                        <th className="py-3 px-4 font-medium text-right">Held Balance</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {searchResult.tokens.map((token) => {
                      const isCopied = copiedAddr === token.address.toLowerCase();
                      return (
                        <tr key={token.address} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{token.name}</div>
                            <div className="text-xs font-mono text-slate-500">
                              {token.symbol} · {token.decimals} decimals
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectAddress(token.address)}
                                className="font-mono text-xs text-teal-700 hover:underline"
                              >
                                {shortHash(token.address, 10, 8)}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleCopyAddress(token.address)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded whitespace-nowrap shrink-0"
                              >
                                {isCopied ? (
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
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 whitespace-nowrap">
                            {formatSupplyDisplay(token.totalSupplyFormatted)} {token.symbol}
                          </td>
                          {(searchResult.kind === 'wallet' || walletAccount) && (
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-emerald-700 font-semibold whitespace-nowrap">
                              {token.holderBalanceFormatted !== undefined
                                ? `${formatSupplyDisplay(token.holderBalanceFormatted)} ${token.symbol}`
                                : '0'}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Owner-Only Full Registry of Coins Created on TataService Blockchain */}
      {isOwner ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Blockchain Coins Created (Owner Only)
                </h2>
                <p className="text-xs text-slate-500">
                  Total ERC-20 coins created on TataService Blockchain:{' '}
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {ownerTokens.length} {ownerTokens.length === 1 ? 'Coin' : 'Coins'}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={loadingOwnerTokens}
              onClick={() => void loadOwnerTokens()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOwnerTokens ? 'animate-spin' : ''}`} />
              <span>{loadingOwnerTokens ? 'Scanning...' : 'Refresh Coins'}</span>
            </button>
          </div>

          {ownerError && (
            <div className="m-4 p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-700">
              {ownerError}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-medium">#</th>
                  <th className="py-3 px-4 font-medium">Token Name</th>
                  <th className="py-3 px-4 font-medium">Contract Address</th>
                  <th className="py-3 px-4 font-medium text-right">Total Supply</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingOwnerTokens && ownerTokens.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                      Scanning TataService Blockchain for created token contracts...
                    </td>
                  </tr>
                )}
                {!loadingOwnerTokens && ownerTokens.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                      No custom ERC-20 coins created on-chain yet. Native coin TATA (1,000,000,000 TATA) is active at genesis.
                    </td>
                  </tr>
                )}
                {ownerTokens.map((t, idx) => {
                  const isCopied = copiedAddr === t.address.toLowerCase();
                  return (
                    <tr key={t.address} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{t.name}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {t.symbol} · {t.decimals} decimals
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectAddress(t.address)}
                            className="font-mono text-xs text-teal-700 hover:underline"
                          >
                            {shortHash(t.address, 10, 8)}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopyAddress(t.address)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded whitespace-nowrap shrink-0"
                          >
                            {isCopied ? (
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
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {formatSupplyDisplay(t.totalSupplyFormatted)} {t.symbol}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-slate-900">
              All Blockchain Created Coins Registry (Owner Wallet Only)
            </div>
            <p className="text-slate-600">
              Total coin count and the full directory of all coins created on TataService Blockchain are restricted strictly to the owner wallet (
              <span className="font-mono text-slate-800">{shortHash(TATA_CHAIN_CONFIG.ownerAddress, 6, 4)}</span>).
              Public wallets can search any address above.
            </p>
          </div>
          {!walletAccount && (
            <button
              type="button"
              onClick={onOpenWalletModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Connect Wallet</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
