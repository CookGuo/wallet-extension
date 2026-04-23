import React from 'react'
import { useSesWalletStore } from './store/walletStore'
import CreateWallet from './pages/CreateWallet'
import ImportWallet from './pages/ImportWallet'
import ImportPrivateKey from './pages/ImportPrivateKey'
import ExportSecrets from './pages/ExportSecrets'

export default function App() {
  const pathname = useSesWalletStore(state => {
    return state.location.pathname
  })

  console.log('🚀 ~ App ~ pathname:', pathname)

  if (pathname.startsWith('/create-wallet')) {
    return <CreateWallet />
  }

  if (pathname.startsWith('/import-wallet')) {
    return <ImportWallet />
  }

  if (pathname.startsWith('/import-private-key')) {
    return <ImportPrivateKey />
  }

  if (pathname.startsWith('/export')) {
    return <ExportSecrets />
  }

  return (
    <div className="flex items-center justify-center h-full text-white/60">
      未命中 SES 路由：{pathname}
    </div>
  )
}
