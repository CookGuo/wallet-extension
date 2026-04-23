export type NodeifyCallback<Result = unknown> = (
  err: Error | null,
  result?: Result,
) => void;

export default function nodeify<Args extends unknown[], Result>(
  fn: (...args: Args) => Result | Promise<Result>,
  context?: unknown,
): (...args: [...Args, NodeifyCallback<Awaited<Result>>?]) => void {
  return (...args: any[]) => {
    const lastArg = args[args.length - 1];
    const hasCallback = typeof lastArg === 'function';
    const callback: NodeifyCallback<Awaited<Result>> = hasCallback
      ? lastArg
      : (err) => {
          if (err) throw err;
        };

    if (hasCallback) {
      args.pop();
    }

    Promise.resolve()
      .then(() => fn.apply(context, args as unknown as Args))
      .then((result) => callback(null, result as Awaited<Result>))
      .catch((error) => callback(error as Error));
  };
}
