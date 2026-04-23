import pump from 'pump';
import ObjectMultiplex from 'obj-multiplex';
import { JsonRpcEngine, createIdRemapMiddleware } from '@metamask/json-rpc-engine';
import { createStreamMiddleware } from 'json-rpc-middleware-stream';
import { WindowPostMessageStream } from '../shared/utils/WindowPostMessageStream';
import { MUX_PROVIDER_CHANNEL, MUX_CONTROL_CHANNEL } from '../shared/constants';

// ── Stream setup ─────────────────────────────────────────────────────────────
const pageStream = new WindowPostMessageStream('inpage', 'content');
const mux = new ObjectMultiplex();
pump(mux, pageStream, mux, (err) => {
  if (err) console.warn('[EVM Wallet] inpage stream error:', err.message);
});

const providerStream = mux.createStream(MUX_PROVIDER_CHANNEL);
const controlStream  = mux.createStream(MUX_CONTROL_CHANNEL);

// ── JSON-RPC engine ───────────────────────────────────────────────────────────
const streamMiddleware = createStreamMiddleware();
pump(streamMiddleware.stream, providerStream, streamMiddleware.stream, (err) => {
  if (err) console.warn('[EVM Wallet] rpc stream error:', err?.message);
});

const rpcEngine = new JsonRpcEngine();
rpcEngine.push(createIdRemapMiddleware());
rpcEngine.push(streamMiddleware.middleware);

// ── Provider ──────────────────────────────────────────────────────────────────
class EVMProvider {
  public isMetaMask = true;
  public isEVMWallet = true;
  public selectedAddress: string | null = null;
  public chainId = '0x1';
  public networkVersion = '1';

  private _listeners: Record<string, Array<(...args: unknown[]) => void>> = {};

  constructor() {
    // Listen for events pushed from background via control channel
    controlStream.on('data', (msg: { event: string; data: unknown }) => {
      if (msg?.event) this._emit(msg.event, msg.data);
    });

    this._syncState();
  }

  private async _syncState() {
    try {
      const chainId = await this.request({ method: 'eth_chainId' }) as string;
      this.chainId = chainId;
      this.networkVersion = String(parseInt(chainId, 16));
      const accounts = await this.request({ method: 'eth_accounts' }) as string[];
      this.selectedAddress = accounts[0] ?? null;
    } catch {
      // not yet connected
    }
  }

  async request({ method, params }: { method: string; params?: unknown[] }): Promise<unknown> {
    return new Promise((resolve, reject) => {
      rpcEngine.handle(
        { jsonrpc: '2.0', id: Date.now(), method, params: (params ?? []) as any },
        (err, response) => {
          if (err) return reject(err);
          if ('error' in response && response.error) {
            return reject(new Error((response.error as { message: string }).message));
          }
          resolve((response as { result: unknown }).result);
        }
      );
    });
  }

  // Legacy sendAsync (web3.js compatibility)
  sendAsync(
    payload: { id: number | string; method: string; params?: unknown[] },
    callback: (err: Error | null, result?: { id: number | string; jsonrpc: string; result: unknown }) => void
  ) {
    this.request({ method: payload.method, params: payload.params })
      .then((result) => callback(null, { id: payload.id, jsonrpc: '2.0', result }))
      .catch((err) => callback(err as Error));
  }

  // Legacy send
  send(
    methodOrPayload: string | { method: string; params?: unknown[] },
    paramsOrCallback?: unknown[] | ((err: Error | null, result?: unknown) => void)
  ): Promise<unknown> | void {
    if (typeof methodOrPayload === 'string') {
      return this.request({ method: methodOrPayload, params: paramsOrCallback as unknown[] });
    }
    if (typeof paramsOrCallback === 'function') {
      this.sendAsync(methodOrPayload as { id: number; method: string; params?: unknown[] }, paramsOrCallback);
      return;
    }
    return this.request(methodOrPayload);
  }

  on(event: string, listener: (...args: unknown[]) => void): this {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(listener);
    return this;
  }

  removeListener(event: string, listener: (...args: unknown[]) => void): this {
    this._listeners[event] = (this._listeners[event] ?? []).filter((l) => l !== listener);
    return this;
  }

  _emit(event: string, data: unknown) {
    if (event === 'accountsChanged') {
      this.selectedAddress = (data as string[])[0] ?? null;
    }
    if (event === 'chainChanged') {
      this.chainId = data as string;
      this.networkVersion = String(parseInt(this.chainId, 16));
    }
    (this._listeners[event] ?? []).forEach((l) => l(data));
  }

  async disconnect(): Promise<void> {
    await this.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] });
    this.selectedAddress = null;
    this._emit('accountsChanged', []);
  }
}

const provider = new EVMProvider();

// EIP-6963: announce provider
function announceProvider() {
  const info = {
    uuid: '00000000-0000-0000-0000-000000000001',
    name: 'EVM Wallet',
    icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">💼</text></svg>',
    rdns: 'com.evmwallet',
  };
  window.dispatchEvent(
    new CustomEvent('eip6963:announceProvider', {
      detail: Object.freeze({ info, provider }),
    })
  );
}

window.addEventListener('eip6963:requestProvider', () => announceProvider());
announceProvider();

try {
  const existing = (window as unknown as Record<string, unknown>).ethereum;
  if (!existing) {
    Object.defineProperty(window, 'ethereum', {
      value: provider,
      writable: true,
      configurable: true,
      enumerable: true,
    });
  }
} catch {
  // another extension locked the property
}
