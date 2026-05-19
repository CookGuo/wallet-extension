import { DEFAULT_NETWORKS, RPC_FALLBACKS } from '../../shared/constants';
import type { Network } from '../../shared/types';
import { getPersistentValue, setPersistentValue } from '../store/PersistentStore';

const NETWORKS_KEY = 'wallet_networks';
const SELECTED_CHAIN_KEY = 'wallet_selected_chain';

export class NetworkController {
  private networks: Network[] = [...DEFAULT_NETWORKS];
  private selectedChainId = 1;

  async init(): Promise<void> {
    const saved = await getPersistentValue<Network[]>(NETWORKS_KEY);
    if (saved && saved.length > 0) {
      const migrated = saved.map((n) => {
        const def = DEFAULT_NETWORKS.find((d) => d.chainId === n.chainId);
        if (!def) return n;
        // 将过时或不可靠的 RPC 地址替换为当前稳定的默认值
        const stale =
          n.rpcUrl.includes('infura.io') ||
          n.rpcUrl === 'https://cloudflare-eth.com' ||
          n.rpcUrl.includes('rpc.ankr.com') ||
          n.rpcUrl.includes('1rpc.io') ||
          n.rpcUrl.includes('defibit.io') ||
          n.rpcUrl.includes('polygon-rpc.com') ||
          n.rpcUrl.includes('rpc.sepolia.org');
        if (stale) {
          console.log(`[NetworkController] migrating stale RPC ${n.rpcUrl} → ${def.rpcUrl}`);
          return { ...n, rpcUrl: def.rpcUrl };
        }
        return n;
      });
      this.networks = migrated;
      if (JSON.stringify(migrated) !== JSON.stringify(saved)) {
        await setPersistentValue(NETWORKS_KEY, migrated);
      }
    }
    const selected = await getPersistentValue<number>(SELECTED_CHAIN_KEY);
    if (typeof selected === 'number') this.selectedChainId = selected;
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
    await setPersistentValue(SELECTED_CHAIN_KEY, chainId);
  }

  async addNetwork(network: Network): Promise<void> {
    const exists = this.networks.find((n) => n.chainId === network.chainId);
    if (exists) throw new Error('Network with this chainId already exists');
    this.networks.push(network);
    await setPersistentValue(NETWORKS_KEY, this.networks);
  }

  getRpcUrl(): string {
    return this.getSelectedNetwork().rpcUrl;
  }

  getChainId(): number {
    return this.selectedChainId;
  }
}
