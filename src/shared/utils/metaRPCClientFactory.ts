let nextId = 1;

type RequestRecord = {
  callback: (err: Error | null, result?: unknown) => void;
};

class MetaRPCClient {
  private requests = new Map<number, RequestRecord>();

  constructor(private connectionStream: any) {
    this.connectionStream.on('data', this.handleResponse.bind(this));
    this.connectionStream.on('end', this.close.bind(this));
  }

  close(reason?: Error | string) {
    const error = reason instanceof Error
      ? reason
      : new Error(reason ?? 'Connection closed');

    this.requests.forEach(({ callback }) => callback(error));
    this.requests.clear();
  }

  private handleResponse(data: any) {
    const { id, result, error } = data ?? {};
    const request = this.requests.get(id);
    if (!request) return;

    this.requests.delete(id);

    if (error) {
      const rpcError = new Error(error.message ?? 'RPC Error');
      (rpcError as Error & { stack?: string }).stack = error.stack;
      request.callback(rpcError);
      return;
    }

    request.callback(null, result);
  }

  request(method: string, params: unknown[], callback: (err: Error | null, result?: unknown) => void) {
    const id = nextId++;
    this.requests.set(id, { callback });
    this.connectionStream.write({
      jsonrpc: '2.0',
      method,
      params,
      id,
    });
  }
}

export default function metaRPCClientFactory(connectionStream: any) {
  const client = new MetaRPCClient(connectionStream);

  return new Proxy(client as MetaRPCClient & Record<string, unknown>, {
    get(target, prop: string) {
      if (prop === 'then') return undefined;
      if (prop in target) return target[prop];

      return (...args: unknown[]) => {
        const callback = args[args.length - 1] as (err: Error | null, result?: unknown) => void;
        const params = args.slice(0, -1);
        target.request(prop, params, callback);
      };
    },
  });
}
