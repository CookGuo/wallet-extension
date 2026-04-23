import { create } from 'zustand';
import type { WalletState, Account, Network } from '../../shared/types';
import { bgAPI, onStateUpdate } from '../utils/messaging';

interface WalletStore extends WalletState {
  loading: boolean;
  error: string | null;

  loadState: () => Promise<void>;
  createWallet: (mnemonic: string, password: string) => Promise<void>;
  generateMnemonic: () => Promise<string>;
  unlock: (password: string) => Promise<void>;
  lock: () => Promise<void>;
  addAccount: () => Promise<Account>;
  importPrivateKey: (pk: string, name?: string) => Promise<Account>;
  switchAccount: (address: string) => Promise<void>;
  switchNetwork: (chainId: number) => Promise<void>;
  addNetwork: (network: Network) => Promise<void>;
  exportMnemonic: (password: string) => Promise<string>;
  exportPrivateKey: (address: string, password: string) => Promise<string>;
  setError: (e: string | null) => void;
}

export const useWalletStore = create<WalletStore>((set) => ({
  isInitialized: false,
  isUnlocked: false,
  accounts: [],
  selectedAddress: null,
  networks: [],
  selectedChainId: 1,
  permissions: {},
  pendingRequests: [],
  loading: false,
  error: null,

  setError: (e) => set({ error: e }),

  loadState: async () => {
    set({ loading: true });
    try {
      const state = await bgAPI.getState();
      set({ ...state, loading: false, error: null });
    } catch (e) {
      set({ loading: false, error: (e as Error).message });
    }
  },

  generateMnemonic: () => bgAPI.generateMnemonic(),

  createWallet: async (mnemonic, password) => {
    set({ loading: true, error: null });
    try {
      const state = await bgAPI.createVault(mnemonic, password);
      set({ ...state, loading: false });
    } catch (e) {
      set({ loading: false, error: (e as Error).message });
      throw e;
    }
  },

  unlock: async (password) => {
    set({ loading: true, error: null });
    try {
      const state = await bgAPI.unlockVault(password);
      set({ ...state, loading: false });
    } catch (e) {
      set({ loading: false, error: (e as Error).message });
      throw e;
    }
  },

  lock: async () => {
    await bgAPI.lockVault();
    set({ isUnlocked: false, accounts: [], selectedAddress: null });
  },

  addAccount: async () => {
    const account = await bgAPI.addAccount();
    set((s) => ({ accounts: [...s.accounts, account] }));
    return account;
  },

  importPrivateKey: async (pk, name) => {
    const account = await bgAPI.importPrivateKey(pk, name);
    set((s) => ({ accounts: [...s.accounts, account] }));
    return account;
  },

  switchAccount: async (address) => {
    await bgAPI.switchAccount(address);
    set({ selectedAddress: address });
  },

  switchNetwork: async (chainId) => {
    await bgAPI.switchNetwork(chainId);
    set({ selectedChainId: chainId });
  },

  addNetwork: async (network) => {
    const networks = await bgAPI.addNetwork(network);
    set({ networks });
  },

  exportMnemonic: (password) => bgAPI.exportMnemonic(password),

  exportPrivateKey: (address, password) => bgAPI.exportPrivateKey(address, password),
}));

// Keep store in sync with background state push (accountsChanged, chainChanged, pending requests, etc.)
onStateUpdate((state) => {
  useWalletStore.setState({ ...state });
});
