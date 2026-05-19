import { KeyringController } from './controllers/KeyringController';
import { NetworkController } from './controllers/NetworkController';
import { TxController } from './controllers/TxController';
import { PermissionController } from './controllers/PermissionController';
import { AccountController } from './controllers/AccountController';
import { createBgAPI } from './bgAPI';
import { createDAppHandler } from './dappHandler';
import { UiSurfaceController } from './controllers/UiSurfaceController';
import type { WalletState, PendingRequest } from '../shared/types';
import pump from 'pump';
import ObjectMultiplex from 'obj-multiplex';
import { JsonRpcEngine } from '@metamask/json-rpc-engine';
import { createEngineStream } from 'json-rpc-middleware-stream';
import { PortStream } from '../shared/utils/PortStream';
import { MUX_PROVIDER_CHANNEL, MUX_CONTROL_CHANNEL, PORT_NAME_CONTENT, PORT_NAME_UI, MUX_CONTROLLER_CHANNEL, MUX_NOTIFICATION_CHANNEL } from '../shared/constants';

// ── 开发热重载 ──────────────────────────────────────────────────────────
declare const __DEV__: boolean;
if (typeof __DEV__ !== 'undefined' && __DEV__) {
  let lastTimestamp = 0;
  const poll = async () => {
    try {
      const url = chrome.runtime.getURL('hot-reload.json') + '?t=' + Date.now();
      const res = await fetch(url);
      const { t } = await res.json();
      if (lastTimestamp && t !== lastTimestamp) {
        console.log('[HotReload] change detected, reloading extension…');
        chrome.runtime.reload();
      }
      lastTimestamp = t;
    } catch { /* 文件尚未准备好 */ }
  };
  setInterval(poll, 1500);
}
// ───────────────────────────────────────────────────────────────────────────

const keyringCtrl = new KeyringController();
const networkCtrl = new NetworkController();
const txCtrl = new TxController(networkCtrl, keyringCtrl);
const permissionCtrl = new PermissionController();
const accountCtrl = new AccountController();
const uiSurfaceCtrl = new UiSurfaceController();

// 所有已连接内容脚本的控制流，用于推送事件（accountsChanged、chainChanged）
const contentControlStreams = new Set<ReturnType<InstanceType<typeof ObjectMultiplex>['createStream']>>();
// 所有已连接弹窗实例的通知流，用于推送状态更新
const uiNotificationStreams = new Set<ReturnType<InstanceType<typeof ObjectMultiplex>['createStream']>>();

function broadcastEvent(event: string, data: unknown) {
  const msg = { event, data };
  contentControlStreams.forEach((stream) => {
    try { stream.write(msg); } catch { /* 标签页可能已关闭 */ }
  });
  broadcastStateUpdate().catch(() => {});
}

async function broadcastStateUpdate() {
  const state = await getState();
  const msg = { method: 'sendUpdate', params: [state] };
  uiNotificationStreams.forEach((stream) => {
    try { stream.write(msg); } catch { /* 弹窗已关闭 */ }
  });
}

// 等待用户在 popup 中批准的 DApp 请求
// resolve/reject 保存在内存中；payload 也会持久化到会话存储中
// 这样弹窗关闭后重新打开仍然能读到它们
const pendingRequests = new Map<
  string,
  { resolve: (v: unknown) => void; reject: (e: Error) => void; payload: unknown }
>();

const PENDING_SESSION_KEY = 'wallet_pendingPayloads';

async function persistPendingPayloads() {
  const payloads = Array.from(pendingRequests.entries()).map(([id, { payload }]) => ({ id, payload }));
  await chrome.storage.session.set({ [PENDING_SESSION_KEY]: payloads });
}

async function removePendingPayload(requestId: string) {
  pendingRequests.delete(requestId);
  await persistPendingPayloads();
  await broadcastStateUpdate();
}

async function init() {
  await Promise.all([
    uiSurfaceCtrl.init(),
    networkCtrl.init(),
    permissionCtrl.init(),
    accountCtrl.init(),
  ]);
}

init().catch(console.error);

// 空闲 15 分钟后自动锁定
let lockTimer: ReturnType<typeof setTimeout> | null = null;
function resetLockTimer() {
  if (lockTimer) clearTimeout(lockTimer);
  lockTimer = setTimeout(() => keyringCtrl.lockVault(), 15 * 60 * 1000);
}

async function getState(): Promise<WalletState> {
  const initialized = await keyringCtrl.isInitialized();
  const unlocked = keyringCtrl.getIsUnlocked();
  const accounts = unlocked ? keyringCtrl.getAccounts() : [];
  const selectedAddress = accountCtrl.getSelectedAddress();
  // 读取持久化的 payload，这样即使当前 SW 实例没有内存回调，弹窗也能拿到
  const session = await chrome.storage.session.get(PENDING_SESSION_KEY);
  const pendingPayloads: PendingRequest[] = (session[PENDING_SESSION_KEY] ?? []) as PendingRequest[];
  return {
    isInitialized: initialized,
    isUnlocked: unlocked,
    accounts,
    selectedAddress,
    networks: networkCtrl.getNetworks(),
    selectedChainId: networkCtrl.getChainId(),
    permissions: Object.fromEntries(
      permissionCtrl.getAllPermissions().map((p) => [p.origin, p.accounts])
    ),
    pendingRequests: pendingPayloads,
  };
}

// ── 连接两个处理器 ────────────────────────────────────────────────

const bgAPI = createBgAPI({
  keyringCtrl, networkCtrl, txCtrl, permissionCtrl, accountCtrl,
  uiSurfaceCtrl,
  getState,
  broadcastEvent,
  pendingRequests,
  removePendingPayload,
});

const handleDAppMessage = createDAppHandler({
  networkCtrl, txCtrl, permissionCtrl, keyringCtrl,
  pendingRequests,
  persistPendingPayloads,
  removePendingPayload,
  broadcastStateUpdate,
  hasUiConnections: () => uiNotificationStreams.size > 0,
});

// UI 方法名 → bgAPI 方法映射
const UI_METHOD_MAP: Record<string, keyof typeof bgAPI> = {
  wallet_getState:            'getState',
  wallet_generateMnemonic:    'generateMnemonic',
  wallet_createVault:         'createVault',
  wallet_unlockVault:         'unlockVault',
  wallet_lockVault:           'lockVault',
  wallet_isUnlocked:          'isUnlocked',
  wallet_getAccounts:         'getAccounts',
  wallet_addAccount:          'addAccount',
  wallet_importPrivateKey:    'importPrivateKey',
  wallet_exportMnemonic:      'exportMnemonic',
  wallet_exportPrivateKey:    'exportPrivateKey',
  wallet_switchAccount:       'switchAccount',
  wallet_getNetworks:         'getNetworks',
  wallet_switchNetwork:       'switchNetwork',
  wallet_addNetwork:          'addNetwork',
  wallet_getBalance:          'getBalance',
  wallet_getTokenBalance:     'getTokenBalance',
  wallet_estimateGas:         'estimateGas',
  wallet_getGasPrice:         'getGasPrice',
  wallet_sendTransaction:     'sendTransaction',
  wallet_signMessage:         'signMessage',
  wallet_signTypedData:       'signTypedData',
  wallet_getTransactionHistory: 'getTransactionHistory',
  wallet_upsertTransactionHistory: 'upsertTransactionHistory',
  wallet_clearTransactionHistory: 'clearTransactionHistory',
  wallet_getAlchemyKey:       'getAlchemyKey',
  wallet_setAlchemyKey:       'setAlchemyKey',
  wallet_clearAlchemyKey:     'clearAlchemyKey',
  wallet_getEtherscanKey:     'getEtherscanKey',
  wallet_setEtherscanKey:     'setEtherscanKey',
  wallet_clearEtherscanKey:   'clearEtherscanKey',
  wallet_approveDAppConnect:  'approveDAppConnect',
  wallet_approvePendingRequest: 'approvePendingRequest',
  wallet_rejectPendingRequest:  'rejectPendingRequest',
  wallet_getPendingRequests:    'getPendingRequests',
  wallet_revokePermission:      'revokePermission',
  wallet_getUiSurface:          'getUiSurface',
  wallet_setUiSurface:          'setUiSurface',
};

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === PORT_NAME_UI) {
    const portStream = new PortStream(port);
    const mux = new ObjectMultiplex();
    pump(mux, portStream, mux, (err) => {
      if (err) console.warn('[EVM Wallet] UI port stream error:', err.message);
    });

    const ctrlStream   = mux.createStream(MUX_CONTROLLER_CHANNEL);
    const notifStream  = mux.createStream(MUX_NOTIFICATION_CHANNEL);

    uiNotificationStreams.add(notifStream);
    port.onDisconnect.addListener(() => {
      uiNotificationStreams.delete(notifStream);
    });

    ctrlStream.on('data', async (req: { id: string; method: string; params?: unknown }) => {
      resetLockTimer();
      const uiMethod = UI_METHOD_MAP[req.method];
      if (!uiMethod) {
        ctrlStream.write({ id: req.id, error: `Unknown method: ${req.method}` });
        return;
      }
      try {
        const result = await (bgAPI[uiMethod] as (p: unknown) => Promise<unknown>)(req.params);
        ctrlStream.write({ id: req.id, result });
        // 在任意变更后推送更新状态，保证弹窗保持同步
        // 不是所有 UI 调用都需要通知更新
        // broadcastStateUpdate().catch(() => {});
      } catch (e) {
        ctrlStream.write({ id: req.id, error: (e as Error).message });
      }
    });

    // 立即推送初始状态，这样弹窗不需要额外再调一次 getState
    broadcastStateUpdate().catch(() => {});
    return;
  }

  if (port.name === PORT_NAME_CONTENT) {
    const portStream = new PortStream(port);
    const mux = new ObjectMultiplex();
    pump(mux, portStream, mux, (err) => {
      if (err) console.warn('[EVM Wallet] content port stream error:', err.message);
    });

    const providerStream = mux.createStream(MUX_PROVIDER_CHANNEL);
    const controlStream  = mux.createStream(MUX_CONTROL_CHANNEL);

    contentControlStreams.add(controlStream);
    port.onDisconnect.addListener(() => {
      contentControlStreams.delete(controlStream);
    });

    const engine = new JsonRpcEngine();
    engine.push((req: any, res: any, _next: any, end: any) => {
      const origin = port.sender?.origin ?? port.sender?.url ?? '';
      handleDAppMessage({ ...req, origin }, port.sender!)
        .then((result) => { res.result = result; end(); })
        .catch((e: Error) => { res.error = { code: -32603, message: e.message }; end(); });
    });

    const engineStream = createEngineStream({ engine });
    pump(engineStream, providerStream, engineStream, (err) => {
      if (err) console.warn('[EVM Wallet] provider stream error:', err?.message);
    });
    return;
  }
});
