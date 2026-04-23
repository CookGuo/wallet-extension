import { create } from 'zustand';
import type { WalletState, Account } from '@shared/types';
import type { SesInitialSyncData, SesRouteContext } from '@shared/types/ses';
import { getBgConnection } from '../runtime';
import { localStorageProxy, sessionStorageProxy } from '../storageProxy';

interface SesWalletStore extends WalletState {
  location: SesRouteContext;
  localStorageData: Record<string, string>;
  sessionStorageData: Record<string, string>;
  error: string | null;
  setError: (error: string | null) => void;
  syncFromParentData: (payload: SesInitialSyncData) => void;
  syncLocation: (location: SesRouteContext) => void;
  generateMnemonic: () => Promise<string>;
  createWallet: (mnemonic: string, password: string) => Promise<void>;
  importPrivateKey: (privateKey: string, name?: string) => Promise<Account>;
  exportMnemonic: (password: string) => Promise<string>;
  exportPrivateKey: (address: string, password: string) => Promise<string>;
}

function bg() {
  return getBgConnection<{
    generateMnemonic: () => Promise<string>;
    createVault: (params: { mnemonic: string; password: string }) => Promise<WalletState>;
    importMnemonic: (params: { mnemonic: string; password: string }) => Promise<WalletState>;
    importPrivateKey: (params: { privateKey: string; name?: string }) => Promise<Account>;
    exportMnemonic: (params: { password: string }) => Promise<string>;
    exportPrivateKey: (params: { address: string; password: string }) => Promise<string>;
  }>();
}

export const useSesWalletStore = create<SesWalletStore>((set) => ({
  isInitialized: false,
  isUnlocked: false,
  accounts: [],
  selectedAddress: null,
  networks: [],
  selectedChainId: 1,
  permissions: {},
  pendingRequests: [],
  location: {
    pathname: '/',
    search: '',
    hash: '',
  },
  localStorageData: {},
  sessionStorageData: {},
  error: null,

  setError: (error) => set({ error }),

  syncFromParentData: (payload) => {
    console.log("🚀 ~ payload:", payload)

    localStorageProxy.setDataDirectly(payload.localStorage);
    sessionStorageProxy.setDataDirectly(payload.sessionStorage);

    set((state) => ({
      ...state,
      ...payload.walletState,
      location: payload.location,
      localStorageData: payload.localStorage,
      sessionStorageData: payload.sessionStorage,
      error: state.error,
    }));
  },

  syncLocation: (location) => set({ location }),

  generateMnemonic: async () => bg().generateMnemonic(),

  createWallet: async (mnemonic, password) => {
    const nextState = await bg().createVault({ mnemonic, password });
    set((state) => ({ ...state, ...nextState, error: null }));
  },

  importPrivateKey: async (privateKey, name) => {
    const account = await bg().importPrivateKey({ privateKey, name });
    set((state) => ({
      ...state,
      accounts: state.accounts.some((item) => item.address === account.address)
        ? state.accounts
        : [...state.accounts, account],
      error: null,
    }));
    return account;
  },

  exportMnemonic: async (password) => bg().exportMnemonic({ password }),

  exportPrivateKey: async (address, password) => bg().exportPrivateKey({ address, password }),
}));
