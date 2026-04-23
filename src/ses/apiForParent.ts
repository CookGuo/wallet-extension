import type { SesInitialSyncData, SesRouteContext } from '@shared/types/ses';
import { useSesWalletStore } from './store/walletStore';

export function createApiForParent() {
  return {
    routeUpdated: async (payload: { location: SesRouteContext }) => {
      useSesWalletStore.getState().syncLocation(payload.location);
      return { success: true };
    },
    syncData: async (payload: SesInitialSyncData) => {
      useSesWalletStore.getState().syncFromParentData(payload);
      return { success: true };
    },
  };
}
