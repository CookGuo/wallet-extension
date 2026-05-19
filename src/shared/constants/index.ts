import type { Network } from '../types';

// Alchemy 网址模板，填入 API 密钥后即可启用
export const ALCHEMY_RPC_TEMPLATES: Record<number, string> = {
  1:        'https://eth-mainnet.g.alchemy.com/v2/{KEY}',
  11155111: 'https://eth-sepolia.g.alchemy.com/v2/{KEY}',
  56:       'https://bnb-mainnet.g.alchemy.com/v2/{KEY}',
  137:      'https://polygon-mainnet.g.alchemy.com/v2/{KEY}',
  42161:    'https://arb-mainnet.g.alchemy.com/v2/{KEY}',
};

export function buildAlchemyUrl(chainId: number, apiKey: string): string | null {
  const tpl = ALCHEMY_RPC_TEMPLATES[chainId];
  if (!tpl) return null;
  return tpl.replace('{KEY}', apiKey);
}

export const RPC_FALLBACKS: Record<number, string[]> = {
  1:        ['https://ethereum.publicnode.com', 'https://eth.llamarpc.com'],
  11155111: ['https://ethereum-sepolia-rpc.publicnode.com', 'https://rpc2.sepolia.org'],
  56:       ['https://bsc-dataseed.binance.org', 'https://bsc.publicnode.com'],
  137:      ['https://polygon.publicnode.com', 'https://polygon-rpc.com'],
  42161:    ['https://arb1.arbitrum.io/rpc', 'https://arbitrum.publicnode.com'],
};

// 可稳定支持 eth_sendRawTransaction 的节点（不需要 API 密钥）
export const BROADCAST_RPC: Record<number, string> = {
  1:        'https://ethereum.publicnode.com',
  11155111: 'https://ethereum-sepolia-rpc.publicnode.com',
  56:       'https://bsc-dataseed.binance.org',
  137:      'https://polygon.publicnode.com',
  42161:    'https://arb1.arbitrum.io/rpc',
};
export const ETHERSCAN_V2_API = 'https://api.etherscan.io/v2/api';

// Etherscan V2 支持的 ChainId（使用 V2 入口而不是各链单独网址）
export const ETHERSCAN_V2_CHAINS = new Set([1, 11155111, 56, 137, 42161, 10, 8453]);

export const DEFAULT_NETWORKS: Network[] = [
  {
    chainId: 1,
    name: 'Ethereum Mainnet',
    rpcUrl: RPC_FALLBACKS[1][0],
    symbol: 'ETH',
    explorerUrl: 'https://etherscan.io',
    explorerApiUrl: ETHERSCAN_V2_API,
  },
  {
    chainId: 11155111,
    name: 'Sepolia Testnet',
    rpcUrl: RPC_FALLBACKS[11155111][0],
    symbol: 'ETH',
    explorerUrl: 'https://sepolia.etherscan.io',
    explorerApiUrl: ETHERSCAN_V2_API,
    isTestnet: true,
  },
  {
    chainId: 56,
    name: 'BNB Smart Chain',
    rpcUrl: RPC_FALLBACKS[56][0],
    symbol: 'BNB',
    explorerUrl: 'https://bscscan.com',
    explorerApiUrl: ETHERSCAN_V2_API,
  },
  {
    chainId: 137,
    name: 'Polygon',
    rpcUrl: RPC_FALLBACKS[137][0],
    symbol: 'MATIC',
    explorerUrl: 'https://polygonscan.com',
    explorerApiUrl: ETHERSCAN_V2_API,
  },
  {
    chainId: 42161,
    name: 'Arbitrum One',
    rpcUrl: RPC_FALLBACKS[42161][0],
    symbol: 'ETH',
    explorerUrl: 'https://arbiscan.io',
    explorerApiUrl: ETHERSCAN_V2_API,
  },
];

export const HD_PATH_BASE = "m/44'/60'/0'/0";

export const INPAGE_PROVIDER_ID = '__evm_wallet_provider__';

export const MUX_PROVIDER_CHANNEL    = 'provider';
export const MUX_CONTROL_CHANNEL     = 'control';
export const PORT_NAME_CONTENT       = 'evm-wallet-content';
export const PORT_NAME_UI            = 'evm-wallet-ui';
export const MUX_CONTROLLER_CHANNEL  = 'controller';
export const MUX_NOTIFICATION_CHANNEL = 'notification';
export const PORT_NAME_SANDBOX_BG = 'evm-wallet-sandbox-bg';
export const MUX_SANDBOX_CONTROLLER_CHANNEL = 'sandbox-controller';
export const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html';

export const ERC20_TRANSFER_ABI = [
  'function transfer(address to, uint256 amount) returns (bool)',
  'function balanceOf(address account) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
  'function name() view returns (string)',
];
