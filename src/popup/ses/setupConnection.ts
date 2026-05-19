import PostMessageStream from 'post-message-stream'
import nodeify from '@shared/utils/nodeify'
import createAsyncRPCClient from '@shared/utils/createAsyncRPCClient'
import createMetaRPCHandler from '@shared/utils/createMetaRPCHandler'
import { setupMultiplex } from '@shared/utils/stream-utils'

function bindApi(api: Record<string, (...args: any[]) => any>) {
  return Object.fromEntries(
    Object.entries(api).map(([method, fn]) => [method, nodeify(fn, null)])
  )
}

export type SesIframeConnection = {
  routeUpdated: (payload: {
    location: { pathname: string; search: string; hash: string }
  }) => Promise<unknown>
  syncData: (payload: unknown) => Promise<unknown>
}

export type SesHostConnection = {
  iframeConnection: SesIframeConnection
  destroy: () => void
}

export function setupSesHostConnection(
  iframe: HTMLIFrameElement,
  apiForUi: Record<string, (...args: any[]) => any>,
  apiForBg: Record<string, (...args: any[]) => any>
): SesHostConnection {
  const postMessageStream = new PostMessageStream({
    name: 'ui-ses-iframe',
    target: 'ui-ses',
    targetWindow: iframe.contentWindow
  })

  const mux = setupMultiplex(postMessageStream)

  const uiHostStream = mux.createStream('ui-host')
  // createMetaRPCHandler 表示负责处理函数调用的一方
  uiHostStream.on('data', createMetaRPCHandler(bindApi(apiForUi), uiHostStream))

  const bgHostStream = mux.createStream('bg-host')
  bgHostStream.on('data', createMetaRPCHandler(bindApi(apiForBg), bgHostStream))

  // createAsyncRPCClient 表示负责发起函数调用的一方
  const iframeHostStream = mux.createStream('iframe-host')
  const iframeConnection: SesIframeConnection = createAsyncRPCClient(
    iframeHostStream
  )

  return {
    iframeConnection,
    destroy() {
      postMessageStream.destroy()
    }
  }
}
