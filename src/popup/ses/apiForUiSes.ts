import type { SesInitialSyncData, SesRouteContext } from '@shared/types/ses';
import type { NavigateFunction } from 'react-router-dom';
import { bgAPI } from '../utils/messaging';

function getStorageSnapshot(storage: Storage | undefined) {
  if (!storage) return {};
  const snapshot: Record<string, string> = {};

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key) continue;
    const value = storage.getItem(key);
    if (value !== null) snapshot[key] = value;
  }

  return snapshot;
}

export function createUiApi(
  navigate: NavigateFunction,
  getLocation: () => SesRouteContext,
) {
  return {
    routerPush: async (route: string) => {
      navigate(route);
      return { success: true };
    },
    routerReplace: async (route: string) => {
      navigate(route, { replace: true });
      return { success: true };
    },
    routerBack: async () => {
      navigate(-1);
      return { success: true };
    },
    getInitialSyncData: async (): Promise<SesInitialSyncData> => ({
      // url
      location: getLocation(),
      // 同步bg的状态
      walletState: await bgAPI.getState(),
      // 同步local数据
      localStorage: getStorageSnapshot(window.localStorage),
      sessionStorage: getStorageSnapshot(window.sessionStorage),
    }),
  };
}

export function createBgApi() {
  return {
    generateMnemonic: async () => bgAPI.generateMnemonic(),
    createVault: async (params: { mnemonic: string; password: string }) => (
      bgAPI.createVault(params.mnemonic, params.password)
    ),
    importMnemonic: async (params: { mnemonic: string; password: string }) => (
      bgAPI.createVault(params.mnemonic, params.password)
    ),
    importPrivateKey: async (params: { privateKey: string; name?: string }) => (
      bgAPI.importPrivateKey(params.privateKey, params.name)
    ),
    exportMnemonic: async (params: { password: string }) => bgAPI.exportMnemonic(params.password),
    exportPrivateKey: async (params: { address: string; password: string }) => (
      bgAPI.exportPrivateKey(params.address, params.password)
    ),
    getState: async () => bgAPI.getState(),
  };
}
