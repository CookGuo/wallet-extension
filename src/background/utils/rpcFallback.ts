import { ethers } from 'ethers';
import { RPC_FALLBACKS } from '../../shared/constants';
import { getAlchemyUrl } from '../store/ApiKeyStore';

async function getFallbacks(chainId: number, primaryUrl: string): Promise<string[]> {
  const alchemyUrl = await getAlchemyUrl(chainId);
  const known = RPC_FALLBACKS[chainId] ?? [];
  const base = known.includes(primaryUrl) ? known : [primaryUrl, ...known];
  const list = alchemyUrl ? [alchemyUrl, ...base.filter((u) => u !== alchemyUrl)] : base;
  console.log(`[RPC] chain=${chainId} candidates=[${list.join(', ')}]`);
  return list;
}

export function makeProvider(chainId: number, rpcUrl: string): ethers.JsonRpcProvider {
  return new ethers.JsonRpcProvider(rpcUrl, chainId, { staticNetwork: true });
}

function isRetryableError(e: unknown): boolean {
  const topCode = (e as { code?: unknown })?.code;
  const nestedCode = (e as { error?: { code?: unknown } })?.error?.code;
  const msg = [
    (e as { message?: string })?.message ?? '',
    (e as { error?: { message?: string } })?.error?.message ?? '',
  ].join(' ').toLowerCase();

  return (
    topCode === 429 ||
    topCode === 401 ||
    topCode === 403 ||
    nestedCode === 429 ||
    nestedCode === 401 ||
    nestedCode === 403 ||
    nestedCode === -32603 ||
    msg.includes('429') ||
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('rate') ||
    msg.includes('limit') ||
    msg.includes('internal error') ||
    msg.includes('timeout') ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('server_error') ||
    msg.includes('econnrefused') ||
    msg.includes('api key disabled') ||
    msg.includes('tenant disabled')
  );
}

export async function withFallback<T>(
  chainId: number,
  primaryUrl: string,
  fn: (provider: ethers.JsonRpcProvider) => Promise<T>
): Promise<T> {
  const fallbacks = await getFallbacks(chainId, primaryUrl);

  let lastError: unknown;
  for (let i = 0; i < fallbacks.length; i++) {
    const url = fallbacks[i];
    const provider = makeProvider(chainId, url);
    try {
      const result = await fn(provider);
      if (i > 0) console.log(`[RPC] succeeded on fallback #${i}: ${url}`);
      return result;
    } catch (e) {
      lastError = e;
      const msg = (e as Error).message?.slice(0, 120) ?? '';
      if (!isRetryableError(e)) {
        console.warn(`[RPC] ${url} non-retryable error: ${msg}`);
        throw e;
      }
      console.warn(`[RPC] ${url} retryable error: ${msg} — trying next`);
    }
  }
  console.error(`[RPC] all ${fallbacks.length} nodes failed for chain=${chainId}`);
  throw lastError;
}
