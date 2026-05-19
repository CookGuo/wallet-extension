import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useWalletStore } from '../store/walletStore'

export default function Unlock() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestId = searchParams.get('requestId')
  const origin = searchParams.get('origin')
  const { unlock, error, setError } = useWalletStore()
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleUnlock = async () => {
    setError(null)
    setLoading(true)
    try {
      await unlock(password)
      if (requestId && origin) {
        navigate(`/dapp-connect?requestId=${requestId}&origin=${origin}`, { replace: true })
      } else {
        navigate('/home')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-between h-full overflow-hidden p-6">
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center gap-6 w-full">
        <div className="w-20 h-20 bg-indigo-500 rounded-3xl flex items-center justify-center text-4xl shadow-lg shadow-indigo-500/30">
          🔐
        </div>
        <h2 className="text-2xl font-bold text-white">解锁钱包</h2>
        {requestId && (
          <p className="text-white/50 text-sm text-center">解锁后将跳转到连接请求页面</p>
        )}
        <div className="w-full">
          <input
            type="password"
            className="input-field"
            placeholder="输入密码"
            value={password}
            onChange={e => {
              setPassword(e.target.value)
              setError(null)
            }}
            onKeyDown={e => e.key === 'Enter' && handleUnlock()}
            autoFocus
          />
        </div>
        {error && <p className="text-red-400 text-sm">{error}</p>}
      </div>
      <div className="w-full flex flex-col gap-3 shrink-0 pt-4">
        <button className="btn-primary" onClick={handleUnlock} disabled={loading}>
          {loading ? '解锁中...' : '解锁'}
        </button>
        <button
          className="text-white/40 text-sm text-center hover:text-white/70 transition-colors"
          onClick={() => navigate('/import-wallet')}
        >
          忘记密码？重新导入助记词
        </button>
      </div>
    </div>
  )
}
