import { Duplex } from 'readable-stream';

/**
 * 将 chrome.runtime.Port 封装成 Node.js Duplex 流。
 * 让 ObjectMultiplex 可以通过 chrome 端口进行管道传输。
 */
export class PortStream extends Duplex {
  private _port: chrome.runtime.Port;

  constructor(port: chrome.runtime.Port) {
    super({ objectMode: true });
    this._port = port;

    port.onMessage.addListener((msg: unknown) => {
      if (!this.push(msg)) {
        // 背压对扩展场景不重要，直接 drain 即可
      }
    });

    port.onDisconnect.addListener(() => {
      this.destroy(new Error(chrome.runtime.lastError?.message ?? 'Port disconnected'));
    });
  }

  _read() {
    // 数据由 port.onMessage 推送，这里无需处理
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
