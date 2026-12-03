export const TATA_CHAIN_CONFIG = {
  chainIdDecimal: 810161,
  chainIdHex: '0xc5cb1',
  chainName: 'TataService Blockchain',
  logoUrl: '/assets/aistudio/file_00000000b0d48211bd321918d4c74cac_577a30c0.png',
  nativeCurrency: {
    name: 'TATA',
    symbol: 'TATA',
    decimals: 18,
  },
  totalSupplyTata: '1,000,000,000',
  ownerAddress: (import.meta.env.VITE_TATA_OWNER_ADDRESS as string | undefined)?.trim() || '0x3f48248ffe235a5205d1d781fb6c852c71fc1556',
  defaultRpcPath: '/rpc',
  defaultApiPath: '/api/v1',
};

const STORAGE_RPC_KEY = 'tataservice_rpc_url';
const STORAGE_API_KEY = 'tataservice_api_url';
const STORAGE_WC_PROJECT_ID_KEY = 'tataservice_wc_project_id';
export const DEFAULT_WALLETCONNECT_PROJECT_ID = 'a9727142d5c63bf2da69f13f1401ecba';

export function getSavedEndpoints(): { rpcUrl: string; apiUrl: string } {
  const defaultOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const envRpc = (import.meta.env.VITE_TATA_RPC_URL as string | undefined)?.trim();
  const envApi = (import.meta.env.VITE_TATA_API_URL as string | undefined)?.trim();

  if (typeof window === 'undefined') {
    return {
      rpcUrl: envRpc || 'http://127.0.0.1:4000/rpc',
      apiUrl: envApi || 'http://127.0.0.1:4000/api/v1',
    };
  }

  const savedRpc = window.localStorage.getItem(STORAGE_RPC_KEY)?.trim();
  const savedApi = window.localStorage.getItem(STORAGE_API_KEY)?.trim();

  return {
    rpcUrl: savedRpc || envRpc || `${defaultOrigin}${TATA_CHAIN_CONFIG.defaultRpcPath}`,
    apiUrl: savedApi || envApi || `${defaultOrigin}${TATA_CHAIN_CONFIG.defaultApiPath}`,
  };
}

export function saveEndpoints(rpcUrl: string, apiUrl: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_RPC_KEY, rpcUrl.trim());
  window.localStorage.setItem(STORAGE_API_KEY, apiUrl.trim());
}

const STORAGE_MINER_ADDRESS_KEY = 'tataservice_pow_miner_address';

export function getSavedWalletConnectProjectId(): string {
  const envId = (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envId || DEFAULT_WALLETCONNECT_PROJECT_ID;
  return (
    window.localStorage.getItem(STORAGE_WC_PROJECT_ID_KEY)?.trim() ||
    envId ||
    DEFAULT_WALLETCONNECT_PROJECT_ID
  );
}

export function saveWalletConnectProjectId(projectId: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = projectId.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_WC_PROJECT_ID_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_WC_PROJECT_ID_KEY);
  }
}

export const DEFAULT_MINER_ADDRESS = '0xb4b1191fbbd4184d86053a171848ca401e892c60';

export function getSavedMinerAddress(): string {
  const envAddr = (import.meta.env.VITE_TATA_MINER_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_MINER_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('miner')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr)) {
    window.localStorage.setItem(STORAGE_MINER_ADDRESS_KEY, queryAddr);
    return queryAddr;
  }
  return window.localStorage.getItem(STORAGE_MINER_ADDRESS_KEY)?.trim() || envAddr || DEFAULT_MINER_ADDRESS;
}

export function saveMinerAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_MINER_ADDRESS_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_MINER_ADDRESS_KEY);
  }
}

const STORAGE_VALIDATOR_MANAGER_KEY = 'tataservice_validator_manager_address';

export function getSavedValidatorManagerAddress(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(STORAGE_VALIDATOR_MANAGER_KEY)?.trim() || '';
}

export function saveValidatorManagerAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_VALIDATOR_MANAGER_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_VALIDATOR_MANAGER_KEY);
  }
}

const STORAGE_DELEGATION_CONTRACT_KEY = 'tataservice_delegation_contract_address';

export function getSavedDelegationAddress(): string {
  const envAddr = (import.meta.env.VITE_TATA_DELEGATION_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('delegation')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr)) {
    window.localStorage.setItem(STORAGE_DELEGATION_CONTRACT_KEY, queryAddr);
    return queryAddr;
  }
  return window.localStorage.getItem(STORAGE_DELEGATION_CONTRACT_KEY)?.trim() || envAddr;
}

export function saveDelegationAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_DELEGATION_CONTRACT_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_DELEGATION_CONTRACT_KEY);
  }
}

