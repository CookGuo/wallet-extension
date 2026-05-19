export interface Account {
  address: string;
  index: number;
  name: string;
  type: 'hd' | 'imported';
  hdPath?: string;
}

export interface Network {
  chainId: number;
  name: string;
  rpcUrl: string;
  symbol: string;
  explorerUrl?: string;
  explorerApiUrl?: string;  // 兼容 Etherscan 的 API 入口
  isTestnet?: boolean;
}

export interface TxParams {
  from: string;
  to: string;
  value?: string;
  data?: string;
  gasLimit?: string;
  maxFeePerGas?: string;
  maxPriorityFeePerGas?: string;
  nonce?: number;
}

export interface TxRecord {
  hash: string;
  from: string;
  to: string;
  value: string;
  data?: string;
  chainId: number;
  status: 'pending' | 'confirmed' | 'failed';
  timestamp: number;
  type?: number;              // 0 = 传统交易，2 = EIP-1559
  gasUsed?: string;
  gasLimit?: string;
  maxFeePerGas?: string;      // 以太坊新费用机制，单位 wei
  maxPriorityFeePerGas?: string; // 以太坊新费用机制，单位 wei
  gasPrice?: string;          // 传统交易的价格，单位 wei
  effectiveGasPrice?: string; // 确认后填充，单位 wei
  gasFeeWei?: string;         // 交易已用燃料费 × 实际单价，确认后填充
  failReason?: string;
}

export interface VaultData {
  encrypted: string;
  salt: string;
  iv: string;
}

export type UiSurfaceMode = 'popup' | 'sidepanel';

export type MessageMethod =
  | 'wallet_createVault'
  | 'wallet_unlockVault'
  | 'wallet_lockVault'
  | 'wallet_isUnlocked'
  | 'wallet_getAccounts'
  | 'wallet_addAccount'
  | 'wallet_importPrivateKey'
  | 'wallet_exportMnemonic'
  | 'wallet_exportPrivateKey'
  | 'wallet_getState'
  | 'wallet_switchAccount'
  | 'wallet_getNetworks'
  | 'wallet_switchNetwork'
  | 'wallet_addNetwork'
  | 'wallet_sendTransaction'
  | 'wallet_signMessage'
  | 'wallet_signTypedData'
  | 'wallet_getTransactionHistory'
  | 'wallet_upsertTransactionHistory'
  | 'wallet_clearTransactionHistory'
  | 'wallet_estimateGas'
  | 'wallet_getGasPrice'
  | 'wallet_getBalance'
  | 'wallet_getTokenBalance'
  | 'dapp_requestAccounts'
  | 'dapp_getPermissions'
  | 'dapp_revokePermission';

export interface BackgroundMessage {
  id: string;
  method: MessageMethod | string;
  params?: unknown;
  origin?: string;
}

export interface BackgroundResponse {
  id: string;
  result?: unknown;
  error?: string;
}

export interface PendingRequest {
  id: string;
  payload: {
    method: string;
    origin?: string;
    txParams?: TxParams;
    address?: string;
    data?: string;
  };
}

export interface WalletState {
  isInitialized: boolean;
  isUnlocked: boolean;
  accounts: Account[];
  selectedAddress: string | null;
  networks: Network[];
  selectedChainId: number;
  permissions: Record<string, string[]>;
  pendingRequests: PendingRequest[];
}

export interface TokenInfo {
  address: string;
  symbol: string;
  decimals: number;
  name: string;
  logoUrl?: string;
}
