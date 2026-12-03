import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Boxes,
  Coins,
  FileCode2,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Pickaxe,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { TATA_CHAIN_CONFIG, getSavedEndpoints, saveEndpoints } from './config/chain';
import { useMetaMask } from './hooks/useMetaMask';
import {
  AddressDetail,
  ExplorerBlock,
  ExplorerLog,
  ExplorerStats,
  ExplorerTransaction,
  TataExplorerClient,
  ValidatorRecord,
  VerifiedContractSummary,
} from './services/explorerClient';
import {
  AddressDetailView,
  BlockDetailView,
  BlocksTableView,
  OverviewSection,
  TransactionDetailView,
  TransactionsTableView,
} from './components/OverviewAndTables';
import { ContractsView, ValidatorsView } from './components/ContractsAndValidators';
import { ConnectWalletModal } from './components/ConnectWalletModal';
import { TokenTransferView } from './components/TokenTransferView';
import { MiningView } from './components/MiningView';
import { TokensView } from './components/TokensView';
import { shortHash } from './components/Formatters';

type ActiveRoute =
  | { view: 'overview' }
  | { view: 'blocks' }
  | { view: 'block'; id: string }
  | { view: 'transactions' }
  | { view: 'tx'; hash: string }
  | { view: 'address'; address: string }
  | { view: 'contracts' }
  | { view: 'tokens' }
  | { view: 'validators' }
  | { view: 'transfer'; recipient?: string }
  | { view: 'mining' };

function getInitialRoute(): ActiveRoute {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('miner')) {
      return { view: 'mining' };
    }
    if (params.get('delegation')) {
      return { view: 'validators' };
    }
  }
  return { view: 'overview' };
}

export default function App() {
  const initialEndpoints = useMemo(() => getSavedEndpoints(), []);
  const [rpcUrl, setRpcUrl] = useState(initialEndpoints.rpcUrl);
  const [apiUrl, setApiUrl] = useState(initialEndpoints.apiUrl);
  const [showConfig, setShowConfig] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [draftRpc, setDraftRpc] = useState(initialEndpoints.rpcUrl);
  const [draftApi, setDraftApi] = useState(initialEndpoints.apiUrl);

  const [route, setRoute] = useState<ActiveRoute>(() => getInitialRoute());
  const [searchQuery, setSearchQuery] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);

  const [stats, setStats] = useState<ExplorerStats | null>(null);
  const [blocks, setBlocks] = useState<ExplorerBlock[]>([]);
  const [transactions, setTransactions] = useState<ExplorerTransaction[]>([]);
  const [contracts, setContracts] = useState<VerifiedContractSummary[]>([]);
  const [validators, setValidators] = useState<ValidatorRecord[]>([]);

  const [blockDetail, setBlockDetail] = useState<{ block: ExplorerBlock; transactions: ExplorerTransaction[] } | null>(null);
  const [txDetail, setTxDetail] = useState<{ transaction: ExplorerTransaction; logs: ExplorerLog[] } | null>(null);
  const [addressDetail, setAddressDetail] = useState<AddressDetail | null>(null);

  const [loading, setLoading] = useState(true);
  const [nodeError, setNodeError] = useState<string | null>(null);

  const client = useMemo(() => new TataExplorerClient(apiUrl, rpcUrl), [apiUrl, rpcUrl]);
  const wallet = useMetaMask(rpcUrl);

  const loadData = useCallback(async () => {
    setLoading(true);
    setNodeError(null);
    try {
      if (route.view === 'overview' || route.view === 'blocks' || route.view === 'transactions') {
        const [s, b, t] = await Promise.all([
          client.getStats(),
          client.getBlocks(20),
          client.getTransactions(20).catch(() => []),
        ]);
        setStats(s);
        setBlocks(b);
        setTransactions(t);
      } else if (route.view === 'block') {
        setBlockDetail(await client.getBlockDetail(route.id));
      } else if (route.view === 'tx') {
        setTxDetail(await client.getTransactionDetail(route.hash));
      } else if (route.view === 'address') {
        setAddressDetail(await client.getAddressDetail(route.address));
      } else if (route.view === 'contracts') {
        setContracts(await client.getContracts().catch(() => []));
      } else if (route.view === 'validators') {
        setValidators(await client.getValidators().catch(() => []));
      }
    } catch (err) {
      setNodeError(err instanceof Error ? err.message : 'Node endpoint unreachable');
    } finally {
      setLoading(false);
    }
  }, [client, route]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    const q = searchQuery.trim();
    if (!q) return;

    if (/^\d+$/.test(q)) {
      setRoute({ view: 'block', id: q });
    } else if (/^0x[0-9a-fA-F]{40}$/.test(q)) {
      setRoute({ view: 'address', address: q.toLowerCase() });
    } else if (/^0x[0-9a-fA-F]{64}$/.test(q)) {
      setRoute({ view: 'tx', hash: q.toLowerCase() });
    } else {
      setSearchError('Enter a valid block number, 0x address (42 chars), or transaction hash (66 chars).');
    }
  };

  const handleSaveEndpoints = (e: React.FormEvent) => {
    e.preventDefault();
    saveEndpoints(draftRpc, draftApi);
    setRpcUrl(draftRpc.trim());
    setApiUrl(draftApi.trim());
    setShowConfig(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Top-left 3-line menu button + Brand mark + wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setRoute({ view: 'overview' })}
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              <img
                src={TATA_CHAIN_CONFIG.logoUrl}
                alt="TataService Blockchain"
                className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <span>Tata Explorer</span>
            </button>
          </div>

          {/* Zone 2: Concise single-line nav links on desktop */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600">
            {(
              [
                ['overview', 'Overview'],
                ['blocks', 'Blocks'],
                ['transactions', 'Transactions'],
                ['tokens', 'Tokens'],
                ['contracts', 'Contracts'],
                ['validators', 'Validators'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoute({ view: key })}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  route.view === key
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => wallet.openModal()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>{wallet.account ? shortHash(wallet.account, 6, 4) : 'Connect Wallet'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Top-Left Slide-Over Menu Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl border-r border-slate-200 flex flex-col z-10">
            <div className="px-4 h-16 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2.5 font-display text-base font-bold text-slate-900">
                <img
                  src={TATA_CHAIN_CONFIG.logoUrl}
                  alt="TATA"
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
                <span>Tata Explorer</span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Primary Navigation & Tools */}
              <div className="space-y-1">
                <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Explorer &amp; Tools
                </div>
                {(
                  [
                    ['overview', 'Overview', LayoutDashboard],
                    ['mining', 'Mine TATA', Pickaxe],
                    ['transfer', 'Send / Receive', ArrowLeftRight],
                    ['tokens', 'Tokens / Coins', Coins],
                    ['blocks', 'Blocks', Boxes],
                    ['transactions', 'Transactions', ListOrdered],
                    ['contracts', 'Contracts', FileCode2],
                    ['validators', 'Validators', ShieldCheck],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setRoute({ view: key });
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors text-left ${
                      route.view === key
                        ? 'bg-teal-50 text-teal-800 border border-teal-200'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${route.view === key ? 'text-teal-700' : 'text-slate-500'}`} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* Network & Actions */}
              <div className="space-y-2 pt-4 border-t border-slate-200">
                <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Network &amp; Settings
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void wallet.addOrSwitchTataChain();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors text-left"
                >
                  <img
                    src={TATA_CHAIN_CONFIG.logoUrl}
                    alt="TATA"
                    className="w-4 h-4 rounded-full object-cover shrink-0"
                  />
                  <span>
                    {wallet.isTataNetwork && !wallet.isReadOnly ? 'Wallet: Chain 810161 Active' : 'Add TATA to Wallet'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowConfig((v) => !v);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors text-left"
                >
                  <Settings2 className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Node RPC</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void loadData();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors text-left"
                >
                  <RefreshCw className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Refresh</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Clean Search Bar Only */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2">
          <form onSubmit={handleSearch} className="flex-1 flex items-center gap-2 max-w-3xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Block Number, Tx Hash (0x...), or Address (0x...)"
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm font-mono bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
            >
              Lookup
            </button>
          </form>
        </div>

        {searchError && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 text-xs text-red-700">{searchError}</div>
        )}
        {wallet.error && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 text-xs text-red-700">{wallet.error}</div>
        )}

        {showConfig && (
          <form
            onSubmit={handleSaveEndpoints}
            className="max-w-7xl mx-auto px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
          >
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">JSON-RPC Endpoint URL</label>
              <input
                type="url"
                required
                value={draftRpc}
                onChange={(e) => setDraftRpc(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Explorer API URL</label>
              <input
                type="url"
                required
                value={draftApi}
                onChange={(e) => setDraftApi(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
            >
              Save Endpoints
            </button>
          </form>
        )}
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {route.view === 'overview' && (
          <OverviewSection
            stats={stats}
            blocks={blocks}
            transactions={transactions}
            loading={loading}
            error={nodeError}
            onOpenConfig={() => setShowConfig(true)}
            onViewAllBlocks={() => setRoute({ view: 'blocks' })}
            onViewAllTxs={() => setRoute({ view: 'transactions' })}
            onSelectBlock={(id) => setRoute({ view: 'block', id })}
            onSelectTx={(hash) => setRoute({ view: 'tx', hash })}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
          />
        )}

        {route.view === 'blocks' && (
          <BlocksTableView
            blocks={blocks}
            loading={loading}
            onSelectBlock={(id) => setRoute({ view: 'block', id })}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
          />
        )}

        {route.view === 'block' && blockDetail && (
          <BlockDetailView
            detail={blockDetail}
            onBack={() => setRoute({ view: 'blocks' })}
            onSelectTx={(hash) => setRoute({ view: 'tx', hash })}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
          />
        )}

        {route.view === 'transactions' && (
          <TransactionsTableView
            transactions={transactions}
            loading={loading}
            onSelectTx={(hash) => setRoute({ view: 'tx', hash })}
            onSelectBlock={(num) => setRoute({ view: 'block', id: num })}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
          />
        )}

        {route.view === 'tx' && txDetail && (
          <TransactionDetailView
            detail={txDetail}
            onBack={() => setRoute({ view: 'transactions' })}
            onSelectBlock={(id) => setRoute({ view: 'block', id })}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
          />
        )}

        {route.view === 'address' && addressDetail && (
          <AddressDetailView
            client={client}
            detail={addressDetail}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            isTataNetwork={wallet.isTataNetwork}
            onOpenWalletModal={() => wallet.openModal()}
            onSelectTx={(hash) => setRoute({ view: 'tx', hash })}
            onSelectBlock={(num) => setRoute({ view: 'block', id: num })}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
            onRefresh={() => void loadData()}
          />
        )}

        {route.view === 'contracts' && (
          <ContractsView
            client={client}
            contracts={contracts}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            onOpenWalletModal={() => wallet.openModal()}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
            onVerified={() => void loadData()}
          />
        )}

        {route.view === 'validators' && (
          <ValidatorsView
            validators={validators}
            apiUrl={apiUrl}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            isTataNetwork={wallet.isTataNetwork}
            onOpenWalletModal={() => wallet.openModal()}
            onSwitchToTataChain={wallet.addOrSwitchTataChain}
            onRefreshWallet={() => wallet.refreshWalletInfo()}
          />
        )}

        {route.view === 'transfer' && (
          <TokenTransferView
            client={client}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            isTataNetwork={wallet.isTataNetwork}
            balanceTata={wallet.balanceTata}
            initialRecipient={route.recipient}
            onOpenWalletModal={() => wallet.openModal()}
            onSwitchToTataChain={wallet.addOrSwitchTataChain}
            onRefreshWallet={() => wallet.refreshWalletInfo()}
            onSelectTx={(hash) => setRoute({ view: 'tx', hash })}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
          />
        )}

        {route.view === 'mining' && (
          <MiningView
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            isTataNetwork={wallet.isTataNetwork}
            balanceTata={wallet.balanceTata}
            onOpenWalletModal={() => wallet.openModal()}
            onSwitchToTataChain={wallet.addOrSwitchTataChain}
            onRefreshWallet={() => wallet.refreshWalletInfo()}
            onSelectTx={(hash) => setRoute({ view: 'tx', hash })}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
          />
        )}

        {route.view === 'tokens' && (
          <TokensView
            apiUrl={apiUrl}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            onOpenWalletModal={() => wallet.openModal()}
            onSelectAddress={(addr) => setRoute({ view: 'address', address: addr })}
          />
        )}

        {((route.view === 'block' && !blockDetail) ||
          (route.view === 'tx' && !txDetail) ||
          (route.view === 'address' && !addressDetail)) &&
          !loading &&
          nodeError && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-red-700">
              {nodeError}
            </div>
          )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="inline-flex items-center gap-2">
            <img
              src={TATA_CHAIN_CONFIG.logoUrl}
              alt="TataService Blockchain"
              className="w-5 h-5 rounded-full object-cover border border-slate-200 shrink-0"
            />
            <span>
              {TATA_CHAIN_CONFIG.chainName} · Chain ID {TATA_CHAIN_CONFIG.chainIdDecimal} · Symbol {TATA_CHAIN_CONFIG.nativeCurrency.symbol}
            </span>
          </div>
          <div className="font-mono">Total Genesis Supply: {TATA_CHAIN_CONFIG.totalSupplyTata} TATA</div>
        </div>
      </footer>
      <ConnectWalletModal
        isOpen={wallet.isModalOpen}
        onClose={wallet.closeModal}
        account={wallet.account}
        chainId={wallet.chainId}
        balanceTata={wallet.balanceTata}
        connectedWalletName={wallet.connectedWalletName}
        isReadOnly={wallet.isReadOnly}
        isTataNetwork={wallet.isTataNetwork}
        connecting={wallet.connecting}
        error={wallet.error}
        detectedProviders={wallet.detectedProviders}
        wcProjectId={wallet.wcProjectId}
        wcPairingUri={wallet.wcPairingUri}
        onRefreshProviders={wallet.refreshInjectedProviders}
        onConnectWithProvider={wallet.connectWithProvider}
        onConnectWalletConnect={wallet.connectWalletConnect}
        onAddOrSwitchChain={wallet.addOrSwitchTataChain}
        onDisconnect={wallet.disconnect}
        onViewAddress={(addr) => setRoute({ view: 'address', address: addr })}
        onOpenTransfer={() => setRoute({ view: 'transfer' })}
        onUpdateWcProjectId={wallet.updateWcProjectId}
      />
    </div>
  );
}
