/**
 * bgAPI - UI（弹窗）调用后台的类型化接口。
 *
 * 弹窗会以方法名作为 key，通过 chrome.runtime.sendMessage 直接调用这些方法。
 * 这个模块统一了所有 wallet_* 分发逻辑，因此新增后台能力时只需要：
 * 1. 在这里新增一个方法
 * 2. 在 handleUIMessage 中加对应分支
 * 3. 从弹窗中调用它
 */

import type { KeyringController } from './controllers/KeyringController';
import type { NetworkController } from './controllers/NetworkController';
import type { TxController } from './controllers/TxController';
import type { PermissionController } from './controllers/PermissionController';
import type { AccountController } from './controllers/AccountController';
import type { WalletState, PendingRequest, TxRecord } from '../shared/types';
import type { UiSurfaceMode } from '../shared/types';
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
  uiSurfaceCtrl: { getSurface: () => UiSurfaceMode; setSurface: (surface: UiSurfaceMode, openTarget?: boolean) => Promise<void> };
  getState: () => Promise<WalletState>;
  broadcastEvent: (event: string, data: unknown) => void;
  pendingRequests: Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void; payload: unknown }>;
  removePendingPayload: (id: string) => Promise<void>;
};

export function createBgAPI(ctx: BgAPIContext) {
  const { keyringCtrl, networkCtrl, txCtrl, permissionCtrl, accountCtrl, uiSurfaceCtrl, getState, broadcastEvent, pendingRequests, removePendingPayload } = ctx;

  return {
    // ── 钱包 / 认证 ──────────────────────────────────────────────────────────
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

    // ── 账户 ──────────────────────────────────────────────────────────────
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

    // ── 网络 ──────────────────────────────────────────────────────────────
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

    // ── 余额 / 燃料费 ────────────────────────────────────────────────────────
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

    // ── 交易 / 签名 ────────────────────────────────────────────────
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

    async upsertTransactionHistory(params: { record: TxRecord }): Promise<{ success: true }> {
      await txCtrl.upsertHistory(params.record);
      return { success: true };
    },

    async clearTransactionHistory(): Promise<{ success: true }> {
      await txCtrl.clearHistory();
      return { success: true };
    },

    // ── API 密钥 ──────────────────────────────────────────────────────────────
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

    // ── 待处理 DApp 请求管理（由弹窗审批页调用） ──────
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

    // ── UI 表现模式 ──────────────────────────────────────────────────────
    async getUiSurface(): Promise<UiSurfaceMode> {
      return uiSurfaceCtrl.getSurface();
    },

    async setUiSurface(params: { surface: UiSurfaceMode; openTarget?: boolean }): Promise<{ success: true }> {
      await uiSurfaceCtrl.setSurface(params.surface, params.openTarget ?? true);
      return { success: true };
    },
  };
}

export type BgAPI = ReturnType<typeof createBgAPI>;
