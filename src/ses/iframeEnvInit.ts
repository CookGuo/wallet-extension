import { localStorageProxy, sessionStorageProxy } from './storageProxy';

export function initializeSESEnvironment() {
  Object.defineProperty(window, 'localStorage', {
    get: () => localStorageProxy,
    configurable: true,
  });

  Object.defineProperty(window, 'sessionStorage', {
    get: () => sessionStorageProxy,
    configurable: true,
  });
}
