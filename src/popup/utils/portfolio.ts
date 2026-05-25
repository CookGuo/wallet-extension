import { ethers } from 'ethers';
import { ERC20_TRANSFER_ABI } from '../../shared/constants';
import type { Network } from '../../shared/types';
import { formatNativeBalanceDisplay, formatUnitsMaxDecimals } from '../../shared/utils';
import { fetchOnChainTokenTransfers, type OnChainTokenTransfer } from './explorerApi';

export type NativeAsset = {
  kind: 'native';
  chainId: number;
  networkName: string;
  symbol: string;
  balance: string;
  formattedBalance: string;
  rpcUrl: string;
  explorerUrl?: string;
};

export type TokenAsset = {
  kind: 'token';
  chainId: number;
  networkName: string;
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  balance: string;
  formattedBalance: string;
  rpcUrl: string;
  explorerUrl?: string;
};

export type PortfolioAsset = NativeAsset | TokenAsset;

export type PortfolioNetworkResult = {
  chainId: number;
  ok: boolean;
  nativeAsset: NativeAsset;
  tokenAssets: TokenAsset[];
  assets: PortfolioAsset[];
};

function makeProvider(rpcUrl: string) {
  return new ethers.JsonRpcProvider(rpcUrl);
}

function mergeTokenTransfers(transfers: OnChainTokenTransfer[]) {
  const seen = new Map<string, OnChainTokenTransfer>();
  for (const tx of transfers) {
    const key = tx.contractAddress.toLowerCase();
    if (!seen.has(key)) seen.set(key, tx);
  }
  return Array.from(seen.values());
}

async function loadNetworkAssets(
  network: Network,
  address: string,
  apiKey?: string | null,
) {
  const provider = makeProvider(network.rpcUrl);
  const [nativeBalanceRaw, transfers] = await Promise.all([
    provider.getBalance(address).catch(() => BigInt(0)),
    network.explorerApiUrl
      ? fetchOnChainTokenTransfers(network.explorerApiUrl, address, network.chainId, apiKey).catch(() => [])
      : Promise.resolve([] as OnChainTokenTransfer[]),
  ]);

  const nativeAsset: NativeAsset = {
    kind: 'native',
    chainId: network.chainId,
    networkName: network.name,
    symbol: network.symbol,
    balance: nativeBalanceRaw.toString(),
    formattedBalance: formatNativeBalanceDisplay(nativeBalanceRaw, 18, 5),
    rpcUrl: network.rpcUrl,
    explorerUrl: network.explorerUrl,
  };

  const tokenAssets: TokenAsset[] = [];
  const discoveredTokens = mergeTokenTransfers(transfers);

  const tokenResults = await Promise.all(
    discoveredTokens.map(async (token) => {
      try {
        const contract = new ethers.Contract(token.contractAddress, ERC20_TRANSFER_ABI, provider);
        const balanceRaw = await contract.balanceOf(address);
        if (balanceRaw === BigInt(0)) return null;

        return {
          kind: 'token' as const,
          chainId: network.chainId,
          networkName: network.name,
          symbol: token.tokenSymbol,
          name: token.tokenName,
          address: token.contractAddress,
          decimals: token.tokenDecimal || 18,
          balance: balanceRaw.toString(),
          formattedBalance: formatUnitsMaxDecimals(balanceRaw, token.tokenDecimal || 18, 5, 5),
          rpcUrl: network.rpcUrl,
          explorerUrl: network.explorerUrl,
        };
      } catch {
        return null;
      }
    }),
  );

  for (const item of tokenResults) {
    if (item) tokenAssets.push(item);
  }

  tokenAssets.sort((a, b) => a.symbol.localeCompare(b.symbol) || a.name.localeCompare(b.name));

  return {
    nativeAsset,
    tokenAssets,
    assets: [nativeAsset, ...tokenAssets],
  };
}

export async function fetchPortfolioAssets(
  networks: Network[],
  address: string,
  apiKey?: string | null,
): Promise<{
  nativeAssets: NativeAsset[];
  tokenAssets: TokenAsset[];
  assets: PortfolioAsset[];
  networkResults: PortfolioNetworkResult[];
}> {
  const results = await Promise.all(
    networks.map(async (network) => {
      try {
        const loaded = await loadNetworkAssets(network, address, apiKey);
        return {
          chainId: network.chainId,
          ok: true,
          ...loaded,
        } satisfies PortfolioNetworkResult;
      } catch {
        return {
          chainId: network.chainId,
          ok: false,
          nativeAsset: {
            kind: 'native' as const,
            chainId: network.chainId,
            networkName: network.name,
            symbol: network.symbol,
            balance: '0',
            formattedBalance: '0',
            rpcUrl: network.rpcUrl,
            explorerUrl: network.explorerUrl,
          },
          tokenAssets: [] as TokenAsset[],
          assets: [] as PortfolioAsset[],
        } satisfies PortfolioNetworkResult;
      }
    }),
  );

  const nativeAssets = results.map((item) => item.nativeAsset);
  const tokenAssets = results.flatMap((item) => item.tokenAssets);
  const assets = results.flatMap((item) => item.assets);

  return { nativeAssets, tokenAssets, assets, networkResults: results };
}
