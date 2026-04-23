import type { WalletState } from './index';

export interface SesRouteContext {
  pathname: string;
  search: string;
  hash: string;
}

export interface SesInitialSyncData {
  location: SesRouteContext;
  walletState: Partial<WalletState>;
  localStorage: Record<string, string>;
  sessionStorage: Record<string, string>;
}
