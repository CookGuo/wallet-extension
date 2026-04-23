import React, { useState } from 'react';
import { isValidPrivateKey } from '@shared/utils';
import { useSesNavigate } from '../hooks/useSesNavigate';
import { useSesWalletStore } from '../store/walletStore';

export default function ImportPrivateKey() {
  const navigate = useSesNavigate();
  const { importPrivateKey, error, setError } = useSesWalletStore();
  const [pk, setPk] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleImport = async () => {
    setError(null);
    if (!isValidPrivateKey(pk)) {
      setError('无效的私钥格式');
      return;
    }
    if (password.length < 8) {
      setError('密码至少8位');
      return;
    }
    setLoading(true);
    try {
      await importPrivateKey(pk, name || undefined);
      await navigate('/home');
    } catch {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full p-6">
      <button onClick={() => void navigate(-1)} className="text-white/50 text-sm mb-6 text-left">
        ← 返回
      </button>
      <h2 className="text-xl font-bold mb-2 text-white">导入私钥</h2>
      <p className="text-white/50 text-sm mb-6">使用私钥导入账户（不会覆盖已有钱包）</p>

      <div className="flex flex-col gap-4 flex-1">
        <div>
          <label className="label">私钥</label>
          <textarea
            className="input-field resize-none h-20 font-mono text-sm"
            placeholder="0x... 或 64位十六进制字符串"
            value={pk}
            onChange={(event) => {
              setPk(event.target.value.trim());
              setError(null);
            }}
          />
        </div>
        <div>
          <label className="label">账户名称（可选）</label>
          <input
            className="input-field"
            placeholder="例如：我的主账户"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div>
          <label className="label">确认密码</label>
          <input
            type="password"
            className="input-field"
            placeholder="至少8位密码"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <div className="bg-yellow-500/20 border border-yellow-500/30 rounded-xl p-3 text-yellow-300 text-xs">
          ⚠️ 请确保在安全环境中输入私钥，切勿在公共场所操作。
        </div>
        <div className="flex-1" />
        <button className="btn-primary" onClick={handleImport} disabled={loading}>
          {loading ? '导入中...' : '导入账户'}
        </button>
      </div>
    </div>
  );
}
