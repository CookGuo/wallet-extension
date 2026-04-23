/**
 * dappHandler — routes DApp JSON-RPC requests from content scripts.
 *
 * All methods here originate from external DApps via the inpage provider.
 * They must never be callable from the popup UI directly.
 */

import type { NetworkController } from './controllers/NetworkController';
import type { TxController } from './controllers/TxController';
import type { PermissionController } from './controllers/PermissionController';
import type { KeyringController } from './controllers/KeyringController';
import type { BackgroundMessage } from '../shared/types';
import { generateId } from '../shared/utils';

export type DAppHandlerContext = {
  networkCtrl: NetworkController;
  txCtrl: TxController;
  permissionCtrl: PermissionController;
  keyringCtrl: KeyringController;
  pendingRequests: Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void; payload: unknown }>;
  persistPendingPayloads: () => Promise<void>;
  removePendingPayload: (id: string) => Promise<void>;
};

export function createDAppHandler(ctx: DAppHandlerContext) {
  const { networkCtrl, txCtrl, permissionCtrl, keyringCtrl, pendingRequests, persistPendingPayloads, removePendingPayload } = ctx;

  async function requestAccounts(origin: string): Promise<string[]> {
    if (permissionCtrl.hasPermission(origin)) {
      return permissionCtrl.getPermittedAccounts(origin);
    }

    const requestId = generateId();
    return new Promise((resolve, reject) => {
      pendingRequests.set(requestId, {
        resolve: resolve as (v: unknown) => void,
        reject,
        payload: { method: 'eth_requestAccounts', origin },
      });
      persistPendingPayloads();

      const isLocked = !keyringCtrl.getIsUnlocked();
      const connectUrl = `popup.html#/dapp-connect?requestId=${requestId}&origin=${encodeURIComponent(origin)}`;
      const unlockUrl  = `popup.html#/unlock?requestId=${requestId}&origin=${encodeURIComponent(origin)}`;
      const url = chrome.runtime.getURL(isLocked ? unlockUrl : connectUrl);

      chrome.action.openPopup?.().catch(() => {
        chrome.windows.create({ url, type: 'popup', width: 375, height: 600 });
      });
    });
  }

  async function sendTransaction(origin: string, txParams: Parameters<typeof txCtrl.sendTransaction>[0]): Promise<string> {
    const accounts = permissionCtrl.getPermittedAccounts(origin);
    if (!accounts.length) throw new Error('Not connected');

    const requestId = generateId();
    return new Promise((resolve, reject) => {
      pendingRequests.set(requestId, {
        resolve: resolve as (v: unknown) => void,
        reject,
        payload: { method: 'eth_sendTransaction', txParams, origin },
      });
      persistPendingPayloads();
      chrome.windows.create({
        url: chrome.runtime.getURL(`popup.html#/tx-confirm?requestId=${requestId}`),
        type: 'popup',
        width: 375,
        height: 600,
      });
    });
  }

  async function sign(origin: string, address: string, data: string, method: string): Promise<string> {
    const accounts = permissionCtrl.getPermittedAccounts(origin);
    if (!accounts.length) throw new Error('Not connected');

    const requestId = generateId();
    return new Promise((resolve, reject) => {
      pendingRequests.set(requestId, {
        resolve: resolve as (v: unknown) => void,
        reject,
        payload: { method, address, data, origin },
      });
      persistPendingPayloads();
      chrome.windows.create({
        url: chrome.runtime.getURL(`popup.html#/sign-request?requestId=${requestId}`),
        type: 'popup',
        width: 375,
        height: 600,
      });
    });
  }

  return async function handleDAppMessage(
    msg: BackgroundMessage,
    sender: chrome.runtime.MessageSender
  ): Promise<unknown> {
    const origin = msg.origin ?? sender.origin ?? '';
    const { method, params } = msg;

    switch (method) {
      case 'eth_requestAccounts':
        return requestAccounts(origin);

      case 'eth_accounts':
        return permissionCtrl.getPermittedAccounts(origin);

      case 'eth_chainId':
        return `0x${networkCtrl.getChainId().toString(16)}`;

      case 'net_version':
        return String(networkCtrl.getChainId());

      case 'eth_sendTransaction':
        return sendTransaction(origin, (params as unknown[])[0] as Parameters<typeof txCtrl.sendTransaction>[0]);

      case 'personal_sign': {
        const [rawMessage, address] = params as [string, string];
        return sign(origin, address, rawMessage, 'personal_sign');
      }

      case 'eth_signTypedData_v4': {
        const [address, rawData] = params as [string, string];
        return sign(origin, address, rawData, 'eth_signTypedData_v4');
      }

      case 'wallet_switchEthereumChain': {
        const { chainId } = (params as unknown[])[0] as { chainId: string };
        await networkCtrl.switchNetwork(parseInt(chainId, 16));
        return null;
      }

      case 'wallet_addEthereumChain': {
        const chainParams = (params as unknown[])[0] as {
          chainId: string;
          chainName: string;
          nativeCurrency: { symbol: string };
          rpcUrls: string[];
          blockExplorerUrls?: string[];
        };
        await networkCtrl.addNetwork({
          chainId: parseInt(chainParams.chainId, 16),
          name: chainParams.chainName,
          rpcUrl: chainParams.rpcUrls[0],
          symbol: chainParams.nativeCurrency.symbol,
          explorerUrl: chainParams.blockExplorerUrls?.[0],
        });
        return null;
      }

      case 'dapp_revokePermission': {
        const { origin: revokeOrigin } = params as { origin: string };
        await permissionCtrl.revokePermission(revokeOrigin);
        return { success: true };
      }

      case 'wallet_revokePermissions':
        if (origin) await permissionCtrl.revokePermission(origin);
        return {};

      case 'wallet_requestPermissions':
        return requestAccounts(origin).then((accounts) => [
          { parentCapability: 'eth_accounts', caveats: [{ type: 'restrictReturnedAccounts', value: accounts }] },
        ]);

      default:
        throw new Error(`Unknown DApp method: ${method}`);
    }
  };
}
