import { Duplex } from 'readable-stream';

const STREAM_MSG_TYPE = '__evm_wallet_stream__';

/**
 * Wraps window.postMessage as a Node.js Duplex stream.
 * Uses name/target to distinguish direction and avoid echo loops.
 *
 * inpage side:  new WindowPostMessageStream('inpage', 'content')
 * content side: new WindowPostMessageStream('content', 'inpage')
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
        // backpressure — not critical for extension messaging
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
