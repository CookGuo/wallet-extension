declare module 'obj-multiplex' {
  import { Duplex } from 'readable-stream';
  class ObjectMultiplex extends Duplex {
    createStream(name: string): Duplex;
    ignoreStream(name: string): void;
  }
  export = ObjectMultiplex;
}
