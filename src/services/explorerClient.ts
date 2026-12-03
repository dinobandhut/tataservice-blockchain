import { Interface, JsonRpcProvider, formatEther, formatUnits, getAddress } from 'ethers';

export interface ExplorerStats {
  chainName: string;
  symbol: string;
  chainId: number;
  totalSupplyTata: string;
  latestBlock: number;
  finalizedBlock: number;
  justifiedEpoch: number;
  finalizedEpoch: number;
  totalTransactions: number;
  gasPriceWei: string;
  activeValidators: number;
  totalStakedGwei: string;
  source: 'indexer-api' | 'direct-rpc';
}

export interface ExplorerBlock {
  number: string | number;
  hash: string;
  parent_hash: string;
  timestamp: string | number;
  miner: string;
  gas_used: string;
  gas_limit: string;
  base_fee_per_gas: string;
  tx_count: number;
  size_bytes?: number;
  finalized?: boolean;
  state_root?: string;
  receipts_root?: string;
}

export interface ExplorerTransaction {
  hash: string;
  block_number: string | number;
  tx_index: number;
  from_address: string;
  to_address: string | null;
  value_wei: string;
  nonce?: number;
  gas_limit?: string;
  gas_used: string;
  effective_gas_price: string;
  input_data?: string;
  status: number;
  contract_address: string | null;
  timestamp: string | number;
}

export interface ExplorerLog {
  log_index: number;
  address: string;
  topic0: string | null;
  topic1: string | null;
  topic2: string | null;
  topic3: string | null;
  data: string;
}

export interface VerifiedContractSummary {
  address: string;
  name: string;
  compiler_version: string;
  evm_version: string;
  optimization_used: boolean;
  runs: number;
  bytecode_hash: string;
  verified_at: string;
  abi?: unknown[];
  source_code?: string;
}

export interface AddressDetail {
  address: string;
  balanceWei: string;
  txCount: number;
  isContract: boolean;
  verifiedContract: VerifiedContractSummary | null;
  transactions: ExplorerTransaction[];
}

export interface BalanceHistoryPoint {
  dateLabel: string;
  fullDate: string;
  timestamp: number;
  blockNumber: number | null;
  balanceWei: string;
  balanceTata: number;
  source: 'archive-rpc' | 'tx-derived' | 'pre-genesis';
}

export interface ValidatorRecord {
  validator_index: number;
  pubkey: string;
  withdrawal_credentials: string;
  effective_balance_gwei: number;
  balance_gwei: number;
  status: string;
  slashed: boolean;
  activation_epoch: number;
  exit_epoch: number;
}

export interface DiscoveredToken {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  totalSupplyRaw: string;
  totalSupplyFormatted: string;
  holderBalanceRaw?: string;
  holderBalanceFormatted?: string;
}

export interface TokenSearchResult {
  kind: 'contract' | 'wallet';
  searchedAddress: string;
  tokens: DiscoveredToken[];
}

const ERC20_IFACE = new Interface([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address owner) view returns (uint256)',
]);

const ERC20_BYTES32_IFACE = new Interface([
  'function name() view returns (bytes32)',
  'function symbol() view returns (bytes32)',
]);

const ERC20_TRANSFER_TOPIC0 = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

function decodeBytes32Ascii(rawHex: string): string {
  const clean = rawHex.replace(/^0x/, '');
  let out = '';
  for (let i = 0; i < clean.length; i += 2) {
    const code = Number.parseInt(clean.slice(i, i + 2), 16);
    if (code === 0) break;
    if (code >= 32 && code <= 126) out += String.fromCharCode(code);
  }
  return out.trim();
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(`Endpoint returned non-JSON response (${res.status})`);
    }
    const body = await res.json();
    if (!res.ok) {
      throw new Error((body as { error?: string })?.error || `HTTP ${res.status}`);
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

export class TataExplorerClient {
  constructor(
    public readonly apiUrl: string,
    public readonly rpcUrl: string
  ) {}

  private getRpcProvider(): JsonRpcProvider {
    return new JsonRpcProvider(this.rpcUrl, 810161, { staticNetwork: true });
  }

  async getStats(): Promise<ExplorerStats> {
    try {
      const data = await fetchJson<Omit<ExplorerStats, 'source'>>(`${this.apiUrl}/stats`);
      return { ...data, source: 'indexer-api' };
    } catch {
      const provider = this.getRpcProvider();
      const [blockNum, feeData] = await Promise.all([provider.getBlockNumber(), provider.getFeeData()]);
      return {
        chainName: 'TataService Blockchain',
        symbol: 'TATA',
        chainId: 810161,
        totalSupplyTata: '1000000000',
        latestBlock: blockNum,
        finalizedBlock: 0,
        justifiedEpoch: 0,
        finalizedEpoch: 0,
        totalTransactions: 0,
        gasPriceWei: (feeData.gasPrice ?? 1000000000n).toString(),
        activeValidators: 0,
        totalStakedGwei: '0',
        source: 'direct-rpc',
      };
    }
  }

  async getBlocks(limit = 15): Promise<ExplorerBlock[]> {
    try {
      const res = await fetchJson<{ blocks: ExplorerBlock[] }>(`${this.apiUrl}/blocks?limit=${limit}`);
      return res.blocks;
    } catch {
      const provider = this.getRpcProvider();
      const head = await provider.getBlockNumber();
      const count = Math.min(limit, head + 1);
      const numbers = Array.from({ length: count }, (_, idx) => head - idx);
      const rawBlocks = await Promise.all(numbers.map((n) => provider.getBlock(n, false)));
      return rawBlocks
        .filter((b): b is NonNullable<typeof b> => Boolean(b))
        .map((b) => ({
          number: b.number,
          hash: b.hash ?? '0x',
          parent_hash: b.parentHash,
          timestamp: b.timestamp,
          miner: b.miner,
          gas_used: b.gasUsed.toString(),
          gas_limit: b.gasLimit.toString(),
          base_fee_per_gas: (b.baseFeePerGas ?? 0n).toString(),
          tx_count: b.transactions.length,
          state_root: b.stateRoot ?? undefined,
          receipts_root: b.receiptsRoot ?? undefined,
        }));
    }
  }

  async getBlockDetail(identifier: string): Promise<{ block: ExplorerBlock; transactions: ExplorerTransaction[] }> {
    try {
      return await fetchJson<{ block: ExplorerBlock; transactions: ExplorerTransaction[] }>(
        `${this.apiUrl}/blocks/${encodeURIComponent(identifier)}`
      );
    } catch {
      const provider = this.getRpcProvider();
      const blockTag = /^\d+$/.test(identifier) ? Number(identifier) : identifier;
      const b = await provider.getBlock(blockTag, true);
      if (!b) throw new Error('Block not found');
      return {
        block: {
          number: b.number,
          hash: b.hash ?? '0x',
          parent_hash: b.parentHash,
          timestamp: b.timestamp,
          miner: b.miner,
          gas_used: b.gasUsed.toString(),
          gas_limit: b.gasLimit.toString(),
          base_fee_per_gas: (b.baseFeePerGas ?? 0n).toString(),
          tx_count: b.transactions.length,
          state_root: b.stateRoot ?? undefined,
          receipts_root: b.receiptsRoot ?? undefined,
        },
        transactions: b.prefetchedTransactions.map((tx, idx) => ({
          hash: tx.hash,
          block_number: b.number,
          tx_index: idx,
          from_address: tx.from,
          to_address: tx.to,
          value_wei: tx.value.toString(),
          gas_used: tx.gasLimit.toString(),
          effective_gas_price: (tx.gasPrice ?? 0n).toString(),
          status: 1,
          contract_address: null,
          timestamp: b.timestamp,
        })),
      };
    }
  }

  async getTransactions(limit = 15): Promise<ExplorerTransaction[]> {
    const res = await fetchJson<{ transactions: ExplorerTransaction[] }>(
      `${this.apiUrl}/transactions?limit=${limit}`
    );
    return res.transactions;
  }

  async getTransactionDetail(hash: string): Promise<{ transaction: ExplorerTransaction; logs: ExplorerLog[] }> {
    try {
      return await fetchJson<{ transaction: ExplorerTransaction; logs: ExplorerLog[] }>(
        `${this.apiUrl}/transactions/${encodeURIComponent(hash)}`
      );
    } catch {
      const provider = this.getRpcProvider();
      const [tx, receipt] = await Promise.all([
        provider.getTransaction(hash),
        provider.getTransactionReceipt(hash),
      ]);
      if (!tx) throw new Error('Transaction not found');
      const block = tx.blockNumber !== null ? await provider.getBlock(tx.blockNumber) : null;
      return {
        transaction: {
          hash: tx.hash,
          block_number: tx.blockNumber ?? 0,
          tx_index: receipt?.index ?? 0,
          from_address: tx.from,
          to_address: tx.to,
          value_wei: tx.value.toString(),
          nonce: tx.nonce,
          gas_limit: tx.gasLimit.toString(),
          gas_used: (receipt?.gasUsed ?? 0n).toString(),
          effective_gas_price: (receipt?.gasPrice ?? tx.gasPrice ?? 0n).toString(),
          input_data: tx.data,
          status: receipt?.status ?? 1,
          contract_address: receipt?.contractAddress ?? null,
          timestamp: block?.timestamp ?? 0,
        },
        logs: (receipt?.logs ?? []).map((l) => ({
          log_index: l.index,
          address: l.address,
          topic0: l.topics[0] ?? null,
          topic1: l.topics[1] ?? null,
          topic2: l.topics[2] ?? null,
          topic3: l.topics[3] ?? null,
          data: l.data,
        })),
      };
    }
  }

  async getAddressDetail(address: string): Promise<AddressDetail> {
    try {
      return await fetchJson<AddressDetail>(`${this.apiUrl}/address/${encodeURIComponent(address)}`);
    } catch {
      const provider = this.getRpcProvider();
      const [bal, nonce, code] = await Promise.all([
        provider.getBalance(address),
        provider.getTransactionCount(address),
        provider.getCode(address),
      ]);
      return {
        address: address.toLowerCase(),
        balanceWei: bal.toString(),
        txCount: nonce,
        isContract: code !== '0x',
        verifiedContract: null,
        transactions: [],
      };
    }
  }

  async getAddressBalanceHistory(
    address: string,
    currentBalanceWei: string,
    transactions: ExplorerTransaction[],
    days = 7
  ): Promise<BalanceHistoryPoint[]> {
    const provider = this.getRpcProvider();
    const normalizedAddr = address.toLowerCase();
    const nowSec = Math.floor(Date.now() / 1000);

    const reconstructBalanceAt = (targetTs: number): bigint => {
      let bal = BigInt(currentBalanceWei || '0');
      for (const tx of transactions) {
        const txTs = Number(tx.timestamp ?? 0);
        if (!txTs || txTs <= targetTs) continue;
        const fromMatch = tx.from_address?.toLowerCase() === normalizedAddr;
        const toMatch = tx.to_address?.toLowerCase() === normalizedAddr;
        const value = BigInt(tx.value_wei || '0');
        const gasFee = BigInt(tx.gas_used || '0') * BigInt(tx.effective_gas_price || '0');
        if (fromMatch) {
          bal += gasFee;
          if (tx.status === 1) bal += value;
        }
        if (toMatch && tx.status === 1) {
          bal -= value;
        }
      }
      return bal < 0n ? 0n : bal;
    };

    const [latestBlock, genesisBlock] = await Promise.all([
      provider.getBlock('latest').catch(() => null),
      provider.getBlock(0).catch(() => null),
    ]);

    const latestNum = latestBlock?.number ?? null;
    const latestTs = latestBlock?.timestamp ?? nowSec;
    const genesisTs = genesisBlock?.timestamp ?? latestTs;
    const avgBlockSec =
      latestNum !== null && latestNum > 0 && latestTs > genesisTs
        ? (latestTs - genesisTs) / latestNum
        : 12;

    const offsets = Array.from({ length: days }, (_, idx) => days - 1 - idx);

    return Promise.all(
      offsets.map(async (offset): Promise<BalanceHistoryPoint> => {
        const targetTs = offset === 0 ? latestTs : nowSec - offset * 86400;
        const dateObj = new Date(targetTs * 1000);
        const dateLabel =
          offset === 0
            ? 'Today'
            : dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const fullDate = dateObj.toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });

        if (offset === 0) {
          const weiStr = currentBalanceWei || '0';
          return {
            dateLabel,
            fullDate,
            timestamp: targetTs,
            blockNumber: latestNum,
            balanceWei: weiStr,
            balanceTata: Number(formatEther(BigInt(weiStr))),
            source: latestNum !== null ? 'archive-rpc' : 'tx-derived',
          };
        }

        if (latestNum === null) {
          const bal = reconstructBalanceAt(targetTs);
          return {
            dateLabel,
            fullDate,
            timestamp: targetTs,
            blockNumber: null,
            balanceWei: bal.toString(),
            balanceTata: Number(formatEther(bal)),
            source: 'tx-derived',
          };
        }

        if (targetTs < genesisTs) {
          return {
            dateLabel,
            fullDate,
            timestamp: targetTs,
            blockNumber: null,
            balanceWei: '0',
            balanceTata: 0,
            source: 'pre-genesis',
          };
        }

        const estBlock = Math.max(
          0,
          Math.min(latestNum, Math.round((targetTs - genesisTs) / avgBlockSec))
        );

        try {
          const historicalBal = await provider.getBalance(normalizedAddr, estBlock);
          return {
            dateLabel,
            fullDate,
            timestamp: targetTs,
            blockNumber: estBlock,
            balanceWei: historicalBal.toString(),
            balanceTata: Number(formatEther(historicalBal)),
            source: 'archive-rpc',
          };
        } catch {
          const bal = reconstructBalanceAt(targetTs);
          return {
            dateLabel,
            fullDate,
            timestamp: targetTs,
            blockNumber: estBlock,
            balanceWei: bal.toString(),
            balanceTata: Number(formatEther(bal)),
            source: 'tx-derived',
          };
        }
      })
    );
  }

  async getContracts(): Promise<VerifiedContractSummary[]> {
    const res = await fetchJson<{ contracts: VerifiedContractSummary[] }>(`${this.apiUrl}/contracts`);
    return res.contracts;
  }

  async getContractByAddress(address: string): Promise<VerifiedContractSummary> {
    const res = await fetchJson<{ contract: VerifiedContractSummary }>(
      `${this.apiUrl}/contracts/${encodeURIComponent(address)}`
    );
    return res.contract;
  }

  async verifyContract(payload: {
    address: string;
    contractName: string;
    compilerVersion: string;
    evmVersion: string;
    optimizationUsed: boolean;
    runs: number;
    sourceCode: string;
  }) {
    return fetchJson<{ status: string; contract: VerifiedContractSummary }>(`${this.apiUrl}/contracts/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  async getValidators(): Promise<ValidatorRecord[]> {
    const res = await fetchJson<{ validators: ValidatorRecord[] }>(`${this.apiUrl}/validators`);
    return res.validators;
  }

  private async probeErc20WithProvider(
    provider: JsonRpcProvider,
    contractAddr: string,
    holderAddress?: string
  ): Promise<DiscoveredToken | null> {
    const checksum = getAddress(contractAddr);
    const code = await provider.getCode(checksum).catch(() => '0x');
    if (!code || code === '0x') return null;

    const safeCall = async (data: string): Promise<string | null> => {
      try {
        const res = await provider.call({ to: checksum, data });
        return res && res !== '0x' ? res : null;
      } catch {
        return null;
      }
    };

    const [nameHex, symbolHex, decimalsHex, supplyHex, balHex] = await Promise.all([
      safeCall(ERC20_IFACE.encodeFunctionData('name')),
      safeCall(ERC20_IFACE.encodeFunctionData('symbol')),
      safeCall(ERC20_IFACE.encodeFunctionData('decimals')),
      safeCall(ERC20_IFACE.encodeFunctionData('totalSupply')),
      holderAddress
        ? safeCall(ERC20_IFACE.encodeFunctionData('balanceOf', [holderAddress]))
        : Promise.resolve(null),
    ]);

    if (!supplyHex) return null;

    let totalSupplyBigInt: bigint;
    try {
      totalSupplyBigInt = BigInt(ERC20_IFACE.decodeFunctionResult('totalSupply', supplyHex)[0].toString());
    } catch {
      return null;
    }

    let name = '';
    if (nameHex) {
      try {
        name = String(ERC20_IFACE.decodeFunctionResult('name', nameHex)[0]).trim();
      } catch {
        try {
          name = decodeBytes32Ascii(String(ERC20_BYTES32_IFACE.decodeFunctionResult('name', nameHex)[0]));
        } catch {
          name = '';
        }
      }
    }

    let symbol = '';
    if (symbolHex) {
      try {
        symbol = String(ERC20_IFACE.decodeFunctionResult('symbol', symbolHex)[0]).trim();
      } catch {
        try {
          symbol = decodeBytes32Ascii(String(ERC20_BYTES32_IFACE.decodeFunctionResult('symbol', symbolHex)[0]));
        } catch {
          symbol = '';
        }
      }
    }

    if (!name && !symbol) return null;

    let decimals = 18;
    if (decimalsHex) {
      try {
        decimals = Number(ERC20_IFACE.decodeFunctionResult('decimals', decimalsHex)[0]);
        if (!Number.isFinite(decimals) || decimals < 0 || decimals > 36) decimals = 18;
      } catch {
        decimals = 18;
      }
    }

    let holderBalanceRaw: string | undefined;
    let holderBalanceFormatted: string | undefined;
    if (holderAddress && balHex) {
      try {
        const bal = BigInt(ERC20_IFACE.decodeFunctionResult('balanceOf', balHex)[0].toString());
        holderBalanceRaw = bal.toString(10);
        holderBalanceFormatted = formatUnits(bal, decimals);
      } catch {
        // ignore invalid balanceOf decode
      }
    }

    return {
      address: checksum,
      name: name || symbol || 'Unnamed Token',
      symbol: symbol || 'TOKEN',
      decimals,
      totalSupplyRaw: totalSupplyBigInt.toString(10),
      totalSupplyFormatted: formatUnits(totalSupplyBigInt, decimals),
      holderBalanceRaw,
      holderBalanceFormatted,
    };
  }

  async lookupAddressTokens(
    targetAddress: string,
    connectedWallet?: string
  ): Promise<TokenSearchResult> {
    const checksum = getAddress(targetAddress.trim());
    const provider = this.getRpcProvider();
    const code = await provider.getCode(checksum);

    if (code && code !== '0x') {
      const token = await this.probeErc20WithProvider(provider, checksum, connectedWallet);
      if (token) {
        return { kind: 'contract', searchedAddress: checksum, tokens: [token] };
      }
    }

    // Either a wallet address (EOA) or a contract holding ERC-20 tokens
    try {
      const res = await fetchJson<{ address: string; count: number; tokens: DiscoveredToken[] }>(
        `${this.apiUrl}/tokens/holder/${encodeURIComponent(checksum)}`
      );
      return { kind: 'wallet', searchedAddress: checksum, tokens: res.tokens };
    } catch {
      const candidateSet = new Set<string>();
      const paddedAddr = '0x000000000000000000000000' + checksum.slice(2).toLowerCase();

      const [contractsRes, latestBlock] = await Promise.all([
        this.getContracts().catch(() => []),
        provider.getBlockNumber().catch(() => 0),
      ]);
      for (const c of contractsRes) {
        if (c.address) candidateSet.add(c.address.toLowerCase());
      }

      const minBlock = Math.max(0, latestBlock - 40_000);
      for (let toBlock = latestBlock; toBlock >= minBlock; toBlock -= 2000) {
        const fromBlock = Math.max(minBlock, toBlock - 1999);
        const logs = await provider
          .getLogs({
            fromBlock,
            toBlock,
            topics: [ERC20_TRANSFER_TOPIC0, null, paddedAddr],
          })
          .catch(() => []);
        for (const l of logs) {
          if (l.address) candidateSet.add(l.address.toLowerCase());
        }
        if (fromBlock === 0) break;
      }

      const probed = await Promise.all(
        Array.from(candidateSet).map((addr) => this.probeErc20WithProvider(provider, addr, checksum))
      );
      const held = probed.filter(
        (t): t is DiscoveredToken =>
          t !== null && Boolean(t.holderBalanceRaw) && BigInt(t.holderBalanceRaw!) > 0n
      );

      if (code && code !== '0x' && held.length === 0) {
        throw new Error('Smart contract found, but it does not expose ERC-20 token metadata (name / totalSupply).');
      }
      return { kind: 'wallet', searchedAddress: checksum, tokens: held };
    }
  }

  async getAllCreatedTokens(ownerAddress: string): Promise<DiscoveredToken[]> {
    try {
      const res = await fetchJson<{ count: number; tokens: DiscoveredToken[] }>(
        `${this.apiUrl}/tokens?owner=${encodeURIComponent(ownerAddress)}`
      );
      return res.tokens;
    } catch {
      // Fallback: scan contracts & ERC-20 Transfer logs directly via RPC + verified contracts
      const provider = this.getRpcProvider();
      const candidateSet = new Set<string>();

      const [contractsRes, txsRes, latestBlock] = await Promise.all([
        this.getContracts().catch(() => []),
        this.getTransactions(50).catch(() => []),
        provider.getBlockNumber().catch(() => 0),
      ]);

      for (const c of contractsRes) {
        if (c.address) candidateSet.add(c.address.toLowerCase());
      }
      for (const tx of txsRes) {
        if (tx.contract_address) candidateSet.add(tx.contract_address.toLowerCase());
      }

      // Scan Transfer logs in 2000-block chunks (up to last 40,000 blocks) within RPC limit
      const minBlock = Math.max(0, latestBlock - 40_000);
      for (let toBlock = latestBlock; toBlock >= minBlock; toBlock -= 2000) {
        const fromBlock = Math.max(minBlock, toBlock - 1999);
        const logs = await provider
          .getLogs({
            fromBlock,
            toBlock,
            topics: [ERC20_TRANSFER_TOPIC0],
          })
          .catch(() => []);
        for (const l of logs) {
          if (l.address) candidateSet.add(l.address.toLowerCase());
        }
        if (fromBlock === 0) break;
      }

      const probed = await Promise.all(
        Array.from(candidateSet).map((addr) => this.probeErc20WithProvider(provider, addr))
      );
      return probed.filter((t): t is DiscoveredToken => t !== null);
    }
  }

  async discoverDelegationVault(ownerAddress: string): Promise<string | null> {
    try {
      const res = await fetchJson<{ address: string | null }>(`${this.apiUrl}/delegation-vault`);
      if (res.address) return getAddress(res.address);
    } catch {
      // Backend may not expose /delegation-vault yet; fall back to direct tx/log scan
    }

    const provider = this.getRpcProvider();
    const ownerLower = ownerAddress.toLowerCase();
    const vaultIface = new Interface([
      'function owner() view returns (address)',
      'function aprBps() view returns (uint256)',
      'function renewalTermSeconds() view returns (uint256)',
      'function rewardReserveWei() view returns (uint256)',
    ]);

    const isMatchingVault = async (addr: string): Promise<boolean> => {
      try {
        const checksum = getAddress(addr);
        const [ownerHex, aprHex, termHex, reserveHex] = await Promise.all([
          provider.call({ to: checksum, data: vaultIface.encodeFunctionData('owner') }),
          provider.call({ to: checksum, data: vaultIface.encodeFunctionData('aprBps') }),
          provider.call({ to: checksum, data: vaultIface.encodeFunctionData('renewalTermSeconds') }),
          provider.call({ to: checksum, data: vaultIface.encodeFunctionData('rewardReserveWei') }),
        ]);
        const contractOwner = String(vaultIface.decodeFunctionResult('owner', ownerHex)[0]).toLowerCase();
        vaultIface.decodeFunctionResult('aprBps', aprHex);
        vaultIface.decodeFunctionResult('renewalTermSeconds', termHex);
        vaultIface.decodeFunctionResult('rewardReserveWei', reserveHex);
        return contractOwner === ownerLower;
      } catch {
        return false;
      }
    };

    try {
      const ownerDetail = await this.getAddressDetail(ownerLower);
      const deployTxs = (ownerDetail.transactions ?? []).filter(
        (tx) => tx.from_address?.toLowerCase() === ownerLower && !tx.to_address && tx.status === 1
      );
      for (const tx of deployTxs) {
        const receipt = await provider.getTransactionReceipt(tx.hash).catch(() => null);
        if (receipt?.contractAddress && (await isMatchingVault(receipt.contractAddress))) {
          return getAddress(receipt.contractAddress);
        }
      }
    } catch {
      // ignore address lookup failure
    }

    return null;
  }
}

