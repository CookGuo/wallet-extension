import { idbGet, idbSet } from '../../background/store/IndexedDbStore';
import type { Network } from '../../shared/types';
import { formatUnitsMaxDecimals } from '../../shared/utils';
import { fetchPortfolioAssets, type NativeAsset, type PortfolioNetworkResult, type TokenAsset } from './portfolio';

const CACHE_KEY_PREFIX = 'wallet_portfolio_tokens_v1';
const MAX_CACHE_ITEMS = 200;

export type CachedTokenAsset = {
  chainId: number;
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  balance: string;
  updatedAt: number;
};

function cacheKey(address: string) {
  return `${CACHE_KEY_PREFIX}:${address.toLowerCase()}`;
}

function assetKey(chainId: number, address: string) {
  return `${chainId}:${address.toLowerCase()}`;
}

function normalizeAddress(address: string) {
  return address.toLowerCase();
}

export async function readCachedTokenAssets(address: string): Promise<CachedTokenAsset[]> {
  const cached = await idbGet<CachedTokenAsset[]>(cacheKey(address));
  if (!Array.isArray(cached)) return [];
  return cached.filter((item) => item && typeof item.chainId === 'number' && typeof item.address === 'string');
}

export async function writeCachedTokenAssets(address: string, assets: CachedTokenAsset[]): Promise<void> {
  const sorted = [...assets].sort((a, b) => {
    const diff = b.updatedAt - a.updatedAt;
    if (diff !== 0) return diff;
    return a.symbol.localeCompare(b.symbol) || a.name.localeCompare(b.name);
  });
  await idbSet(cacheKey(address), sorted.slice(0, MAX_CACHE_ITEMS));
}

function toCachedTokenAsset(asset: TokenAsset): CachedTokenAsset {
  return {
    chainId: asset.chainId,
    address: normalizeAddress(asset.address),
    symbol: asset.symbol,
    name: asset.name,
    decimals: asset.decimals,
    balance: asset.balance,
    updatedAt: Date.now(),
  };
}

export function mergeTokenAssetCache(
  networkResults: PortfolioNetworkResult[],
  cachedAssets: CachedTokenAsset[],
): CachedTokenAsset[] {
  const byKey = new Map<string, CachedTokenAsset>();

  for (const asset of cachedAssets) {
    byKey.set(assetKey(asset.chainId, asset.address), asset);
  }

  for (const result of networkResults) {
    if (!result.ok) continue;

    for (const token of result.tokenAssets) {
      byKey.set(assetKey(token.chainId, token.address), toCachedTokenAsset(token));
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const diff = b.updatedAt - a.updatedAt;
    if (diff !== 0) return diff;
    return a.symbol.localeCompare(b.symbol) || a.name.localeCompare(b.name);
  }).slice(0, MAX_CACHE_ITEMS);
}

export function hydrateCachedTokenAssets(
  cachedAssets: CachedTokenAsset[],
  networks: Network[],
): TokenAsset[] {
  const networkByChain = new Map(networks.map((network) => [network.chainId, network]));

  return cachedAssets.map((asset) => {
    const network = networkByChain.get(asset.chainId);
    return {
      kind: 'token' as const,
      chainId: asset.chainId,
      networkName: network?.name ?? `Chain ${asset.chainId}`,
      symbol: asset.symbol,
      name: asset.name,
      address: asset.address,
      decimals: asset.decimals,
      balance: asset.balance,
      formattedBalance: formatUnitsMaxDecimals(asset.balance, asset.decimals, 5, 5),
      rpcUrl: network?.rpcUrl ?? '',
      explorerUrl: network?.explorerUrl,
    };
  });
}

export async function fetchMergedPortfolioAssets(
  networks: Network[],
  address: string,
  apiKey?: string | null,
): Promise<{
  nativeAssets: NativeAsset[];
  tokenAssets: TokenAsset[];
  assets: (NativeAsset | TokenAsset)[];
}> {
  const { nativeAssets, networkResults } = await fetchPortfolioAssets(networks, address, apiKey);

  const cached = await readCachedTokenAssets(address);
  const merged = mergeTokenAssetCache(networkResults, cached);
  await writeCachedTokenAssets(address, merged);

  const hydratedTokens = hydrateCachedTokenAssets(merged, networks);
  return {
    nativeAssets,
    tokenAssets: hydratedTokens,
    assets: [...nativeAssets, ...hydratedTokens],
  };
}
