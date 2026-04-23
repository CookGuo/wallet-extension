import { DEFAULT_NETWORKS, RPC_FALLBACKS } from '../../shared/constants';
import type { Network } from '../../shared/types';

const NETWORKS_KEY = 'wallet_networks';
const SELECTED_CHAIN_KEY = 'wallet_selected_chain';

export class NetworkController {
  private networks: Network[] = [...DEFAULT_NETWORKS];
  private selectedChainId = 1;

  async init(): Promise<void> {
    const result = await chrome.storage.local.get([NETWORKS_KEY, SELECTED_CHAIN_KEY]);
    if (result[NETWORKS_KEY]) {
      const saved: Network[] = result[NETWORKS_KEY];
      let needsSave = false;
      const migrated = saved.map((n) => {
        const def = DEFAULT_NETWORKS.find((d) => d.chainId === n.chainId);
        if (!def) return n;
        // Replace any stale/unreliable RPC URLs with the current reliable default
        const stale =
          n.rpcUrl.includes('infura.io') ||
          n.rpcUrl === 'https://cloudflare-eth.com' ||
          n.rpcUrl.includes('rpc.ankr.com') ||
          n.rpcUrl.includes('1rpc.io') ||
          n.rpcUrl.includes('defibit.io') ||
          n.rpcUrl.includes('rpc.sepolia.org');
        if (stale) {
          console.log(`[NetworkController] migrating stale RPC ${n.rpcUrl} → ${def.rpcUrl}`);
          needsSave = true;
          return { ...n, rpcUrl: def.rpcUrl };
        }
        return n;
      });
      this.networks = migrated;
      if (needsSave) {
        await chrome.storage.local.set({ [NETWORKS_KEY]: migrated });
      }
    }
    if (result[SELECTED_CHAIN_KEY]) this.selectedChainId = result[SELECTED_CHAIN_KEY];
  }

  getNetworks(): Network[] {
    return this.networks;
  }

  getSelectedNetwork(): Network {
    const net = this.networks.find((n) => n.chainId === this.selectedChainId);
    if (!net) return this.networks[0];
    return net;
  }

  async switchNetwork(chainId: number): Promise<void> {
    const exists = this.networks.find((n) => n.chainId === chainId);
    if (!exists) throw new Error(`Unknown chainId: ${chainId}`);
    this.selectedChainId = chainId;
    await chrome.storage.local.set({ [SELECTED_CHAIN_KEY]: chainId });
  }

  async addNetwork(network: Network): Promise<void> {
    const exists = this.networks.find((n) => n.chainId === network.chainId);
    if (exists) throw new Error('Network with this chainId already exists');
    this.networks.push(network);
    await chrome.storage.local.set({ [NETWORKS_KEY]: this.networks });
  }

  getRpcUrl(): string {
    return this.getSelectedNetwork().rpcUrl;
  }

  getChainId(): number {
    return this.selectedChainId;
  }
}
