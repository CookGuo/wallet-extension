import PostMessageStream from 'post-message-stream'
import nodeify from '@shared/utils/nodeify'
import createMetaRPCHandler from '@shared/utils/createMetaRPCHandler'
import { setupMultiplex } from '@shared/utils/stream-utils'

function bindApi(api: Record<string, (...args: any[]) => any>) {
  console.log('🚀 ~ bindApi ~ api:', api)
  return Object.fromEntries(
    Object.entries(api).map(([method, fn]) => [method, nodeify(fn, null)])
  )
}

export function setupConnection(
  apiForParent: Record<string, (...args: any[]) => any>
) {
  const postMessageStream = new PostMessageStream({
    name: 'offscreen-sandbox',
    target: 'offscreen-sandbox-host',
    targetWindow: window.parent
  })

  const mux = setupMultiplex(postMessageStream)
  const sandboxApiStream = mux.createStream('sandbox-api')
  sandboxApiStream.on(
    'data',
    createMetaRPCHandler(bindApi(apiForParent), sandboxApiStream)
  )

  return {
    destroy() {
      postMessageStream.destroy()
    }
  }
}
