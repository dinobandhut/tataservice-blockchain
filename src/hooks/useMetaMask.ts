import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserProvider, JsonRpcProvider, formatEther, getAddress, isAddress } from 'ethers';
import {
  TATA_CHAIN_CONFIG,
  getSavedWalletConnectProjectId,
  saveWalletConnectProjectId,
} from '../config/chain';

export interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] | Record<string, unknown> }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
  disconnect?: () => Promise<void>;
  isMetaMask?: boolean;
  isTrust?: boolean;
  isTrustWallet?: boolean;
  isCoinbaseWallet?: boolean;
  isOkxWallet?: boolean;
  isBinance?: boolean;
  isRabby?: boolean;
  isPhantom?: boolean;
  isBitget?: boolean;
  isRainbow?: boolean;
  providers?: EthereumProvider[];
}

export interface DetectedWalletProvider {
  id: string;
  name: string;
  rdns?: string;
  icon?: string;
  provider: EthereumProvider;
}

interface Eip6963AnnounceEvent extends Event {
  detail: {
    info: {
      uuid: string;
      name: string;
      icon: string;
      rdns: string;
    };
    provider: EthereumProvider;
  };
}

declare global {
  interface Window {
    ethereum?: EthereumProvider;
    trustwallet?: EthereumProvider;
    coinbaseWalletExtension?: EthereumProvider;
    BinanceChain?: EthereumProvider;
    binancew3w?: { ethereum?: EthereumProvider };
    okxwallet?: EthereumProvider;
    phantom?: { ethereum?: EthereumProvider };
    bitkeep?: { ethereum?: EthereumProvider };
    bitgetWallet?: EthereumProvider;
    rabby?: EthereumProvider;
    rainbow?: EthereumProvider;
  }
}

export interface WalletState {
  hasProvider: boolean;
  account: string | null;
  chainId: number | null;
  balanceTata: string | null;
  connecting: boolean;
  error: string | null;
  connectedWalletName: string | null;
  isReadOnly: boolean;
}

const STORAGE_WALLET_MODE_KEY = 'tataservice_wallet_mode';
const STORAGE_WALLET_NAME_KEY = 'tataservice_wallet_name';
const STORAGE_READONLY_ADDR_KEY = 'tataservice_readonly_address';

function inferProviderMeta(provider: EthereumProvider, index = 0): { id: string; name: string; rdns?: string } {
  if (provider.isRabby) {
    return { id: `legacy-rabby-${index}`, name: 'Rabby Wallet', rdns: 'io.rabby' };
  }
  if (provider.isOkxWallet) {
    return { id: `legacy-okx-${index}`, name: 'OKX Wallet', rdns: 'com.okex.wallet' };
  }
  if (provider.isTrust || provider.isTrustWallet) {
    return { id: `legacy-trust-${index}`, name: 'Trust Wallet', rdns: 'com.trustwallet.app' };
  }
  if (provider.isCoinbaseWallet) {
    return { id: `legacy-coinbase-${index}`, name: 'Coinbase Wallet', rdns: 'com.coinbase.wallet' };
  }
  if (provider.isBinance) {
    return { id: `legacy-binance-${index}`, name: 'Binance Wallet', rdns: 'com.binance.wallet' };
  }
  if (provider.isPhantom) {
    return { id: `legacy-phantom-${index}`, name: 'Phantom', rdns: 'app.phantom' };
  }
  if (provider.isBitget) {
    return { id: `legacy-bitget-${index}`, name: 'Bitget Wallet', rdns: 'com.bitget.web3' };
  }
  if (provider.isRainbow) {
    return { id: `legacy-rainbow-${index}`, name: 'Rainbow', rdns: 'me.rainbow' };
  }
  if (provider.isMetaMask) {
    return { id: `legacy-metamask-${index}`, name: 'MetaMask', rdns: 'io.metamask' };
  }
  return { id: `legacy-browser-${index}`, name: 'Browser Web3 Wallet' };
}

export function collectFallbackProviders(): DetectedWalletProvider[] {
  if (typeof window === 'undefined') return [];
  const list: DetectedWalletProvider[] = [];
  const seenProviders = new Set<EthereumProvider>();

  const pushUnique = (item: DetectedWalletProvider) => {
    if (!item.provider || typeof item.provider.request !== 'function' || seenProviders.has(item.provider)) return;
    seenProviders.add(item.provider);
    list.push(item);
  };

  if (Array.isArray(window.ethereum?.providers)) {
    window.ethereum.providers.forEach((p, idx) => {
      const meta = inferProviderMeta(p, idx);
      pushUnique({ ...meta, provider: p });
    });
  }

  if (window.ethereum) {
    const meta = inferProviderMeta(window.ethereum, 0);
    pushUnique({ ...meta, provider: window.ethereum });
  }
  if (window.trustwallet) {
    pushUnique({ id: 'win-trust', name: 'Trust Wallet', rdns: 'com.trustwallet.app', provider: window.trustwallet });
  }
  if (window.coinbaseWalletExtension) {
    pushUnique({
      id: 'win-coinbase',
      name: 'Coinbase Wallet',
      rdns: 'com.coinbase.wallet',
      provider: window.coinbaseWalletExtension,
    });
  }
  if (window.binancew3w?.ethereum) {
    pushUnique({
      id: 'win-binance-w3w',
      name: 'Binance Wallet',
      rdns: 'com.binance.wallet',
      provider: window.binancew3w.ethereum,
    });
  }
  if (window.BinanceChain) {
    pushUnique({ id: 'win-binance', name: 'Binance Wallet', rdns: 'com.binance.wallet', provider: window.BinanceChain });
  }
  if (window.okxwallet) {
    pushUnique({ id: 'win-okx', name: 'OKX Wallet', rdns: 'com.okex.wallet', provider: window.okxwallet });
  }
  if (window.phantom?.ethereum) {
    pushUnique({ id: 'win-phantom', name: 'Phantom', rdns: 'app.phantom', provider: window.phantom.ethereum });
  }
  if (window.bitkeep?.ethereum) {
    pushUnique({ id: 'win-bitget', name: 'Bitget Wallet', rdns: 'com.bitget.web3', provider: window.bitkeep.ethereum });
  }
  if (window.bitgetWallet) {
    pushUnique({ id: 'win-bitget-2', name: 'Bitget Wallet', rdns: 'com.bitget.web3', provider: window.bitgetWallet });
  }
  if (window.rabby) {
    pushUnique({ id: 'win-rabby', name: 'Rabby Wallet', rdns: 'io.rabby', provider: window.rabby });
  }
  if (window.rainbow) {
    pushUnique({ id: 'win-rainbow', name: 'Rainbow', rdns: 'me.rainbow', provider: window.rainbow });
  }

  return list;
}

export function detectEnvironmentFlags() {
  if (typeof window === 'undefined') {
    return { isEmbeddedIframe: false, isMobile: false, isPrivatePreviewHost: false };
  }
  let isEmbeddedIframe = false;
  try {
    isEmbeddedIframe = window.self !== window.top;
  } catch {
    isEmbeddedIframe = true;
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const host = window.location.hostname.toLowerCase();
  const isPrivatePreviewHost =
    host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1';
  return { isEmbeddedIframe, isMobile, isPrivatePreviewHost };
}

export function useMetaMask(rpcUrl: string) {
  const [detectedProviders, setDetectedProviders] = useState<DetectedWalletProvider[]>([]);
  const [activeProvider, setActiveProvider] = useState<EthereumProvider | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [wcProjectId, setWcProjectId] = useState<string>(() => getSavedWalletConnectProjectId());
  const [wcPairingUri, setWcPairingUri] = useState<string | null>(null);
  const wcProviderRef = useRef<EthereumProvider | null>(null);
  const autoConnectRanRef = useRef(false);

  const [state, setState] = useState<WalletState>({
    hasProvider: typeof window !== 'undefined' && Boolean(window.ethereum),
    account: null,
    chainId: null,
    balanceTata: null,
    connecting: false,
    error: null,
    connectedWalletName: null,
    isReadOnly: false,
  });

  const refreshInjectedProviders = useCallback((): DetectedWalletProvider[] => {
    if (typeof window === 'undefined') return [];
    let latestList: DetectedWalletProvider[] = [];
    setDetectedProviders((prev) => {
      const eip6963Only = prev.filter((item) => item.id.startsWith('eip6963:'));
      const seenObjs = new Set<EthereumProvider>(eip6963Only.map((p) => p.provider));
      const seenRdns = new Set<string>(eip6963Only.map((p) => p.rdns).filter((r): r is string => Boolean(r)));
      const merged = [...eip6963Only];

      for (const fallback of collectFallbackProviders()) {
        if (seenObjs.has(fallback.provider)) continue;
        if (fallback.rdns && seenRdns.has(fallback.rdns)) continue;
        seenObjs.add(fallback.provider);
        merged.push(fallback);
      }
      latestList = merged;
      return merged;
    });
    return latestList.length > 0 ? latestList : collectFallbackProviders();
  }, []);

  // Discover all EIP-6963 wallet extensions & fallback window providers
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleAnnounce = (event: Event) => {
      const customEvent = event as Eip6963AnnounceEvent;
      const detail = customEvent.detail;
      if (!detail?.provider || !detail?.info) return;

      setDetectedProviders((prev) => {
        const entry: DetectedWalletProvider = {
          id: `eip6963:${detail.info.uuid}`,
          name: detail.info.name,
          rdns: detail.info.rdns,
          icon: detail.info.icon,
          provider: detail.provider,
        };
        const exists = prev.some(
          (item) =>
            item.provider === detail.provider ||
            (detail.info.rdns && item.rdns === detail.info.rdns) ||
            item.id === entry.id
        );
        if (exists) {
          return prev.map((item) =>
            item.provider === detail.provider || (detail.info.rdns && item.rdns === detail.info.rdns) ? entry : item
          );
        }
        return [entry, ...prev.filter((item) => item.provider !== detail.provider)];
      });
    };

    window.addEventListener('eip6963:announceProvider', handleAnnounce);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    refreshInjectedProviders();

    const timer1 = window.setTimeout(refreshInjectedProviders, 350);
    const timer2 = window.setTimeout(refreshInjectedProviders, 1200);
    return () => {
      window.removeEventListener('eip6963:announceProvider', handleAnnounce);
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
    };
  }, [refreshInjectedProviders]);

  useEffect(() => {
    setState((prev) => ({
      ...prev,
      hasProvider: detectedProviders.length > 0 || (typeof window !== 'undefined' && Boolean(window.ethereum)),
    }));
  }, [detectedProviders]);

  const walletPublicRpcUrl = (() => {
    if (typeof window === 'undefined') return rpcUrl;
    const host = window.location.hostname.toLowerCase();
    if ((host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1') && rpcUrl.includes(host)) {
      return 'https://exploretata.duckdns.org/rpc';
    }
    return rpcUrl;
  })();

  const readBalanceOnTataRpc = useCallback(
    async (address: string): Promise<string | null> => {
      try {
        const rpcProvider = new JsonRpcProvider(walletPublicRpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
          staticNetwork: true,
        });
        const bal = await rpcProvider.getBalance(address);
        return formatEther(bal);
      } catch {
        return null;
      }
    },
    [walletPublicRpcUrl]
  );

  const ensureTataChain = useCallback(
    async (targetProvider: EthereumProvider, silentOnReject = false): Promise<boolean> => {
      const explorerUrl =
        typeof window !== 'undefined' && !window.location.hostname.endsWith('.run.app')
          ? window.location.origin
          : 'https://exploretata.duckdns.org';
      const iconUrl = `${explorerUrl}${TATA_CHAIN_CONFIG.logoUrl}`;

      const addChainParams = [
        {
          chainId: TATA_CHAIN_CONFIG.chainIdHex,
          chainName: TATA_CHAIN_CONFIG.chainName,
          nativeCurrency: TATA_CHAIN_CONFIG.nativeCurrency,
          rpcUrls: [walletPublicRpcUrl],
          blockExplorerUrls: [explorerUrl],
          iconUrls: [iconUrl],
        },
      ];

      try {
        const currentHex = (await targetProvider.request({ method: 'eth_chainId' })) as string | number;
        const currentDec = typeof currentHex === 'number' ? currentHex : parseInt(String(currentHex), 16);
        if (currentDec === TATA_CHAIN_CONFIG.chainIdDecimal) {
          return true;
        }
      } catch {
        // Proceed with switch attempt
      }

      try {
        await targetProvider.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: TATA_CHAIN_CONFIG.chainIdHex }],
        });
        return true;
      } catch (switchErr: unknown) {
        const code =
          typeof switchErr === 'object' && switchErr !== null && 'code' in switchErr
            ? Number((switchErr as { code: number | string }).code)
            : 0;
        const msg = switchErr instanceof Error ? switchErr.message.toLowerCase() : '';
        const needsAddChain =
          code === 4902 ||
          code === -32603 ||
          msg.includes('unrecognized chain') ||
          msg.includes('not been added') ||
          msg.includes('unknown chain');

        if (needsAddChain) {
          try {
            await targetProvider.request({
              method: 'wallet_addEthereumChain',
              params: addChainParams,
            });
            return true;
          } catch (addErr) {
            if (!silentOnReject) {
              setState((prev) => ({
                ...prev,
                error: addErr instanceof Error ? addErr.message : 'Failed to add TataService network',
              }));
            }
            return false;
          }
        } else {
          if (!silentOnReject) {
            setState((prev) => ({
              ...prev,
              error: switchErr instanceof Error ? switchErr.message : 'Failed to switch network',
            }));
          }
          return false;
        }
      }
    },
    [walletPublicRpcUrl]
  );

  const refreshWalletInfo = useCallback(
    async (targetProvider?: EthereumProvider | null, walletLabel?: string | null) => {
      const prov = targetProvider ?? activeProvider;
      if (!prov) return;

      try {
        const accounts = (await prov.request({ method: 'eth_accounts' })) as string[];
        let chainId: number | null = null;
        try {
          const chainHex = (await prov.request({ method: 'eth_chainId' })) as string | number;
          chainId = typeof chainHex === 'number' ? chainHex : parseInt(String(chainHex), 16);
        } catch {
          chainId = null;
        }

        if (accounts && accounts.length > 0) {
          const normalized = getAddress(accounts[0]);
          let balanceTata: string | null = null;
          if (chainId === TATA_CHAIN_CONFIG.chainIdDecimal) {
            try {
              const browserProv = new BrowserProvider(prov);
              const bal = await browserProv.getBalance(normalized);
              balanceTata = formatEther(bal);
            } catch {
              balanceTata = await readBalanceOnTataRpc(normalized);
            }
          } else {
            balanceTata = await readBalanceOnTataRpc(normalized);
          }

          setState((prev) => ({
            ...prev,
            hasProvider: true,
            account: normalized,
            chainId,
            balanceTata,
            connecting: false,
            error: null,
            connectedWalletName: walletLabel ?? prev.connectedWalletName ?? 'Web3 Wallet',
            isReadOnly: false,
          }));
        } else {
          setState((prev) => ({
            ...prev,
            hasProvider: true,
            account: null,
            chainId,
            balanceTata: null,
            connecting: false,
            isReadOnly: false,
          }));
        }
      } catch (err) {
        setState((prev) => ({
          ...prev,
          connecting: false,
          error: err instanceof Error ? err.message : 'Unable to read wallet state',
        }));
      }
    },
    [activeProvider, readBalanceOnTataRpc]
  );

  // Subscribe to accountsChanged / chainChanged / disconnect on activeProvider
  useEffect(() => {
    if (!activeProvider?.on) return;

    const handleAccountsChanged = (accountsArg: unknown) => {
      const list = Array.isArray(accountsArg) ? (accountsArg as string[]) : [];
      if (list.length === 0) {
        setState((prev) => ({
          ...prev,
          account: null,
          balanceTata: null,
          connectedWalletName: null,
          isReadOnly: false,
        }));
        return;
      }
      void refreshWalletInfo(activeProvider);
    };

    const handleChainChanged = () => {
      void refreshWalletInfo(activeProvider);
    };

    const handleDisconnect = () => {
      setActiveProvider(null);
      setState((prev) => ({
        ...prev,
        account: null,
        chainId: null,
        balanceTata: null,
        connectedWalletName: null,
        isReadOnly: false,
      }));
    };

    activeProvider.on('accountsChanged', handleAccountsChanged);
    activeProvider.on('chainChanged', handleChainChanged);
    activeProvider.on('disconnect', handleDisconnect);

    return () => {
      activeProvider.removeListener?.('accountsChanged', handleAccountsChanged);
      activeProvider.removeListener?.('chainChanged', handleChainChanged);
      activeProvider.removeListener?.('disconnect', handleDisconnect);
    };
  }, [activeProvider, refreshWalletInfo]);

  // Restore saved session or auto-connect if already authorized
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const savedMode = window.localStorage.getItem(STORAGE_WALLET_MODE_KEY);
    const savedName = window.localStorage.getItem(STORAGE_WALLET_NAME_KEY);
    const savedReadOnlyAddr = window.localStorage.getItem(STORAGE_READONLY_ADDR_KEY);

    if (savedMode === 'readonly' && savedReadOnlyAddr && isAddress(savedReadOnlyAddr)) {
      const checksum = getAddress(savedReadOnlyAddr);
      void readBalanceOnTataRpc(checksum).then((bal) => {
        setState((prev) => ({
          ...prev,
          account: checksum,
          chainId: TATA_CHAIN_CONFIG.chainIdDecimal,
          balanceTata: bal,
          connectedWalletName: 'Watch-Only Address',
          isReadOnly: true,
          error: null,
        }));
      });
      return;
    }

    if (detectedProviders.length > 0 && !activeProvider && savedMode !== 'disconnected') {
      const match =
        (savedName && detectedProviders.find((p) => p.name === savedName)) || detectedProviders[0];
      if (match) {
        void (async () => {
          try {
            const accts = (await match.provider.request({ method: 'eth_accounts' })) as string[];
            if (accts && accts.length > 0) {
              setActiveProvider(match.provider);
              await refreshWalletInfo(match.provider, match.name);
            }
          } catch {
            // Silent check for pre-authorized wallets
          }
        })();
      }
    }
  }, [detectedProviders, activeProvider, readBalanceOnTataRpc, refreshWalletInfo]);

  const connectWithProvider = useCallback(
    async (provider: EthereumProvider, walletName: string): Promise<boolean> => {
      setState((prev) => ({ ...prev, connecting: true, error: null }));
      try {
        await provider.request({ method: 'eth_requestAccounts' });
        setActiveProvider(provider);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(STORAGE_WALLET_MODE_KEY, 'injected');
          window.localStorage.setItem(STORAGE_WALLET_NAME_KEY, walletName);
          window.localStorage.removeItem(STORAGE_READONLY_ADDR_KEY);
        }
        // Prompt TataService Chain 810161 setup smoothly; keep connected even if user cancels switch
        await ensureTataChain(provider, true);
        await refreshWalletInfo(provider, walletName);
        setIsModalOpen(false);
        return true;
      } catch (err) {
        setState((prev) => ({
          ...prev,
          connecting: false,
          error: err instanceof Error ? err.message : 'Wallet connection rejected',
        }));
        return false;
      }
    },
    [ensureTataChain, refreshWalletInfo]
  );

  // Auto-connect inside mobile wallet DApp browsers when opened via ?autoConnect=1 deep link
  useEffect(() => {
    if (typeof window === 'undefined' || autoConnectRanRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autoConnect') !== '1') return;

    if (detectedProviders.length > 0) {
      autoConnectRanRef.current = true;
      const url = new URL(window.location.href);
      url.searchParams.delete('autoConnect');
      window.history.replaceState({}, '', url.toString());
      void connectWithProvider(detectedProviders[0].provider, detectedProviders[0].name);
    }
  }, [detectedProviders, connectWithProvider]);

  const connectWalletConnect = useCallback(
    async (projectIdOverride?: string, showBuiltInModal = true): Promise<boolean> => {
      const effectiveProjectId = (projectIdOverride ?? wcProjectId).trim();
      if (!effectiveProjectId) {
        setState((prev) => ({
          ...prev,
          error:
            'Enter a free Reown / WalletConnect Project ID from cloud.reown.com to pair via WalletConnect.',
        }));
        return false;
      }

      if (projectIdOverride !== undefined) {
        saveWalletConnectProjectId(effectiveProjectId);
        setWcProjectId(effectiveProjectId);
      }

      setState((prev) => ({ ...prev, connecting: true, error: null }));
      setWcPairingUri(null);
      try {
        const { EthereumProvider: WcEthereumProvider } = await import('@walletconnect/ethereum-provider');
        const explorerOrigin =
          typeof window !== 'undefined' && !window.location.hostname.endsWith('.run.app')
            ? window.location.origin
            : 'https://exploretata.duckdns.org';

        const wcProvider = await WcEthereumProvider.init({
          projectId: effectiveProjectId,
          optionalChains: [TATA_CHAIN_CONFIG.chainIdDecimal],
          rpcMap: {
            [TATA_CHAIN_CONFIG.chainIdDecimal]: walletPublicRpcUrl,
          },
          showQrModal: showBuiltInModal,
          optionalMethods: [
            'eth_sendTransaction',
            'personal_sign',
            'eth_signTypedData_v4',
            'wallet_switchEthereumChain',
            'wallet_addEthereumChain',
          ],
          metadata: {
            name: 'Tata Explorer',
            description: 'TataService Blockchain Explorer & Wallet Portal (Chain ID 810161)',
            url: explorerOrigin,
            icons: [`${explorerOrigin}${TATA_CHAIN_CONFIG.logoUrl}`],
          },
        });

        wcProvider.on('display_uri', (uri: string) => {
          setWcPairingUri(uri);
        });

        if (!wcProvider.session) {
          await wcProvider.connect();
        } else {
          await wcProvider.enable();
        }
        setWcPairingUri(null);
        wcProviderRef.current = wcProvider as unknown as EthereumProvider;
        setActiveProvider(wcProvider as unknown as EthereumProvider);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(STORAGE_WALLET_MODE_KEY, 'walletconnect');
          window.localStorage.setItem(STORAGE_WALLET_NAME_KEY, 'WalletConnect');
          window.localStorage.removeItem(STORAGE_READONLY_ADDR_KEY);
        }
        await ensureTataChain(wcProvider as unknown as EthereumProvider, true);
        await refreshWalletInfo(wcProvider as unknown as EthereumProvider, 'WalletConnect');
        setIsModalOpen(false);
        return true;
      } catch (err) {
        setWcPairingUri(null);
        setState((prev) => ({
          ...prev,
          connecting: false,
          error: err instanceof Error ? err.message : 'WalletConnect pairing cancelled or failed',
        }));
        return false;
      }
    },
    [walletPublicRpcUrl, wcProjectId, ensureTataChain, refreshWalletInfo]
  );

  const connectReadOnly = useCallback(
    async (rawAddress: string): Promise<boolean> => {
      const trimmed = rawAddress.trim();
      if (!isAddress(trimmed)) {
        setState((prev) => ({
          ...prev,
          error: 'Enter a valid 42-character 0x wallet address.',
        }));
        return false;
      }
      const checksum = getAddress(trimmed);
      setState((prev) => ({ ...prev, connecting: true, error: null }));
      const balanceTata = await readBalanceOnTataRpc(checksum);
      setActiveProvider(null);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_WALLET_MODE_KEY, 'readonly');
        window.localStorage.setItem(STORAGE_WALLET_NAME_KEY, 'Watch-Only Address');
        window.localStorage.setItem(STORAGE_READONLY_ADDR_KEY, checksum);
      }
      setState((prev) => ({
        ...prev,
        account: checksum,
        chainId: TATA_CHAIN_CONFIG.chainIdDecimal,
        balanceTata,
        connecting: false,
        error: null,
        connectedWalletName: 'Watch-Only Address',
        isReadOnly: true,
      }));
      setIsModalOpen(false);
      return true;
    },
    [readBalanceOnTataRpc]
  );

  const disconnect = useCallback(async () => {
    try {
      await wcProviderRef.current?.disconnect?.();
    } catch {
      // Ignore disconnect errors
    }
    wcProviderRef.current = null;
    setWcPairingUri(null);
    setActiveProvider(null);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_WALLET_MODE_KEY, 'disconnected');
      window.localStorage.removeItem(STORAGE_WALLET_NAME_KEY);
      window.localStorage.removeItem(STORAGE_READONLY_ADDR_KEY);
    }
    setState((prev) => ({
      ...prev,
      account: null,
      chainId: null,
      balanceTata: null,
      connecting: false,
      error: null,
      connectedWalletName: null,
      isReadOnly: false,
    }));
  }, []);

  const openModal = useCallback(() => {
    refreshInjectedProviders();
    setState((prev) => ({ ...prev, error: null }));
    setIsModalOpen(true);
  }, [refreshInjectedProviders]);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const connect = useCallback(async () => {
    openModal();
  }, [openModal]);

  const addOrSwitchTataChain = useCallback(async () => {
    const targetProvider = activeProvider ?? detectedProviders[0]?.provider ?? window.ethereum ?? null;
    if (!targetProvider) {
      openModal();
      return;
    }
    setState((prev) => ({ ...prev, error: null }));
    const ok = await ensureTataChain(targetProvider, false);
    if (ok) {
      await refreshWalletInfo(targetProvider);
    }
  }, [activeProvider, detectedProviders, ensureTataChain, refreshWalletInfo, openModal]);

  const updateWcProjectId = useCallback((nextId: string) => {
    saveWalletConnectProjectId(nextId);
    setWcProjectId(nextId.trim());
  }, []);

  return {
    ...state,
    activeProvider,
    detectedProviders,
    isTataNetwork: state.chainId === TATA_CHAIN_CONFIG.chainIdDecimal,
    isModalOpen,
    wcProjectId,
    wcPairingUri,
    openModal,
    closeModal,
    connect,
    connectWithProvider,
    connectWalletConnect,
    connectReadOnly,
    disconnect,
    addOrSwitchTataChain,
    refreshInjectedProviders,
    refreshWalletInfo,
    updateWcProjectId,
  };
}
