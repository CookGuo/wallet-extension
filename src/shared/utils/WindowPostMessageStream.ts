import { Duplex } from 'readable-stream';

const STREAM_MSG_TYPE = '__evm_wallet_stream__';

/**
 * 将 window.postMessage 封装成 Node.js Duplex 流。
 * 使用 name/target 区分方向，避免回声循环。
 *
 * inpage 侧：new WindowPostMessageStream('inpage', 'content')
 * content 侧：new WindowPostMessageStream('content', 'inpage')
 */
export class WindowPostMessageStream extends Duplex {
  private _name: string;
  private _target: string;
  private _listener: (event: MessageEvent) => void;

  constructor(name: string, target: string) {
    super({ objectMode: true });
    this._name = name;
    this._target = target;

    this._listener = (event: MessageEvent) => {
      if (
        event.source !== window ||
        !event.data ||
        event.data.__type !== STREAM_MSG_TYPE ||
        event.data.__target !== this._name
      ) return;

      if (!this.push(event.data.data)) {
        // 背压对扩展消息传递不重要
      }
    };

    window.addEventListener('message', this._listener);
  }

  _read() {}

  _write(chunk: unknown, _encoding: string, callback: (err?: Error | null) => void) {
    try {
      window.postMessage({
        __type: STREAM_MSG_TYPE,
        __target: this._target,
        data: chunk,
      }, '*');
      callback();
    } catch (err) {
      callback(err as Error);
    }
  }

  _destroy(err: Error | null, callback: (err: Error | null) => void) {
    window.removeEventListener('message', this._listener);
    callback(err);
  }
}
