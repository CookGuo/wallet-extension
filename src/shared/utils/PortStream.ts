import { Duplex } from 'readable-stream';

/**
 * Wraps a chrome.runtime.Port as a Node.js Duplex stream.
 * Allows ObjectMultiplex to pipe over a chrome port.
 */
export class PortStream extends Duplex {
  private _port: chrome.runtime.Port;

  constructor(port: chrome.runtime.Port) {
    super({ objectMode: true });
    this._port = port;

    port.onMessage.addListener((msg: unknown) => {
      if (!this.push(msg)) {
        // backpressure — not critical for extension use, just drain
      }
    });

    port.onDisconnect.addListener(() => {
      this.destroy(new Error(chrome.runtime.lastError?.message ?? 'Port disconnected'));
    });
  }

  _read() {
    // data is pushed from port.onMessage, nothing to do here
  }

  _write(chunk: unknown, _encoding: string, callback: (err?: Error | null) => void) {
    try {
      this._port.postMessage(chunk);
      callback();
    } catch (err) {
      callback(err as Error);
    }
  }
}
