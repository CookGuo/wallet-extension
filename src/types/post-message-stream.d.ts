declare module 'post-message-stream' {
  class PostMessageStream {
    constructor(opts: {
      name: string;
      target: string;
      targetWindow?: Window | null;
    });

    on(event: string, handler: (...args: any[]) => void): this;
    destroy(): void;
  }

  export default PostMessageStream;
}
