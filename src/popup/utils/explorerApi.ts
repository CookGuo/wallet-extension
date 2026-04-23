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

export async function fetchOnChainHistory(
  apiUrl: string,
  address: string,
  chainId: number,
  apiKey?: string | null,
  page = 1,
  offset = 50,
): Promise<TxRecord[]> {
  // Use Etherscan V2 unified endpoint for supported chains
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

/** Merge on-chain records with local pending records.
 *  Local pending entries that already appear on-chain are dropped. */
export function mergeHistory(onChain: TxRecord[], localPending: TxRecord[]): TxRecord[] {
  const onChainHashes = new Set(onChain.map((t) => t.hash.toLowerCase()));
  const pendingOnly = localPending.filter(
    (t) => t.status === 'pending' && !onChainHashes.has(t.hash.toLowerCase()),
  );
  return [...pendingOnly, ...onChain];
}
