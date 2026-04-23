import { ethErrors, serializeError } from 'eth-rpc-errors';

interface JsonRpcRequest {
  method: string;
  params?: unknown[];
  id?: string | number;
}

export default function createMetaRPCHandler(
  api: Record<string, (...args: unknown[]) => void>,
  outStream: any,
) {
  return (data: JsonRpcRequest) => {
    if (outStream._writableState?.ended) return;
    if (!data?.method) return;

    const handler = api[data.method];
    if (!handler) {
      outStream.write({
        jsonrpc: '2.0',
        error: serializeError(
          ethErrors.rpc.methodNotFound({ message: `${data.method} not found` }),
          { shouldIncludeStack: true },
        ),
        id: data.id,
      });
      return;
    }

    handler(...(data.params ?? []), (err: Error | null, result?: unknown) => {
      if (outStream._writableState?.ended) return;

      if (err) {
        outStream.write({
          jsonrpc: '2.0',
          error: serializeError(err, { shouldIncludeStack: true }),
          id: data.id,
        });
        return;
      }

      outStream.write({
        jsonrpc: '2.0',
        result,
        id: data.id,
      });
    });
  };
}
