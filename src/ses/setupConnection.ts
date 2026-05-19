import PostMessageStream from 'post-message-stream'
import nodeify from '@shared/utils/nodeify'
import createAsyncRPCClient from '@shared/utils/createAsyncRPCClient'
import createMetaRPCHandler from '@shared/utils/createMetaRPCHandler'
import { setupMultiplex } from '@shared/utils/stream-utils'
import { setBgConnection, setUiConnection } from './runtime'

function bindApi(api: Record<string, (...args: any[]) => any>) {
  return Object.fromEntries(
    Object.entries(api).map(([method, fn]) => [method, nodeify(fn, null)])
  )
}

export function setupConnection(
  apiForParent: Record<string, (...args: any[]) => any>
) {
  const postMessageStream = new PostMessageStream({
    name: 'ui-ses',
    target: 'ui-ses-iframe',
    targetWindow: window.parent
  })

  const mux = setupMultiplex(postMessageStream)

  // 界面在 iframe 中调用的方法（切换路由、本地存储）
  // 用户跳转到其他不在 iframe 内的页面
  const uiHostStream = mux.createStream('ui-host')
  setUiConnection(createAsyncRPCClient(uiHostStream))
  // 界面在 iframe 中调用后台的方法
  const bgHostStream = mux.createStream('bg-host')
  setBgConnection(createAsyncRPCClient(bgHostStream))

  const iframeHostStream = mux.createStream('iframe-host')

  // 这是界面调用 iframe 的方法：把界面数据同步给 iframe，并切换 iframe 路由
  iframeHostStream.on(
    'data',
    createMetaRPCHandler(bindApi(apiForParent), iframeHostStream)
  )

  return {
    destroy() {
      postMessageStream.destroy()
    }
  }
}
