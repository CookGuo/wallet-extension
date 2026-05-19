import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWalletStore } from '../store/walletStore'
import { shortenAddress } from '../../shared/utils'

export default function AccountManager() {
  const navigate = useNavigate()
  const { accounts, selectedAddress, addAccount, switchAccount } = useWalletStore()
  const [loading, setLoading] = useState(false)

  const handleAdd = async () => {
    setLoading(true)
    try {
      await addAccount()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <button onClick={() => navigate(-1)} className="text-white/50 text-sm mb-6 text-left">
        ← 返回
      </button>
      <h2 className="text-xl font-bold mb-6 text-white">账户管理</h2>

      <div className="flex flex-col gap-2 flex-1 min-h-0 overflow-y-auto">
        {accounts.map(acc => (
          <div
            key={acc.address}
            className={`card flex items-center justify-between cursor-pointer hover:bg-white/10 transition-colors ${
              acc.address === selectedAddress ? 'border-indigo-500/50' : ''
            }`}
            onClick={() => switchAccount(acc.address)}
          >
            <div>
              <div className="flex items-center gap-2">
                <p className="text-white font-medium">{acc.name}</p>
                {acc.type === 'imported' && (
                  <span className="bg-yellow-500/20 text-yellow-300 text-xs px-1.5 py-0.5 rounded">
                    导入
                  </span>
                )}
              </div>
              <p className="text-white/40 text-xs font-mono">{shortenAddress(acc.address, 6)}</p>
            </div>
            {acc.address === selectedAddress && <span className="text-indigo-400 text-sm">✓</span>}
          </div>
          ))}
      </div>

      <div className="flex flex-col gap-2 mt-4 shrink-0">
        <button className="btn-primary" onClick={handleAdd} disabled={loading}>
          {loading ? '派生中...' : '+ 添加账户'}
        </button>
        <button className="btn-secondary" onClick={() => navigate('/import-private-key')}>
          导入私钥
        </button>
      </div>
    </div>
  )
}
