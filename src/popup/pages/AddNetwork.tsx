import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWalletStore } from '../store/walletStore'

export default function AddNetwork() {
  const navigate = useNavigate()
  const { addNetwork } = useWalletStore()
  const [form, setForm] = useState({
    name: '',
    rpcUrl: '',
    chainId: '',
    symbol: '',
    explorerUrl: ''
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleAdd = async () => {
    setError('')
    if (!form.name || !form.rpcUrl || !form.chainId || !form.symbol) {
      setError('请填写必填字段')
      return
    }
    const chainId = parseInt(form.chainId)
    if (isNaN(chainId)) {
      setError('无效的 Chain ID')
      return
    }
    setLoading(true)
    try {
      await addNetwork({
        chainId,
        name: form.name,
        rpcUrl: form.rpcUrl,
        symbol: form.symbol,
        explorerUrl: form.explorerUrl || undefined
      })
      navigate(-1)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <button onClick={() => navigate(-1)} className="text-white/50 text-sm mb-6 text-left">
        ← 返回
      </button>
      <h2 className="text-xl font-bold mb-6 text-white">添加网络</h2>

      <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto">
        {[
          { key: 'name', label: '网络名称 *', placeholder: '例如：Avalanche C-Chain' },
          { key: 'rpcUrl', label: 'RPC URL *', placeholder: 'https://...' },
          { key: 'chainId', label: 'Chain ID *', placeholder: '43114' },
          { key: 'symbol', label: '货币符号 *', placeholder: 'AVAX' },
          { key: 'explorerUrl', label: '区块链浏览器 URL', placeholder: 'https://snowtrace.io' }
        ].map(({ key, label, placeholder }) => (
          <div key={key}>
            <label className="label">{label}</label>
            <input
              className="input-field"
              placeholder={placeholder}
              value={(form as Record<string, string>)[key]}
              onChange={e => set(key, e.target.value)}
            />
          </div>
        ))}

        {error && <p className="text-red-400 text-sm">{error}</p>}
      </div>
      <div className="shrink-0 w-full pt-4">
        <button className="btn-primary" onClick={handleAdd} disabled={loading}>
          {loading ? '添加中...' : '添加网络'}
        </button>
      </div>
    </div>
  )
}
