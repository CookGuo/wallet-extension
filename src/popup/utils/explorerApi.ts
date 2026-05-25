import type { TxRecord } from '../../shared/types';
import { ETHERSCAN_V2_API, ETHERSCAN_V2_CHAINS } from '../../shared/constants';

interface EtherscanTx {
  hash: string;
  from: string;
  to: string;
  value: string;
  gas: string;
  gasPrice: string;
  gasUsed: string;
  timeStamp: string;
  isError: string;
  input: string;
  type?: string;
  maxFeePerGas?: string;
  maxPriorityFeePerGas?: string;
}

interface EtherscanTokenTx {
  hash: string;
  from: string;
  to: string;
  contractAddress: string;
  tokenName?: string;
  tokenSymbol?: string;
  tokenDecimal?: string;
  value: string;
  timeStamp: string;
}

export async function fetchOnChainHistory(
  apiUrl: string,
  address: string,
  chainId: number,
  apiKey?: string | null,
  page = 1,
  offset = 50,
): Promise<TxRecord[]> {
  // 对支持的链使用 Etherscan V2 统一入口
  const baseUrl = ETHERSCAN_V2_CHAINS.has(chainId) ? ETHERSCAN_V2_API : apiUrl;

  const params = new URLSearchParams({
    module: 'account',
    action: 'txlist',
    address,
    sort: 'desc',
    page: String(page),
    offset: String(offset),
  });
  if (ETHERSCAN_V2_CHAINS.has(chainId)) params.set('chainid', String(chainId));
  if (apiKey) params.set('apikey', apiKey);

  const res = await fetch(`${baseUrl}?${params}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Explorer API ${res.status}`);

  const json = await res.json();
  if (json.status !== '1') {
    if (json.message === 'No transactions found') return [];
    throw new Error(json.result ?? json.message ?? 'Explorer API error');
  }

  const list: EtherscanTx[] = json.result ?? [];
  return list.map((tx): TxRecord => ({
    hash: tx.hash,
    from: tx.from,
    to: tx.to,
    value: tx.value,
    data: tx.input !== '0x' ? tx.input : undefined,
    chainId,
    status: tx.isError === '1' ? 'failed' : 'confirmed',
    timestamp: Number(tx.timeStamp) * 1000,
    type: tx.type === '2' ? 2 : 0,
    gasUsed: tx.gasUsed,
    gasLimit: tx.gas,
    gasPrice: tx.gasPrice,
    maxFeePerGas: tx.maxFeePerGas || undefined,
    maxPriorityFeePerGas: tx.maxPriorityFeePerGas || undefined,
    effectiveGasPrice: tx.gasPrice,
    gasFeeWei: tx.gasUsed && tx.gasPrice
      ? (BigInt(tx.gasUsed) * BigInt(tx.gasPrice)).toString()
      : undefined,
  }));
}

export interface OnChainTokenTransfer {
  hash: string;
  from: string;
  to: string;
  contractAddress: string;
  tokenName: string;
  tokenSymbol: string;
  tokenDecimal: number;
  value: string;
  timestamp: number;
  chainId: number;
}

export async function fetchOnChainTokenTransfers(
  apiUrl: string,
  address: string,
  chainId: number,
  apiKey?: string | null,
  page = 1,
  offset = 100,
): Promise<OnChainTokenTransfer[]> {
  const baseUrl = ETHERSCAN_V2_CHAINS.has(chainId) ? ETHERSCAN_V2_API : apiUrl;
  const params = new URLSearchParams({
    module: 'account',
    action: 'tokentx',
    address,
    sort: 'desc',
    page: String(page),
    offset: String(offset),
  });
  if (ETHERSCAN_V2_CHAINS.has(chainId)) params.set('chainid', String(chainId));
  if (apiKey) params.set('apikey', apiKey);

  const res = await fetch(`${baseUrl}?${params}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Explorer API ${res.status}`);

  const json = await res.json();
  if (json.status !== '1') {
    if (json.message === 'No transactions found') return [];
    throw new Error(json.result ?? json.message ?? 'Explorer API error');
  }

  const list: EtherscanTokenTx[] = json.result ?? [];
  return list.map((tx) => ({
    hash: tx.hash,
    from: tx.from,
    to: tx.to,
    contractAddress: tx.contractAddress,
    tokenName: tx.tokenName ?? 'Unknown Token',
    tokenSymbol: tx.tokenSymbol ?? 'UNKNOWN',
    tokenDecimal: Number(tx.tokenDecimal ?? '18') || 18,
    value: tx.value,
    timestamp: Number(tx.timeStamp) * 1000,
    chainId,
  }));
}

/** 将链上记录与本地待确认记录合并。
 *  已经出现在链上的本地待确认项会被移除。 */
export function mergeHistory(onChain: TxRecord[], localPending: TxRecord[]): TxRecord[] {
  const onChainHashes = new Set(onChain.map((t) => t.hash.toLowerCase()));
  const pendingOnly = localPending.filter(
    (t) => t.status === 'pending' && !onChainHashes.has(t.hash.toLowerCase()),
  );
  return [...pendingOnly, ...onChain];
}
