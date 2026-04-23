/**
 * bgAPI — typed interface for UI (popup) → background calls.
 *
 * The popup calls these methods directly via chrome.runtime.sendMessage with
 * the method name as the key. This module centralises all wallet_* dispatch
 * so that adding a new bg capability means: (1) add a method here, (2) add
 * the matching case in handleUIMessage, (3) call it from the popup.
 */

import type { KeyringController } from './controllers/KeyringController';
import type { NetworkController } from './controllers/NetworkController';
import type { TxController } from './controllers/TxController';
import type { PermissionController } from './controllers/PermissionController';
import type { AccountController } from './controllers/AccountController';
import type { WalletState, PendingRequest } from '../shared/types';
import { HDKeyring } from './keyring/HDKeyring';
import {
  getAlchemyKey, setAlchemyKey, clearAlchemyKey,
  getEtherscanKey, setEtherscanKey, clearEtherscanKey,
} from './store/ApiKeyStore';

export type BgAPIContext = {
  keyringCtrl: KeyringController;
  networkCtrl: NetworkController;
  txCtrl: TxController;
  permissionCtrl: PermissionController;
  accountCtrl: AccountController;
  getState: () => Promise<WalletState>;
  broadcastEvent: (event: string, data: unknown) => void;
  pendingRequests: Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void; payload: unknown }>;
  removePendingPayload: (id: string) => Promise<void>;
};

export function createBgAPI(ctx: BgAPIContext) {
  const { keyringCtrl, networkCtrl, txCtrl, permissionCtrl, accountCtrl, getState, broadcastEvent, pendingRequests, removePendingPayload } = ctx;

  return {
    // ── Vault / auth ──────────────────────────────────────────────────────────
    async getState(): Promise<WalletState> {
      return getState();
    },

    async generateMnemonic(): Promise<string> {
      return HDKeyring.generateMnemonic();
    },

    async createVault(params: { mnemonic: string; password: string }): Promise<WalletState> {
      await keyringCtrl.createVault(params.mnemonic, params.password);
      const accounts = keyringCtrl.getAccounts();
      await accountCtrl.setDefaultAccount(accounts);
      return getState();
    },

    async unlockVault(params: { password: string }): Promise<WalletState> {
      await keyringCtrl.unlockVault(params.password);
      const accounts = keyringCtrl.getAccounts();
      await accountCtrl.setDefaultAccount(accounts);
      broadcastEvent('accountsChanged', accounts.map((a) => a.address));
      return getState();
    },

    async lockVault(): Promise<{ success: true }> {
      keyringCtrl.lockVault();
      broadcastEvent('accountsChanged', []);
      return { success: true };
    },

    async isUnlocked(): Promise<boolean> {
      return keyringCtrl.getIsUnlocked();
    },

    // ── Accounts ──────────────────────────────────────────────────────────────
    async getAccounts() {
      return keyringCtrl.getAccounts();
    },

    async addAccount() {
      return keyringCtrl.addAccount();
    },

    async importPrivateKey(params: { privateKey: string; name?: string }) {
      const account = await keyringCtrl.importPrivateKey(params.privateKey, params.name);
      await accountCtrl.setDefaultAccount(keyringCtrl.getAccounts());
      return account;
    },

    async exportMnemonic(params: { password: string }): Promise<string> {
      return keyringCtrl.getMnemonic(params.password);
    },

    async exportPrivateKey(params: { address: string; password: string }): Promise<string> {
      return keyringCtrl.verifyAndGetPrivateKey(params.address, params.password);
    },

    async switchAccount(params: { address: string }): Promise<string | null> {
      await accountCtrl.switchAccount(params.address, keyringCtrl.getAccounts());
      broadcastEvent('accountsChanged', [params.address]);
      return accountCtrl.getSelectedAddress();
    },

    // ── Networks ──────────────────────────────────────────────────────────────
    async getNetworks() {
      return networkCtrl.getNetworks();
    },

    async switchNetwork(params: { chainId: number }) {
      await networkCtrl.switchNetwork(params.chainId);
      const network = networkCtrl.getSelectedNetwork();
      broadcastEvent('chainChanged', '0x' + params.chainId.toString(16));
      return network;
    },

    async addNetwork(params: Parameters<NetworkController['addNetwork']>[0]) {
      await networkCtrl.addNetwork(params);
      return networkCtrl.getNetworks();
    },

    // ── Balances / gas ────────────────────────────────────────────────────────
    async getBalance(params: { address: string }): Promise<string> {
      return txCtrl.getBalance(params.address);
    },

    async getTokenBalance(params: { tokenAddress: string; walletAddress: string }): Promise<string> {
      return txCtrl.getTokenBalance(params.tokenAddress, params.walletAddress);
    },

    async estimateGas(params: Parameters<typeof txCtrl.estimateGas>[0]) {
      return txCtrl.estimateGas(params);
    },

    async getGasPrice() {
      return txCtrl.getGasPrice();
    },

    // ── Transactions / signing ────────────────────────────────────────────────
    async sendTransaction(params: Parameters<typeof txCtrl.sendTransaction>[0]): Promise<string> {
      return txCtrl.sendTransaction(params);
    },

    async signMessage(params: { address: string; message: string }): Promise<string> {
      return keyringCtrl.signMessage(params.address, params.message);
    },

    async signTypedData(params: {
      address: string;
      domain: Parameters<KeyringController['signTypedData']>[1];
      types: Parameters<KeyringController['signTypedData']>[2];
      value: Parameters<KeyringController['signTypedData']>[3];
    }): Promise<string> {
      return keyringCtrl.signTypedData(params.address, params.domain, params.types, params.value);
    },

    async getTransactionHistory() {
      return txCtrl.getHistory();
    },

    // ── API keys ──────────────────────────────────────────────────────────────
    async getAlchemyKey() {
      return getAlchemyKey();
    },

    async setAlchemyKey(params: { apiKey: string }): Promise<{ success: true }> {
      await setAlchemyKey(params.apiKey);
      return { success: true };
    },

    async clearAlchemyKey(): Promise<{ success: true }> {
      await clearAlchemyKey();
      return { success: true };
    },

    async getEtherscanKey() {
      return { key: await getEtherscanKey() };
    },

    async setEtherscanKey(params: { apiKey: string }): Promise<{ success: true }> {
      await setEtherscanKey(params.apiKey);
      return { success: true };
    },

    async clearEtherscanKey(): Promise<{ success: true }> {
      await clearEtherscanKey();
      return { success: true };
    },

    // ── Pending DApp request management (called by popup approval pages) ──────
    async approveDAppConnect(params: { requestId: string; accounts: string[] }): Promise<{ success: true }> {
      const pending = pendingRequests.get(params.requestId);
      if (pending) {
        const payload = pending.payload as { origin: string };
        await permissionCtrl.grantPermission(payload.origin, params.accounts);
        pending.resolve(params.accounts);
        await removePendingPayload(params.requestId);
      }
      return { success: true };
    },

    async approvePendingRequest(params: { requestId: string; result: unknown }): Promise<{ success: true }> {
      const pending = pendingRequests.get(params.requestId);
      if (pending) {
        pending.resolve(params.result);
        await removePendingPayload(params.requestId);
      }
      return { success: true };
    },

    async rejectPendingRequest(params: { requestId: string }): Promise<{ success: true }> {
      const pending = pendingRequests.get(params.requestId);
      if (pending) {
        pending.reject(new Error('User rejected the request'));
        await removePendingPayload(params.requestId);
      }
      return { success: true };
    },

    async getPendingRequests(): Promise<PendingRequest[]> {
      const sess = await chrome.storage.session.get('wallet_pendingPayloads');
      return (sess['wallet_pendingPayloads'] ?? []) as PendingRequest[];
    },

    async revokePermission(params: { origin: string }): Promise<{ success: true }> {
      await permissionCtrl.revokePermission(params.origin);
      return { success: true };
    },
  };
}

export type BgAPI = ReturnType<typeof createBgAPI>;
