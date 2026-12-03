import { Router, Request, Response } from 'express';
import { Interface, formatUnits, getAddress } from 'ethers';
import { z } from 'zod';
import { env } from '../config/env';
import { query } from '../db/pool';
import { gethRpcCall, lighthouseGet, BeaconValidatorEntry } from '../rpc/gethClient';
import { verifyAndStoreContract } from '../verifier/contractVerifier';

const AddressParam = z.string().regex(/^0x[0-9a-fA-F]{40}$/, 'Invalid EVM address');
const HashParam = z.string().regex(/^0x[0-9a-fA-F]{64}$/, 'Invalid 32-byte hash');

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

const TRANSFER_TOPIC0 = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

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

async function callViewHex(to: string, data: string): Promise<string | null> {
  try {
    const res = await gethRpcCall<string>('eth_call', [{ to, data }, 'latest']);
    if (!res || res === '0x') return null;
    return res;
  } catch {
    return null;
  }
}

async function probeErc20Token(
  address: string,
  holderAddress?: string
): Promise<{
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  totalSupplyRaw: string;
  totalSupplyFormatted: string;
  holderBalanceRaw?: string;
  holderBalanceFormatted?: string;
} | null> {
  const code = await gethRpcCall<string>('eth_getCode', [address, 'latest']).catch(() => '0x');
  if (!code || code === '0x') return null;

  const [nameHex, symbolHex, decimalsHex, supplyHex, balHex] = await Promise.all([
    callViewHex(address, ERC20_IFACE.encodeFunctionData('name')),
    callViewHex(address, ERC20_IFACE.encodeFunctionData('symbol')),
    callViewHex(address, ERC20_IFACE.encodeFunctionData('decimals')),
    callViewHex(address, ERC20_IFACE.encodeFunctionData('totalSupply')),
    holderAddress
      ? callViewHex(address, ERC20_IFACE.encodeFunctionData('balanceOf', [holderAddress]))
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
    address: getAddress(address),
    name: name || symbol || 'Unnamed Token',
    symbol: symbol || 'TOKEN',
    decimals,
    totalSupplyRaw: totalSupplyBigInt.toString(10),
    totalSupplyFormatted: formatUnits(totalSupplyBigInt, decimals),
    holderBalanceRaw,
    holderBalanceFormatted,
  };
}

const VerifyContractSchema = z.object({
  address: AddressParam,
  contractName: z.string().min(1).max(128),
  compilerVersion: z.string().min(1).max(64).default('0.8.24'),
  evmVersion: z.string().min(1).max(32).default('cancun'),
  optimizationUsed: z.boolean().default(true),
  runs: z.number().int().min(0).max(1_000_000).default(200),
  sourceCode: z.string().min(10).max(512_000),
  constructorArgs: z.string().max(16_384).optional().default(''),
});

export function createExplorerRouter(): Router {
  const router = Router();

  router.get('/stats', async (_req: Request, res: Response) => {
    const [cpRes, valStatsRes, gasHex] = await Promise.all([
      query<{
        latest_indexed_block: string;
        finalized_block: string;
        justified_epoch: string;
        finalized_epoch: string;
        total_txs: string;
        avg_gas_price_wei: string;
        updated_at: string;
      }>('SELECT * FROM chain_checkpoints WHERE id = 1'),
      query<{ active_count: string; total_staked_gwei: string }>(
        `SELECT
           COUNT(*) FILTER (WHERE status LIKE 'active%')::text AS active_count,
           COALESCE(SUM(effective_balance_gwei) FILTER (WHERE status LIKE 'active%'), 0)::text AS total_staked_gwei
         FROM validators`
      ),
      gethRpcCall<string>('eth_gasPrice').catch(() => null),
    ]);

    const cp = cpRes.rows[0];
    const valStats = valStatsRes.rows[0];
    let activeValidators = Number(valStats?.active_count ?? 0);
    let totalStakedGwei = valStats?.total_staked_gwei ?? '0';

    if (activeValidators === 0) {
      const liveVals = await lighthouseGet<{ data: BeaconValidatorEntry[] }>(
        '/eth/v1/beacon/states/head/validators'
      ).catch(() => null);
      if (liveVals?.data?.length) {
        const active = liveVals.data.filter((v) => v.status.startsWith('active'));
        activeValidators = active.length;
        totalStakedGwei = active
          .reduce((sum, v) => sum + BigInt(v.validator.effective_balance || '0'), 0n)
          .toString();
      }
    }

    res.json({
      chainName: 'TataService Blockchain',
      symbol: 'TATA',
      chainId: env.CHAIN_ID,
      totalSupplyTata: env.TOTAL_SUPPLY_TATA,
      latestBlock: Number(cp?.latest_indexed_block ?? -1),
      finalizedBlock: Number(cp?.finalized_block ?? 0),
      justifiedEpoch: Number(cp?.justified_epoch ?? 0),
      finalizedEpoch: Number(cp?.finalized_epoch ?? 0),
      totalTransactions: Number(cp?.total_txs ?? 0),
      gasPriceWei: gasHex ? BigInt(gasHex).toString(10) : cp?.avg_gas_price_wei ?? '1000000000',
      activeValidators,
      totalStakedGwei,
      updatedAt: cp?.updated_at ?? null,
    });
  });

  router.get('/blocks', async (req: Request, res: Response) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));

    const result = await query(
      `SELECT number, hash, parent_hash, timestamp, miner, gas_used, gas_limit,
              base_fee_per_gas, tx_count, size_bytes, finalized
       FROM blocks
       ORDER BY number DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({ blocks: result.rows, limit, offset });
  });

  router.get('/blocks/:identifier', async (req: Request, res: Response) => {
    const identifier = String(req.params.identifier ?? '').trim();
    const isHash = /^0x[0-9a-fA-F]{64}$/.test(identifier);
    const isNum = /^\d+$/.test(identifier);

    if (!isHash && !isNum) {
      res.status(400).json({ error: 'Block identifier must be a non-negative integer or 32-byte block hash' });
      return;
    }

    const blockRes = isHash
      ? await query('SELECT * FROM blocks WHERE hash = $1', [identifier.toLowerCase()])
      : await query('SELECT * FROM blocks WHERE number = $1', [Number(identifier)]);

    if (blockRes.rowCount === 0) {
      res.status(404).json({ error: 'Block not found' });
      return;
    }

    const block = blockRes.rows[0];
    const txsRes = await query(
      `SELECT hash, tx_index, from_address, to_address, value_wei, gas_used, effective_gas_price, status, contract_address
       FROM transactions WHERE block_number = $1 ORDER BY tx_index ASC`,
      [block.number]
    );

    res.json({ block, transactions: txsRes.rows });
  });

  router.get('/transactions', async (req: Request, res: Response) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));

    const result = await query(
      `SELECT hash, block_number, tx_index, from_address, to_address, value_wei,
              gas_used, effective_gas_price, status, contract_address, timestamp
       FROM transactions
       ORDER BY block_number DESC, tx_index DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({ transactions: result.rows, limit, offset });
  });

  router.get('/transactions/:hash', async (req: Request, res: Response) => {
    const parsed = HashParam.safeParse(req.params.hash);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid transaction hash' });
      return;
    }

    const txHash = parsed.data.toLowerCase();
    const txRes = await query('SELECT * FROM transactions WHERE hash = $1', [txHash]);
    if (txRes.rowCount === 0) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }

    const logsRes = await query(
      'SELECT log_index, address, topic0, topic1, topic2, topic3, data FROM event_logs WHERE tx_hash = $1 ORDER BY log_index ASC',
      [txHash]
    );

    res.json({ transaction: txRes.rows[0], logs: logsRes.rows });
  });

  router.get('/address/:address', async (req: Request, res: Response) => {
    const parsed = AddressParam.safeParse(req.params.address);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid address format' });
      return;
    }

    const address = parsed.data.toLowerCase();
    const [addrRes, txsRes, contractRes, liveBalHex, liveNonceHex, liveCodeHex] = await Promise.all([
      query('SELECT * FROM addresses WHERE address = $1', [address]),
      query(
        `SELECT hash, block_number, from_address, to_address, value_wei, gas_used, effective_gas_price, status, timestamp
         FROM transactions
         WHERE from_address = $1 OR to_address = $1
         ORDER BY block_number DESC, tx_index DESC
         LIMIT 50`,
        [address]
      ),
      query('SELECT address, name, compiler_version, evm_version, optimization_used, runs, abi, verified_at FROM verified_contracts WHERE address = $1', [
        address,
      ]),
      gethRpcCall<string>('eth_getBalance', [address, 'latest']).catch(() => null),
      gethRpcCall<string>('eth_getTransactionCount', [address, 'latest']).catch(() => null),
      gethRpcCall<string>('eth_getCode', [address, 'latest']).catch(() => null),
    ]);

    const dbRow = addrRes.rows[0];
    const balanceWei = liveBalHex ? BigInt(liveBalHex).toString(10) : dbRow?.balance_wei ?? '0';
    const txCount = liveNonceHex ? Number(BigInt(liveNonceHex)) : Number(dbRow?.tx_count ?? 0);
    const isContract = liveCodeHex ? liveCodeHex !== '0x' : Boolean(dbRow?.is_contract);

    res.json({
      address,
      balanceWei,
      txCount,
      isContract,
      verifiedContract: contractRes.rows[0] ?? null,
      transactions: txsRes.rows,
    });
  });

  router.get('/contracts', async (_req: Request, res: Response) => {
    const result = await query(
      `SELECT address, name, compiler_version, evm_version, optimization_used, runs, bytecode_hash, verified_at
       FROM verified_contracts
       ORDER BY verified_at DESC
       LIMIT 100`
    );
    res.json({ contracts: result.rows });
  });

  router.get('/contracts/:address', async (req: Request, res: Response) => {
    const parsed = AddressParam.safeParse(req.params.address);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid contract address' });
      return;
    }

    const result = await query('SELECT * FROM verified_contracts WHERE address = $1', [
      parsed.data.toLowerCase(),
    ]);
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Verified contract not found' });
      return;
    }

    res.json({ contract: result.rows[0] });
  });

  router.post('/contracts/verify', async (req: Request, res: Response) => {
    const parsed = VerifyContractSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid verification payload', details: parsed.error.flatten() });
      return;
    }

    try {
      const verified = await verifyAndStoreContract(parsed.data);
      res.json({ status: 'verified', contract: verified });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Contract verification failed';
      res.status(400).json({ error: msg });
    }
  });

  // Owner-restricted full registry of ERC-20 tokens created on TataService Blockchain
  router.get('/tokens', async (req: Request, res: Response) => {
    const requester = String(req.header('x-wallet-address') ?? req.query.owner ?? '').trim().toLowerCase();
    if (!requester || requester !== env.OWNER_ADDRESS.toLowerCase()) {
      res.status(403).json({
        error: 'Owner wallet permission required to view all tokens created on the blockchain.',
      });
      return;
    }

    const candidatesRes = await query<{ addr: string }>(
      `SELECT DISTINCT LOWER(addr) AS addr FROM (
         SELECT address AS addr FROM addresses WHERE is_contract = TRUE
         UNION
         SELECT contract_address AS addr FROM transactions WHERE contract_address IS NOT NULL
         UNION
         SELECT address AS addr FROM verified_contracts
         UNION
         SELECT address AS addr FROM event_logs WHERE topic0 = $1
       ) AS c
       LIMIT 300`,
      [TRANSFER_TOPIC0]
    );

    const probed = await Promise.all(
      candidatesRes.rows.map((row) => probeErc20Token(row.addr))
    );
    const tokens = probed.filter((t): t is NonNullable<typeof t> => t !== null);

    res.json({ count: tokens.length, tokens });
  });

  // Public wallet-address token holdings search (returns only tokens held by that specific wallet address)
  router.get('/tokens/holder/:address', async (req: Request, res: Response) => {
    const parsed = AddressParam.safeParse(req.params.address);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid wallet address' });
      return;
    }

    const holderLower = parsed.data.toLowerCase();
    const paddedTopic = '0x000000000000000000000000' + holderLower.slice(2);

    const candidatesRes = await query<{ addr: string }>(
      `SELECT DISTINCT LOWER(addr) AS addr FROM (
         SELECT address AS addr FROM event_logs
         WHERE topic0 = $1 AND (topic1 = $2 OR topic2 = $2)
         UNION
         SELECT address AS addr FROM verified_contracts
       ) AS c
       LIMIT 200`,
      [TRANSFER_TOPIC0, paddedTopic]
    );

    const probed = await Promise.all(
      candidatesRes.rows.map((row) => probeErc20Token(row.addr, holderLower))
    );
    const heldTokens = probed.filter(
      (t): t is NonNullable<typeof t> =>
        t !== null && Boolean(t.holderBalanceRaw) && BigInt(t.holderBalanceRaw!) > 0n
    );

    res.json({ address: getAddress(holderLower), count: heldTokens.length, tokens: heldTokens });
  });

  // Public single-contract ERC-20 token search by contract address
  router.get('/tokens/:address', async (req: Request, res: Response) => {
    const parsed = AddressParam.safeParse(req.params.address);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid token contract address' });
      return;
    }

    const holderRaw = String(req.query.holder ?? '').trim();
    const holder = /^0x[0-9a-fA-F]{40}$/.test(holderRaw) ? holderRaw.toLowerCase() : undefined;

    const token = await probeErc20Token(parsed.data.toLowerCase(), holder);
    if (!token) {
      res.status(404).json({ error: 'No ERC-20 token contract found at this address' });
      return;
    }

    res.json({ token });
  });

  // Public auto-discovery of the official owner-deployed TataValidatorDelegation contract
  router.get('/delegation-vault', async (_req: Request, res: Response) => {
    const ownerLower = env.OWNER_ADDRESS.toLowerCase();
    const deployedRes = await query<{ contract_address: string }>(
      `SELECT contract_address
       FROM transactions
       WHERE from_address = $1
         AND contract_address IS NOT NULL
         AND status = 1
       ORDER BY block_number DESC, tx_index DESC
       LIMIT 25`,
      [ownerLower]
    );

    const vaultIface = new Interface([
      'function owner() view returns (address)',
      'function aprBps() view returns (uint256)',
      'function renewalTermSeconds() view returns (uint256)',
      'function rewardReserveWei() view returns (uint256)',
    ]);

    for (const row of deployedRes.rows) {
      const addr = row.contract_address;
      const [ownerHex, aprHex, termHex, reserveHex] = await Promise.all([
        callViewHex(addr, vaultIface.encodeFunctionData('owner')),
        callViewHex(addr, vaultIface.encodeFunctionData('aprBps')),
        callViewHex(addr, vaultIface.encodeFunctionData('renewalTermSeconds')),
        callViewHex(addr, vaultIface.encodeFunctionData('rewardReserveWei')),
      ]);

      if (ownerHex && aprHex && termHex && reserveHex) {
        try {
          const contractOwner = String(vaultIface.decodeFunctionResult('owner', ownerHex)[0]).toLowerCase();
          if (contractOwner === ownerLower) {
            res.json({
              address: getAddress(addr),
              owner: getAddress(contractOwner),
              aprBps: Number(vaultIface.decodeFunctionResult('aprBps', aprHex)[0]),
              rewardReserveWei: String(vaultIface.decodeFunctionResult('rewardReserveWei', reserveHex)[0]),
            });
            return;
          }
        } catch {
          // Not a TataValidatorDelegation contract; check next candidate
        }
      }
    }

    res.json({ address: null });
  });

  router.get('/validators', async (_req: Request, res: Response) => {
    const result = await query(
      `SELECT validator_index, pubkey, withdrawal_credentials, effective_balance_gwei,
              balance_gwei, status, slashed, activation_epoch, exit_epoch, updated_at
       FROM validators
       ORDER BY validator_index ASC
       LIMIT 500`
    );

    if (result.rows.length > 0) {
      res.json({ validators: result.rows });
      return;
    }

    const liveVals = await lighthouseGet<{ data: BeaconValidatorEntry[] }>(
      '/eth/v1/beacon/states/head/validators'
    ).catch(() => null);

    const fallbackRows = (liveVals?.data ?? []).slice(0, 500).map((v) => ({
      validator_index: String(v.index),
      pubkey: v.validator.pubkey.toLowerCase(),
      withdrawal_credentials: v.validator.withdrawal_credentials.toLowerCase(),
      effective_balance_gwei: String(v.validator.effective_balance),
      balance_gwei: String(v.balance),
      status: v.status,
      slashed: Boolean(v.validator.slashed),
      activation_epoch: String(v.validator.activation_epoch),
      exit_epoch: String(v.validator.exit_epoch),
      updated_at: new Date().toISOString(),
    }));

    res.json({ validators: fallbackRows });
  });

  router.get('/gas', async (_req: Request, res: Response) => {
    const [gasHex, recentBlocks] = await Promise.all([
      gethRpcCall<string>('eth_gasPrice').catch(() => null),
      query<{ number: string; base_fee_per_gas: string; gas_used: string; gas_limit: string; timestamp: string }>(
        'SELECT number, base_fee_per_gas, gas_used, gas_limit, timestamp FROM blocks ORDER BY number DESC LIMIT 20'
      ),
    ]);

    res.json({
      gasPriceWei: gasHex ? BigInt(gasHex).toString(10) : recentBlocks.rows[0]?.base_fee_per_gas ?? '1000000000',
      recentBlocks: recentBlocks.rows,
    });
  });

  router.get('/search', async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      res.status(400).json({ error: 'Missing query parameter q' });
      return;
    }

    if (/^\d+$/.test(q)) {
      res.json({ type: 'block', target: `/blocks/${q}` });
      return;
    }

    if (/^0x[0-9a-fA-F]{40}$/.test(q)) {
      res.json({ type: 'address', target: `/address/${q.toLowerCase()}` });
      return;
    }

    if (/^0x[0-9a-fA-F]{64}$/.test(q)) {
      const txMatch = await query('SELECT hash FROM transactions WHERE hash = $1', [q.toLowerCase()]);
      if ((txMatch.rowCount ?? 0) > 0) {
        res.json({ type: 'transaction', target: `/transactions/${q.toLowerCase()}` });
        return;
      }
      const blockMatch = await query('SELECT number FROM blocks WHERE hash = $1', [q.toLowerCase()]);
      if ((blockMatch.rowCount ?? 0) > 0) {
        res.json({ type: 'block', target: `/blocks/${blockMatch.rows[0].number}` });
        return;
      }
    }

    res.status(404).json({ error: 'No matching block, transaction, or address found' });
  });

  return router;
}
