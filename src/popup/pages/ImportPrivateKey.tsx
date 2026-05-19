import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWalletStore } from '../store/walletStore'
import { isValidPrivateKey } from '../../shared/utils'

export default function ImportPrivateKey() {
  const navigate = useNavigate()
  const { importPrivateKey, error, setError } = useWalletStore()
  const [pk, setPk] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleImport = async () => {
    setError(null)
    if (!isValidPrivateKey(pk)) {
      setError('无效的私钥格式')
      return
    }
    if (password.length < 8) {
      setError('密码至少8位')
      return
    }
    setLoading(true)
    try {
      await importPrivateKey(pk, name || undefined)
      navigate('/home')
    } catch {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <button onClick={() => navigate(-1)} className="text-white/50 text-sm mb-6 text-left">
        ← 返回
      </button>
      <h2 className="text-xl font-bold mb-2 text-white">导入私钥</h2>
      <p className="text-white/50 text-sm mb-6">使用私钥导入账户（不会覆盖已有钱包）</p>

      <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto">
        <div>
          <label className="label">私钥</label>
          <textarea
            className="input-field resize-none h-20 font-mono text-sm"
            placeholder="0x... 或 64位十六进制字符串"
            value={pk}
            onChange={e => {
              setPk(e.target.value.trim())
              setError(null)
            }}
          />
        </div>
        <div>
          <label className="label">账户名称（可选）</label>
          <input
            className="input-field"
            placeholder="例如：我的主账户"
            value={name}
            onChange={e => setName(e.target.value)}
          />
        </div>
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <div className="bg-yellow-500/20 border border-yellow-500/30 rounded-xl p-3 text-yellow-300 text-xs">
          ⚠️ 请确保在安全环境中输入私钥，切勿在公共场所操作。
        </div>
      </div>
      <div className="shrink-0 w-full pt-4">
        <button className="btn-primary" onClick={handleImport} disabled={loading}>
          {loading ? '导入中...' : '导入账户'}
        </button>
      </div>
    </div>
  )
}
