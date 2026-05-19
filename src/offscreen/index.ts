import pump from 'pump'
import ObjectMultiplex from 'obj-multiplex'
import createMetaRPCHandler from '@shared/utils/createMetaRPCHandler'
import nodeify from '@shared/utils/nodeify'
import { PortStream } from '@shared/utils/PortStream'
import { setupSandboxHostConnection } from './sandboxConnection'
import {
  MUX_SANDBOX_CONTROLLER_CHANNEL,
  PORT_NAME_SANDBOX_BG
} from '@shared/constants'

let sandboxConnectionPromise: Promise<
  ReturnType<typeof setupSandboxHostConnection>
> | null = null

function bindApi(api: Record<string, (...args: any[]) => any>) {
  return Object.fromEntries(
    Object.entries(api).map(([method, fn]) => [method, nodeify(fn, null)])
  )
}

function ensureSandboxConnection() {
  if (sandboxConnectionPromise) return sandboxConnectionPromise

  sandboxConnectionPromise = new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe')
    iframe.src = chrome.runtime.getURL('sandbox.html')
    iframe.style.display = 'none'
    iframe.title = 'SES Crypto Sandbox'

    iframe.addEventListener(
      'load',
      () => {
        try {
          const connection = setupSandboxHostConnection(iframe, {})
          resolve(connection)
        } catch (error) {
          reject(error)
        }
      },
      { once: true }
    )

    document.body.appendChild(iframe)
  })

  return sandboxConnectionPromise
}

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== PORT_NAME_SANDBOX_BG) return

  const portStream = new PortStream(port)
  const mux = new ObjectMultiplex()
  pump(mux, portStream, mux, err => {
    if (err) console.warn('[wallet][offscreen] port stream error:', err.message)
  })

  const controllerStream = mux.createStream(MUX_SANDBOX_CONTROLLER_CHANNEL)

  controllerStream.on('data', async (payload: any) => {
    const connection = await ensureSandboxConnection()
    const api = bindApi({
      generateMnemonic: (strength?: 128 | 256) =>
        connection.iframeConnection.generateMnemonic(strength),
      deriveHdAccount: (
        mnemonic: string,
        index: number,
        accountName?: string
      ) =>
        connection.iframeConnection.deriveHdAccount(
          mnemonic,
          index,
          accountName
        ),
      importPrivateKey: (
        privateKey: string,
        accountIndex: number,
        accountName?: string
      ) =>
        connection.iframeConnection.importPrivateKey(
          privateKey,
          accountIndex,
          accountName
        )
    })

    createMetaRPCHandler(api, controllerStream)(payload)
  })
})

void ensureSandboxConnection()
