import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Link2,
  LogOut,
  Network,
  ShieldAlert,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { TATA_CHAIN_CONFIG } from '../config/chain';
import {
  DetectedWalletProvider,
  EthereumProvider,
  detectEnvironmentFlags,
} from '../hooks/useMetaMask';
import { shortHash } from './Formatters';

interface ConnectWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  rpcUrl: string;
  account: string | null;
  chainId: number | null;
  balanceTata: string | null;
  connectedWalletName: string | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  connecting: boolean;
  error: string | null;
  detectedProviders: DetectedWalletProvider[];
  wcProjectId: string;
  onConnectWithProvider: (provider: EthereumProvider, name: string) => Promise<boolean>;
  onConnectWalletConnect: (projectIdOverride?: string) => Promise<boolean>;
  onConnectReadOnly: (address: string) => Promise<boolean>;
  onAddOrSwitchChain: () => Promise<void>;
  onDisconnect: () => Promise<void>;
  onViewAddress: (address: string) => void;
  onUpdateWcProjectId: (nextId: string) => void;
}

interface WalletCatalogItem {
  id: string;
  name: string;
  subtitle: string;
  matchKeywords: string[];
  matchRdns: string[];
  buildDeepLink: (autoConnectUrl: string) => string;
  badgeColor: string;
  renderIcon: () => React.ReactNode;
}

function buildAutoConnectUrl(): string {
  if (typeof window === 'undefined') return 'https://exploretata.duckdns.org/?autoConnect=1';
  const url = new URL(window.location.href);
  url.searchParams.set('autoConnect', '1');
  return url.toString();
}

function buildMetaMaskDappUrl(autoConnectUrl: string): string {
  const withoutProtocol = autoConnectUrl.replace(/^https?:\/\//i, '');
  return `https://metamask.app.link/dapp/${withoutProtocol}`;
}

const WALLET_CATALOG: WalletCatalogItem[] = [
  {
    id: 'metamask',
    name: 'MetaMask',
    subtitle: 'Browser extension or MetaMask Mobile DApp Browser',
    matchKeywords: ['metamask'],
    matchRdns: ['io.metamask', 'io.metamask.flask'],
    buildDeepLink: (url) => buildMetaMaskDappUrl(url),
    badgeColor: 'bg-orange-50 border-orange-200 text-orange-600',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <path fill="#E2761B" d="M27.4 4.2 17.5 11.5l1.8-4.3z" />
        <path fill="#E4761B" d="M4.6 4.2 14.4 11.6l-1.7-4.4zM23.8 21.1l-2.6 4 5.6 1.5 1.6-5.4zM3.6 21.2l1.6 5.4 5.6-1.5-2.6-4z" />
        <path fill="#D7C1B3" d="m10.5 14.3-1.6 2.4 5.6.3-.2-6zM21.5 14.3l-3.9-3.4-.1 6.1 5.6-.3zM10.8 25.1l3.4-1.6-2.9-2.3zM17.8 23.5l3.4 1.6-.5-3.9z" />
        <path fill="#F6851B" d="m17.5 11.5-3 .1-.1 5.4 3.2.1z" />
      </svg>
    ),
  },
  {
    id: 'trust',
    name: 'Trust Wallet Mobile & Extension',
    subtitle: 'Tap to open in Trust Wallet DApp Browser',
    matchKeywords: ['trust'],
    matchRdns: ['com.trustwallet.app'],
    buildDeepLink: (url) => `https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(url)}`,
    badgeColor: 'bg-blue-50 border-blue-200 text-blue-600',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <path
          fill="#0500FF"
          d="M16 3.5C12.2 6.6 7.8 7.5 5.5 7.7c0 10.6 3.9 17.3 10.5 20.8 6.6-3.5 10.5-10.2 10.5-20.8-2.3-.2-6.7-1.1-10.5-4.2Z"
        />
        <path
          fill="#FFFFFF"
          d="M16 7.4c2.5 1.7 5.3 2.4 7.1 2.7-.4 7.7-3 12.6-7.1 15.1-4.1-2.5-6.7-7.4-7.1-15.1 1.8-.3 4.6-1 7.1-2.7Z"
        />
      </svg>
    ),
  },
  {
    id: 'coinbase',
    name: 'Coinbase Wallet',
    subtitle: 'Tap to open in Coinbase Wallet App',
    matchKeywords: ['coinbase'],
    matchRdns: ['com.coinbase.wallet'],
    buildDeepLink: (url) => `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(url)}`,
    badgeColor: 'bg-sky-50 border-sky-200 text-sky-600',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <circle cx="16" cy="16" r="13" fill="#0052FF" />
        <rect x="11.5" y="11.5" width="9" height="9" rx="2" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    id: 'binance',
    name: 'Binance Wallet',
    subtitle: 'Binance Web3 & EVM Wallet',
    matchKeywords: ['binance'],
    matchRdns: ['com.binance.wallet'],
    buildDeepLink: () => 'https://app.binance.com/cedefi/wc',
    badgeColor: 'bg-amber-50 border-amber-200 text-amber-600',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <path
          fill="#F0B90B"
          d="m16 4 4.2 4.2-7.4 7.4L8.6 11.4 16 4Zm8.2 8.2L28 16l-3.8 3.8-3.8-3.8 3.8-3.8ZM16 28l-7.4-7.4 4.2-4.2 7.4 7.4L16 28Zm-8.2-8.2L4 16l3.8-3.8 3.8 3.8-3.8 3.8Zm8.2-6.5 2.7 2.7-2.7 2.7-2.7-2.7L16 13.3Z"
        />
      </svg>
    ),
  },
  {
    id: 'okx',
    name: 'OKX Wallet',
    subtitle: 'Tap to open in OKX Web3 DApp Browser',
    matchKeywords: ['okx', 'okex'],
    matchRdns: ['com.okex.wallet'],
    buildDeepLink: (url) =>
      `https://www.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/details?dappUrl=${encodeURIComponent(url)}`)}`,
    badgeColor: 'bg-slate-100 border-slate-300 text-slate-900',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="6" fill="#111827" />
        <rect x="8.5" y="8.5" width="4.5" height="4.5" fill="#FFFFFF" />
        <rect x="19" y="8.5" width="4.5" height="4.5" fill="#FFFFFF" />
        <rect x="13.75" y="13.75" width="4.5" height="4.5" fill="#FFFFFF" />
        <rect x="8.5" y="19" width="4.5" height="4.5" fill="#FFFFFF" />
        <rect x="19" y="19" width="4.5" height="4.5" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    id: 'bitget',
    name: 'Bitget Wallet',
    subtitle: 'Tap to open in Bitget DApp Browser',
    matchKeywords: ['bitget', 'bitkeep'],
    matchRdns: ['com.bitget.web3'],
    buildDeepLink: (url) => `https://bkcode.vip?action=dapp&url=${encodeURIComponent(url)}`,
    badgeColor: 'bg-cyan-50 border-cyan-200 text-cyan-700',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="6" fill="#00F0FF" />
        <path fill="#0F172A" d="M10.5 11.5h6.2l4.5 4.5-4.5 4.5h-6.2l4.5-4.5-4.5-4.5Z" />
      </svg>
    ),
  },
  {
    id: 'phantom',
    name: 'Phantom',
    subtitle: 'Browser extension or Phantom Mobile Browser',
    matchKeywords: ['phantom'],
    matchRdns: ['app.phantom'],
    buildDeepLink: (url) => `https://phantom.app/ul/browse/${encodeURIComponent(url)}`,
    badgeColor: 'bg-indigo-50 border-indigo-200 text-indigo-700',
    renderIcon: () => (
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="7" fill="#5346E0" />
        <path
          fill="#FFFFFF"
          d="M16 8.5c-4.5 0-7.5 3.4-7.5 7.7 0 3.7 2.2 6.8 5.2 6.8 1.3 0 2.3-.7 3.1-1.5.5.8 1.3 1.5 2.5 1.5 2.3 0 4.2-2.6 4.2-6.8 0-4.3-3-7.7-7.5-7.7Zm-2.3 7.1a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Zm4.6 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Z"
        />
      </svg>
    ),
  },
];

export function ConnectWalletModal({
  isOpen,
  onClose,
  rpcUrl,
  account,
  chainId,
  balanceTata,
  connectedWalletName,
  isReadOnly,
  isTataNetwork,
  connecting,
  error,
  detectedProviders,
  wcProjectId,
  onConnectWithProvider,
  onConnectWalletConnect,
  onConnectReadOnly,
  onAddOrSwitchChain,
  onDisconnect,
  onViewAddress,
  onUpdateWcProjectId,
}: ConnectWalletModalProps) {
  const [forcePicker, setForcePicker] = useState(false);
  const [showWalletConnectPanel, setShowWalletConnectPanel] = useState(false);
  const [draftProjectId, setDraftProjectId] = useState(wcProjectId);
  const [watchAddress, setWatchAddress] = useState('');
  const [showManualTools, setShowManualTools] = useState(false);
  const [dappQrUrl, setDappQrUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const mobileListRef = useRef<HTMLDivElement>(null);

  const { isEmbeddedIframe, isMobile } = useMemo(() => detectEnvironmentFlags(), []);
  const cleanPageUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://exploretata.duckdns.org';
    const u = new URL(window.location.href);
    u.searchParams.delete('autoConnect');
    return u.toString();
  }, [isOpen]);
  const autoConnectUrl = useMemo(() => buildAutoConnectUrl(), [isOpen]);

  useEffect(() => {
    setDraftProjectId(wcProjectId);
  }, [wcProjectId]);

  useEffect(() => {
    if (!isOpen) {
      setForcePicker(false);
      setShowWalletConnectPanel(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !showWalletConnectPanel) return;
    let active = true;
    void QRCode.toDataURL(autoConnectUrl, {
      width: 200,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((uri) => {
        if (active) setDappQrUrl(uri);
      })
      .catch(() => {
        if (active) setDappQrUrl(null);
      });
    return () => {
      active = false;
    };
  }, [isOpen, showWalletConnectPanel, autoConnectUrl]);

  if (!isOpen) return null;

  const findInjectedMatch = (item: WalletCatalogItem): DetectedWalletProvider | undefined => {
    return detectedProviders.find((p) => {
      const rdns = (p.rdns || '').toLowerCase();
      const name = p.name.toLowerCase();
      return (
        item.matchRdns.some((r) => rdns === r) ||
        item.matchKeywords.some((k) => name.includes(k))
      );
    });
  };

  const copyText = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedField(key);
    window.setTimeout(() => setCopiedField(null), 1500);
  };

  const handleWalletConnectClick = () => {
    if (wcProjectId.trim()) {
      void onConnectWalletConnect();
    } else {
      setShowWalletConnectPanel((v) => !v);
    }
  };

  const handleWatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onConnectReadOnly(watchAddress);
  };

  const showConnectedSummary = Boolean(account) && !forcePicker;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-wallet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white border border-slate-200 rounded-t-xl sm:rounded-xl shadow-xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={TATA_CHAIN_CONFIG.logoUrl}
              alt="TATA"
              className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
            />
            <h2 id="connect-wallet-title" className="text-base font-semibold text-slate-900">
              {showConnectedSummary ? 'Connected Wallet' : 'Connect a wallet'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
            aria-label="Close wallet dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 break-words">
              {error}
            </div>
          )}

          {/* Connected Account View */}
          {showConnectedSummary && account && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="font-medium text-slate-900">
                    {connectedWalletName || 'Connected Wallet'}
                  </span>
                  <span>
                    {isReadOnly
                      ? 'Watch-Only (Read Only)'
                      : isTataNetwork
                        ? 'Chain ID 810161 Active'
                        : `Connected Chain: ${chainId ?? 'Unknown'}`}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-slate-900 break-all">
                    {shortHash(account, 10, 8)}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('acct', account)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 shrink-0"
                  >
                    {copiedField === 'acct' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedField === 'acct' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Balance on TataService</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {balanceTata !== null ? `${Number(balanceTata).toLocaleString(undefined, { maximumFractionDigits: 4 })} TATA` : '—'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onViewAddress(account);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Open Address Page</span>
                </button>

                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => void onAddOrSwitchChain()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors"
                  >
                    <Network className="w-3.5 h-3.5" />
                    <span>{isTataNetwork ? 'Chain 810161 Active' : 'Switch / Add Chain 810161'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setForcePicker(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Switch Wallet</span>
                </button>

                <button
                  type="button"
                  onClick={() => void onDisconnect()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-md transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>
            </div>
          )}

          {/* Wallet Selection Flow */}
          {!showConnectedSummary && (
            <>
              {/* Embedded iframe notice */}
              {isEmbeddedIframe && (
                <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50 space-y-3">
                  <div className="flex items-start gap-2.5 text-xs text-amber-900">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Browser extensions (MetaMask, Trust Wallet) are blocked inside embedded preview iframes.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={cleanPageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open in New Browser Tab</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => mobileListRef.current?.scrollIntoView({ behavior: 'smooth' })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md transition-colors"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Mobile Wallet Apps</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Mobile browser hint when no extension is injected */}
              {!isEmbeddedIframe && detectedProviders.length === 0 && (
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700 space-y-1.5">
                  <div className="font-medium text-slate-900 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>
                      {isMobile
                        ? 'Using Mobile Chrome / Safari? Tap your wallet below'
                        : 'No browser wallet extension detected'}
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {isMobile
                      ? 'Standard mobile browsers do not inject MetaMask automatically. Tap MetaMask, Trust Wallet, Coinbase, OKX, or Bitget below to open Tata Explorer directly inside your wallet app.'
                      : 'Install MetaMask / Trust / OKX / Coinbase extension, scan with WalletConnect, or connect a read-only address below.'}
                  </p>
                </div>
              )}

              {/* Detected EIP-6963 / Injected Wallets */}
              {detectedProviders.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-500">
                    Detected Browser Wallets ({detectedProviders.length})
                  </div>
                  <div className="space-y-2">
                    {detectedProviders.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={connecting}
                        onClick={() => void onConnectWithProvider(item.provider, item.name)}
                        className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white hover:border-teal-600 hover:bg-teal-50/40 transition-colors text-left disabled:opacity-60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {item.icon ? (
                            <img
                              src={item.icon}
                              alt={item.name}
                              className="w-8 h-8 rounded-lg object-contain border border-slate-200 bg-white p-1 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                              <Wallet className="w-4 h-4 text-slate-700" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">{item.name}</div>
                            <div className="text-xs text-slate-500 truncate">Ready in this browser</div>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-teal-700 shrink-0">
                          {connecting ? 'Connecting...' : 'Connect'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Mobile DApp Deep Links & WalletConnect */}
              <div ref={mobileListRef} className="space-y-2">
                <div className="text-xs font-medium text-slate-500">
                  {detectedProviders.length > 0 ? 'All Wallets & Mobile Apps' : 'Choose a Wallet'}
                </div>

                {/* WalletConnect universal button */}
                <button
                  type="button"
                  disabled={connecting}
                  onClick={handleWalletConnectClick}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white hover:border-teal-600 hover:bg-teal-50/40 transition-colors text-left disabled:opacity-60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg border border-sky-200 bg-sky-50 flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
                        <path
                          fill="#3B99FC"
                          d="M9.6 12.1c3.5-3.4 9.3-3.4 12.8 0l.4.4c.2.2.2.5 0 .6l-1.5 1.4c-.1.1-.3.1-.4 0l-.6-.6c-2.5-2.4-6.5-2.4-9 0l-.6.6c-.1.1-.3.1-.4 0l-1.5-1.4c-.2-.2-.2-.5 0-.6l.8-.4Zm15.8 2.9 1.3 1.3c.2.2.2.5 0 .6l-5.8 5.7c-.2.2-.5.2-.6 0l-4.1-4c-.1-.1-.2-.1-.3 0l-4.1 4c-.2.2-.5.2-.6 0l-5.8-5.7c-.2-.2-.2-.5 0-.6l1.3-1.3c.2-.2.5-.2.6 0l4.1 4c.1.1.2.1.3 0l4.1-4c.2-.2.5-.2.6 0l4.1 4c.1.1.2.1.3 0l4.1-4c.1-.2.4-.2.6 0Z"
                        />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">WalletConnect</div>
                      <div className="text-xs text-slate-500 truncate">
                        {wcProjectId
                          ? 'Open directly in any mobile wallet app or scan QR'
                          : 'QR pairing & universal mobile wallet connect'}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-teal-700 shrink-0">Connect</span>
                </button>

                {/* Inline WalletConnect setup + QR launcher when no Project ID configured */}
                {showWalletConnectPanel && (
                  <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-3">
                    <div className="text-xs text-slate-700 space-y-1">
                      <div className="font-semibold text-slate-900">WalletConnect v2 & Phone QR</div>
                      <p className="text-slate-600">
                        Paste a free Reown/WalletConnect Project ID (from{' '}
                        <a
                          href="https://cloud.reown.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 underline"
                        >
                          cloud.reown.com
                        </a>
                        ) for live session relay, or scan the QR below from any mobile wallet camera to open Tata Explorer directly on your phone.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 items-center">
                      {dappQrUrl && (
                        <div className="p-2 bg-white border border-slate-200 rounded-lg shrink-0">
                          <img src={dappQrUrl} alt="Open Tata Explorer on mobile wallet" className="w-28 h-28" />
                        </div>
                      )}
                      <div className="flex-1 w-full space-y-2">
                        <label className="block text-xs font-medium text-slate-700">
                          WalletConnect Project ID
                        </label>
                        <input
                          type="text"
                          value={draftProjectId}
                          onChange={(e) => setDraftProjectId(e.target.value)}
                          placeholder="e.g. a1b2c3d4e5f6..."
                          className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={!draftProjectId.trim() || connecting}
                            onClick={() => void onConnectWalletConnect(draftProjectId)}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
                          >
                            Connect with Project ID
                          </button>
                          {draftProjectId !== wcProjectId && (
                            <button
                              type="button"
                              onClick={() => onUpdateWcProjectId(draftProjectId)}
                              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
                            >
                              Save ID
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Wallet Catalog (auto-connects if injected, otherwise launches mobile DApp deep link) */}
                {WALLET_CATALOG.map((walletItem) => {
                  const injected = findInjectedMatch(walletItem);
                  const deepLink = walletItem.buildDeepLink(autoConnectUrl);

                  if (injected) {
                    return (
                      <button
                        key={walletItem.id}
                        type="button"
                        disabled={connecting}
                        onClick={() => void onConnectWithProvider(injected.provider, injected.name)}
                        className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white hover:border-teal-600 hover:bg-teal-50/40 transition-colors text-left disabled:opacity-60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${walletItem.badgeColor}`}>
                            {walletItem.renderIcon()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">{walletItem.name}</div>
                            <div className="text-xs text-slate-500 truncate">Extension detected · Click to connect</div>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-teal-700 shrink-0">Connect</span>
                      </button>
                    );
                  }

                  return (
                    <a
                      key={walletItem.id}
                      href={deepLink}
                      target={isEmbeddedIframe ? '_blank' : '_self'}
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white hover:border-teal-600 hover:bg-teal-50/40 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${walletItem.badgeColor}`}>
                          {walletItem.renderIcon()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">{walletItem.name}</div>
                          <div className="text-xs text-slate-500 truncate">{walletItem.subtitle}</div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 shrink-0">
                        <span>Connect</span>
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    </a>
                  );
                })}
              </div>

              {/* Watch-Only & Manual Network Setup */}
              <div className="pt-2 border-t border-slate-200 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowManualTools((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-medium text-slate-700 hover:text-slate-900 py-1"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-slate-500" />
                    <span>Watch Address (0x...) or Copy Network Settings</span>
                  </span>
                  <span className="text-teal-700">{showManualTools ? 'Hide' : 'Show'}</span>
                </button>

                {showManualTools && (
                  <div className="space-y-3 p-3.5 rounded-lg border border-slate-200 bg-slate-50">
                    <form onSubmit={handleWatchSubmit} className="space-y-2">
                      <label className="block text-xs font-medium text-slate-700">
                        Connect Any Wallet Address (Read-Only View)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={watchAddress}
                          onChange={(e) => setWatchAddress(e.target.value)}
                          placeholder="0x3f48248FFE235a5205d1D781fB6c852c71fc1556"
                          className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                        />
                        <button
                          type="submit"
                          className="px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
                        >
                          Watch
                        </button>
                      </div>
                    </form>

                    <div className="pt-2 border-t border-slate-200 space-y-2 text-xs">
                      <div className="font-medium text-slate-800 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-teal-700" />
                        <span>Manual Custom Network Parameters (Any EVM Wallet)</span>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 font-mono text-[11px] bg-white border border-slate-200 rounded p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Network:</span>
                          <span className="text-slate-900 truncate">{TATA_CHAIN_CONFIG.chainName}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">RPC URL:</span>
                          <button
                            type="button"
                            onClick={() => copyText('rpc', rpcUrl)}
                            className="text-teal-700 hover:underline truncate"
                          >
                            {copiedField === 'rpc' ? 'Copied RPC URL' : rpcUrl}
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Chain ID:</span>
                          <button
                            type="button"
                            onClick={() => copyText('cid', String(TATA_CHAIN_CONFIG.chainIdDecimal))}
                            className="text-teal-700 hover:underline"
                          >
                            {copiedField === 'cid' ? 'Copied' : `${TATA_CHAIN_CONFIG.chainIdDecimal} (${TATA_CHAIN_CONFIG.chainIdHex})`}
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Symbol:</span>
                          <span className="text-slate-900">{TATA_CHAIN_CONFIG.nativeCurrency.symbol}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
