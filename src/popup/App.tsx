import React, { useEffect } from 'react'
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { useWalletStore } from './store/walletStore'
import Welcome from './pages/Welcome'
import CreateWallet from './pages/CreateWallet'
import ImportWallet from './pages/ImportWallet'
import ImportPrivateKey from './pages/ImportPrivateKey'
import Unlock from './pages/Unlock'
import Home from './pages/Home'
import Send from './pages/Send'
import Receive from './pages/Receive'
import Settings from './pages/Settings'
import AccountManager from './pages/AccountManager'
import AddNetwork from './pages/AddNetwork'
import ExportSecrets from './pages/ExportSecrets'
import RpcSettings from './pages/RpcSettings'
import DAppConnect from './pages/DAppConnect'
import TxConfirm from './pages/TxConfirm'
import SignRequest from './pages/SignRequest'

export default function App() {
  const { isInitialized, isUnlocked, loadState, loading, pendingRequests } = useWalletStore()
  const navigate = useNavigate()

  useEffect(() => {
    loadState()
  }, [])

  useEffect(() => {
    if (loading) return

    const hash = window.location.hash.replace('#', '')

    // If the popup was opened directly to an approval page, let it render as-is
    if (
      hash.startsWith('/dapp-connect') ||
      hash.startsWith('/tx-confirm') ||
      hash.startsWith('/sign-request')
    ) return
    if (hash.startsWith('/unlock') && hash.includes('requestId')) return

    // Check for any pending DApp requests and redirect to the first one
    if (pendingRequests.length > 0) {
      const first = pendingRequests[0]
      const { method, origin, address } = first.payload as { method: string; origin?: string; address?: string }
      const id = first.id

      if (!isInitialized) {
        navigate('/welcome', { replace: true })
        return
      }

      if (!isUnlocked) {
        // Unlock first, then come back to the pending request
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

  return (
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
  )
}
