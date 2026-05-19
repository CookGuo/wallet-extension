export type WalletSurface = 'popup' | 'sidepanel';

const SURFACE_KEY = 'data-wallet-surface';

export function setWalletSurface(surface: WalletSurface): void {
  document.documentElement.setAttribute(SURFACE_KEY, surface);
}

export function isSidePanelSurface(): boolean {
  return document.documentElement.getAttribute(SURFACE_KEY) === 'sidepanel';
}
