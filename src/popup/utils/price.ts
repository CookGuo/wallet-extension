import { formatUnitsMaxDecimals } from '../../shared/utils';

const NATIVE_USD_PRICE_IDS: Record<number, string> = {
  1: 'ethereum',
  56: 'binancecoin',
  137: 'matic-network',
  42161: 'ethereum',
  8453: 'ethereum',
  10: 'ethereum',
};

const NATIVE_USD_PRICE_SYMBOLS: Record<string, string> = {
  ETH: 'ethereum',
  BNB: 'binancecoin',
  MATIC: 'matic-network',
  POL: 'matic-network',
  AVAX: 'avalanche-2',
  OP: 'ethereum',
  ARB: 'ethereum',
  BASE: 'ethereum',
  FTM: 'fantom',
};

function resolveCoinId(chainId: number, symbol?: string | null): string | null {
  const byChain = NATIVE_USD_PRICE_IDS[chainId];
  if (byChain) return byChain;
  const normalized = symbol?.trim().toUpperCase();
  if (!normalized) return null;
  return NATIVE_USD_PRICE_SYMBOLS[normalized] ?? null;
}

async function fetchCoinGeckoPrice(coinId: string): Promise<number | null> {
  try {
    const resp = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coinId)}&vs_currencies=usd`,
    );
    if (!resp.ok) return null;
    const data = await resp.json() as Record<string, { usd?: number }>;
    const price = data[coinId]?.usd;
    return typeof price === 'number' && Number.isFinite(price) && price > 0 ? price : null;
  } catch {
    return null;
  }
}

export async function fetchNativeUsdPrice(chainId: number, symbol?: string | null): Promise<number | null> {
  const coinId = resolveCoinId(chainId, symbol);
  if (!coinId) return null;
  return fetchCoinGeckoPrice(coinId);
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return '$0';
  if (value > 0 && value < 0.00001) return '<$0.00001';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 5,
  }).format(value);
}

export function formatUsdFromWei(wei: bigint | string, usdPerEth: number): string {
  if (!Number.isFinite(usdPerEth) || usdPerEth <= 0) return '$0.00';

  const raw = typeof wei === 'string' ? BigInt(wei) : wei;
  if (raw === BigInt(0)) return '$0';

  const priceScale = BigInt(10 ** 8);
  const scaledPrice = BigInt(Math.round(usdPerEth * Number(priceScale)));
  const scaledUsd = (raw * scaledPrice + BigInt(5) * BigInt(10) ** BigInt(17)) / BigInt(10) ** BigInt(18);
  return `$${formatUnitsMaxDecimals(scaledUsd, 8, 5, 5)}`;
}
