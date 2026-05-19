import pump from 'pump';
import ObjectMultiplex from 'obj-multiplex';
import { PortStream } from '../../shared/utils/PortStream';
import { generateId } from '../../shared/utils';
import {
  PORT_NAME_UI,
  MUX_CONTROLLER_CHANNEL,
  MUX_NOTIFICATION_CHANNEL,
} from '../../shared/constants';
import type { WalletState, PendingRequest, TxRecord } from '../../shared/types';
import type { NetworkController } from '../../background/controllers/NetworkController';
import type { TxController } from '../../background/controllers/TxController';
import type { KeyringController } from '../../background/controllers/KeyringController';
import type { UiSurfaceMode } from '../../shared/types';

// ── 连接状态 ──────────────────────────────────────────────────────────

type PendingCall = { resolve: (v: unknown) => void; reject: (e: Error) => void };

let ctrlStream: ReturnType<InstanceType<typeof ObjectMultiplex>['createStream']> | null = null;
const pendingCalls = new Map<string, PendingCall>();
const stateListeners: Array<(state: WalletState) => void> = [];

function connect() {
  const port = chrome.runtime.connect({ name: PORT_NAME_UI });
  const portStream = new PortStream(port);
  const mux = new ObjectMultiplex();
  pump(mux, portStream, mux);

  const controller   = mux.createStream(MUX_CONTROLLER_CHANNEL);
  const notification = mux.createStream(MUX_NOTIFICATION_CHANNEL);

  ctrlStream = controller;

  // 将 RPC 响应回传给等待中的 Promise
  controller.on('data', (msg: { id: string; result?: unknown; error?: string }) => {
    const pending = pendingCalls.get(msg.id);
    if (!pending) return;
    pendingCalls.delete(msg.id);
    if (msg.error) pending.reject(new Error(msg.error));
    else pending.resolve(msg.result);
  });

  // 将状态推送通知分发给订阅者
  notification.on('data', (msg: { method: string; params: [WalletState] }) => {
    if (msg.method === 'sendUpdate') {
      stateListeners.forEach((fn) => fn(msg.params[0]));
    }
  });

  port.onDisconnect.addListener(() => {
    ctrlStream = null;
    const err = new Error('Background disconnected');
    pendingCalls.forEach((p) => p.reject(err));
    pendingCalls.clear();
    // 重新连接，后台 service worker 可能刚刚唤醒
    setTimeout(connect, 100);
  });
}

connect();

// ── RPC 调用 ──────────────────────────────────────────────────────────────────

function rpcCall<T>(method: string, params?: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    if (!ctrlStream) {
      reject(new Error('Not connected to background'));
      return;
    }
    const id = generateId();
    pendingCalls.set(id, { resolve: resolve as (v: unknown) => void, reject });
    ctrlStream.write({ id, method, params });
  });
}

// ── 状态推送订阅 ───────────────────────────────────────────────────

export function onStateUpdate(fn: (state: WalletState) => void): () => void {
  stateListeners.push(fn);
  return () => {
    const idx = stateListeners.indexOf(fn);
    if (idx !== -1) stateListeners.splice(idx, 1);
  };
}

// ── 类型化 bgAPI ───────────────────────────────────────────────────────────────

export const bgAPI = {
  // ── 钱包 / 认证 ────────────────────────────────────────────────────────────
  getState: () =>
    rpcCall<WalletState>('wallet_getState'),

  generateMnemonic: () =>
    rpcCall<string>('wallet_generateMnemonic'),

  createVault: (mnemonic: string, password: string) =>
    rpcCall<WalletState>('wallet_createVault', { mnemonic, password }),

  unlockVault: (password: string) =>
    rpcCall<WalletState>('wallet_unlockVault', { password }),

  lockVault: () =>
    rpcCall<{ success: true }>('wallet_lockVault'),

  isUnlocked: () =>
    rpcCall<boolean>('wallet_isUnlocked'),

  // ── 账户 ────────────────────────────────────────────────────────────────
  getAccounts: () =>
    rpcCall<ReturnType<KeyringController['getAccounts']>>('wallet_getAccounts'),

  addAccount: () =>
    rpcCall<Awaited<ReturnType<KeyringController['addAccount']>>>('wallet_addAccount'),

  importPrivateKey: (privateKey: string, name?: string) =>
    rpcCall<Awaited<ReturnType<KeyringController['importPrivateKey']>>>('wallet_importPrivateKey', { privateKey, name }),

  exportMnemonic: (password: string) =>
    rpcCall<string>('wallet_exportMnemonic', { password }),

  exportPrivateKey: (address: string, password: string) =>
    rpcCall<string>('wallet_exportPrivateKey', { address, password }),

  switchAccount: (address: string) =>
    rpcCall<string | null>('wallet_switchAccount', { address }),

  // ── 网络 ────────────────────────────────────────────────────────────────
  getNetworks: () =>
    rpcCall<ReturnType<NetworkController['getNetworks']>>('wallet_getNetworks'),

  switchNetwork: (chainId: number) =>
    rpcCall<ReturnType<NetworkController['getSelectedNetwork']>>('wallet_switchNetwork', { chainId }),

  addNetwork: (params: Parameters<NetworkController['addNetwork']>[0]) =>
    rpcCall<ReturnType<NetworkController['getNetworks']>>('wallet_addNetwork', params),

  // ── 余额 / Gas ──────────────────────────────────────────────────────────
  getBalance: (address: string) =>
    rpcCall<string>('wallet_getBalance', { address }),

  getTokenBalance: (tokenAddress: string, walletAddress: string) =>
    rpcCall<string>('wallet_getTokenBalance', { tokenAddress, walletAddress }),

  estimateGas: (params: Parameters<TxController['estimateGas']>[0]) =>
    rpcCall<string>('wallet_estimateGas', params),

  getGasPrice: () =>
    rpcCall<string>('wallet_getGasPrice'),

  // ── 交易 / 签名 ────────────────────────────────────────────────────────────────
  sendTransaction: (params: Parameters<TxController['sendTransaction']>[0]) =>
    rpcCall<string>('wallet_sendTransaction', params),

  signMessage: (address: string, message: string) =>
    rpcCall<string>('wallet_signMessage', { address, message }),

  signTypedData: (
    address: string,
    domain: Parameters<KeyringController['signTypedData']>[1],
    types: Parameters<KeyringController['signTypedData']>[2],
    value: Parameters<KeyringController['signTypedData']>[3],
  ) => rpcCall<string>('wallet_signTypedData', { address, domain, types, value }),

  getTransactionHistory: () =>
    rpcCall<Awaited<ReturnType<TxController['getHistory']>>>('wallet_getTransactionHistory'),

  upsertTransactionHistory: (record: TxRecord) =>
    rpcCall<{ success: true }>('wallet_upsertTransactionHistory', { record }),

  clearTransactionHistory: () =>
    rpcCall<{ success: true }>('wallet_clearTransactionHistory'),

  // ── API Key ────────────────────────────────────────────────────────────────
  getAlchemyKey: () =>
    rpcCall<string | null>('wallet_getAlchemyKey'),

  setAlchemyKey: (apiKey: string) =>
    rpcCall<{ success: true }>('wallet_setAlchemyKey', { apiKey }),

  clearAlchemyKey: () =>
    rpcCall<{ success: true }>('wallet_clearAlchemyKey'),

  getEtherscanKey: () =>
    rpcCall<{ key: string | null }>('wallet_getEtherscanKey'),

  setEtherscanKey: (apiKey: string) =>
    rpcCall<{ success: true }>('wallet_setEtherscanKey', { apiKey }),

  clearEtherscanKey: () =>
    rpcCall<{ success: true }>('wallet_clearEtherscanKey'),

  // ── 待处理 DApp 请求管理 ────────────────────────────────────────
  approveDAppConnect: (requestId: string, accounts: string[]) =>
    rpcCall<{ success: true }>('wallet_approveDAppConnect', { requestId, accounts }),

  approvePendingRequest: (requestId: string, result: unknown) =>
    rpcCall<{ success: true }>('wallet_approvePendingRequest', { requestId, result }),

  rejectPendingRequest: (requestId: string) =>
    rpcCall<{ success: true }>('wallet_rejectPendingRequest', { requestId }),

  getPendingRequests: () =>
    rpcCall<PendingRequest[]>('wallet_getPendingRequests'),

  revokePermission: (origin: string) =>
    rpcCall<{ success: true }>('wallet_revokePermission', { origin }),

  // ── UI 表现模式 ────────────────────────────────────────────────────────
  getUiSurface: () =>
    rpcCall<UiSurfaceMode>('wallet_getUiSurface'),

  setUiSurface: (surface: UiSurfaceMode, openTarget = true) =>
    rpcCall<{ success: true }>('wallet_setUiSurface', { surface, openTarget }),
};
