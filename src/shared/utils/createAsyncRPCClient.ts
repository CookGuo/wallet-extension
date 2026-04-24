import metaRPCClientFactory from './metaRPCClientFactory'

export default function createAsyncRPCClient<
  T extends object = Record<string, unknown>
>(connectionStream: any): T {
  const callbackClient = metaRPCClientFactory(connectionStream) as Record<
    string,
    unknown
  >

  return new Proxy({} as T, {
    get(_target, prop: string) {
      if (prop === 'then') return undefined

      return (...args: unknown[]) =>
        new Promise((resolve, reject) => {
          const method = callbackClient[prop]
          if (typeof method !== 'function') {
            reject(new Error(`RPC method not found: ${prop}`))
            return
          }

          ;(method as (...innerArgs: unknown[]) => void)(
            ...args,
            (err: Error | null, result?: unknown) => {
              if (err) reject(err)
              else resolve(result)
            }
          )
        })
    }
  })
}
