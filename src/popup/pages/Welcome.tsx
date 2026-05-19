import React from 'react'
import { useNavigate } from 'react-router-dom'

export default function Welcome() {
  const navigate = useNavigate()
  return (
    <div className="flex flex-col items-center justify-between h-full overflow-hidden p-6">
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center gap-6 w-full">
        <div className="w-24 h-24 bg-indigo-500 rounded-3xl flex items-center justify-center text-5xl shadow-lg shadow-indigo-500/30">
          💼
        </div>
        <h1 className="text-3xl font-bold text-white">EVM Wallet</h1>
        <p className="text-white/50 text-center text-sm">
          安全、开源的 EVM 浏览器钱包，支持所有 EVM 兼容链
        </p>
      </div>

      <div className="w-full flex flex-col gap-3 shrink-0 pt-4">
        <button className="btn-primary" onClick={() => navigate('/create-wallet')}>
          创建新钱包
        </button>
        <button className="btn-secondary" onClick={() => navigate('/import-wallet')}>
          导入助记词
        </button>
        <button
          className="text-white/40 text-sm text-center hover:text-white/70 transition-colors mt-2"
          onClick={() => navigate('/import-private-key')}
        >
          使用私钥导入
        </button>
      </div>
    </div>
  )
}
