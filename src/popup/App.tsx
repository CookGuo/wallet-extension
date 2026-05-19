import React, { useEffect } from 'react'
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { useWalletStore } from './store/walletStore'
import Welcome from './pages/Welcome'
import Unlock from './pages/Unlock'
import Home from './pages/Home'
import Send from './pages/Send'
import Receive from './pages/Receive'
import Settings from './pages/Settings'
import AccountManager from './pages/AccountManager'
import AddNetwork from './pages/AddNetwork'
import RpcSettings from './pages/RpcSettings'
import CreateWallet from './pages/CreateWallet'
import ImportWallet from './pages/ImportWallet'
import ImportPrivateKey from './pages/ImportPrivateKey'
import ExportSecrets from './pages/ExportSecrets'
import DAppConnect from './pages/DAppConnect'
import TxConfirm from './pages/TxConfirm'
import SignRequest from './pages/SignRequest'
import IframeRoute from './components/IframeRoute'
import SidePanelFrame from './components/SidePanelFrame'
import { isSidePanelSurface } from './utils/surface'

export default function App() {
  const { isInitialized, isUnlocked, loadState, loading, pendingRequests } = useWalletStore()
  const navigate = useNavigate()

  useEffect(() => {
    loadState()
  }, [])

  useEffect(() => {
    if (loading) return

    const hash = window.location.hash.replace('#', '')

    // 如果弹窗是直接打开到审批页，就保持原样渲染
    if (
      hash.startsWith('/dapp-connect') ||
      hash.startsWith('/tx-confirm') ||
      hash.startsWith('/sign-request') ||
      hash.startsWith('/create-wallet') ||
      hash.startsWith('/import-wallet') ||
      hash.startsWith('/import-private-key') ||
      hash.startsWith('/export')
    ) return
    if (hash.startsWith('/unlock') && hash.includes('requestId')) return

    // 检查是否有待处理的 DApp 请求，并跳转到第一个
    if (pendingRequests.length > 0) {
      const first = pendingRequests[0]
      const { method, origin, address } = first.payload as { method: string; origin?: string; address?: string }
      const id = first.id

      if (!isInitialized) {
        navigate('/welcome', { replace: true })
        return
      }

      if (!isUnlocked) {
        // 先解锁，再回到待处理请求
        if (method === 'eth_requestAccounts' && origin) {
          navigate(`/unlock?requestId=${id}&origin=${encodeURIComponent(origin)}`, { replace: true })
        } else {
          navigate('/unlock', { replace: true })
        }
        return
      }

      if (method === 'eth_requestAccounts' && origin) {
        navigate(`/dapp-connect?requestId=${id}&origin=${encodeURIComponent(origin)}`, { replace: true })
      } else if (method === 'eth_sendTransaction') {
        navigate(`/tx-confirm?requestId=${id}`, { replace: true })
      } else if (method === 'personal_sign' || method === 'eth_signTypedData_v4') {
        navigate(`/sign-request?requestId=${id}`, { replace: true })
      }
      return
    }

    if (!isInitialized) {
      navigate('/welcome', { replace: true })
    } else if (!isUnlocked) {
      navigate('/unlock', { replace: true })
    } else {
      navigate('/home', { replace: true })
    }
  }, [isInitialized, isUnlocked, loading, pendingRequests])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const routeTree = (
    <>
      <IframeRoute />
      <Routes>
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/create-wallet" element={<CreateWallet />} />
        <Route path="/import-wallet" element={<ImportWallet />} />
        <Route path="/import-private-key" element={<ImportPrivateKey />} />
        <Route path="/unlock" element={<Unlock />} />
        <Route path="/home" element={<Home />} />
        <Route path="/send" element={<Send />} />
        <Route path="/receive" element={<Receive />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/accounts" element={<AccountManager />} />
        <Route path="/add-network" element={<AddNetwork />} />
        <Route path="/export" element={<ExportSecrets />} />
        <Route path="/rpc-settings" element={<RpcSettings />} />
        <Route path="/dapp-connect" element={<DAppConnect />} />
        <Route path="/tx-confirm" element={<TxConfirm />} />
        <Route path="/sign-request" element={<SignRequest />} />
        <Route path="*" element={<Navigate to="/welcome" replace />} />
      </Routes>
    </>
  )

  return (
    isSidePanelSurface()
      ? <SidePanelFrame>{routeTree}</SidePanelFrame>
      : routeTree
  )
}
