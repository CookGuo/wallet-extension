import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWalletStore } from '../store/walletStore';
import { shortenAddress } from '../../shared/utils';
import SecretCanvas from '../components/SecretCanvas';

export default function ExportSecrets() {
  const navigate = useNavigate();
  const { accounts, selectedAddress, exportMnemonic, exportPrivateKey } = useWalletStore();
  const [tab, setTab] = useState<'mnemonic' | 'privateKey'>('mnemonic');
  const [password, setPassword] = useState('');
  const [secret, setSecret] = useState('');
  const [selectedAcc, setSelectedAcc] = useState(selectedAddress ?? accounts[0]?.address ?? '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    setError(''); setSecret('');
    setLoading(true);
    try {
      if (tab === 'mnemonic') {
        const m = await exportMnemonic(password);
        setSecret(m);
      } else {
        const pk = await exportPrivateKey(selectedAcc, password);
        setSecret(pk);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // 私钥明文仅保留在内存中用于画布渲染；助记词同理
  // DOM 中不会出现任何文本节点，只有一个画布元素

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <button onClick={() => navigate(-1)} className="text-white/50 text-sm mb-6 text-left">← 返回</button>
      <h2 className="text-xl font-bold mb-6 text-white">导出秘钥</h2>

      <div className="bg-red-500/20 border border-red-500/30 rounded-xl p-3 text-red-300 text-xs mb-4">
        ⚠️ 切勿在可能被截屏或录屏的环境中操作。任何人获取你的秘钥即可控制你的资产。
      </div>

      <div className="flex gap-2 mb-4">
        <button
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${tab === 'mnemonic' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60'}`}
          onClick={() => { setTab('mnemonic'); setSecret(''); }}
        >助记词</button>
        <button
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${tab === 'privateKey' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60'}`}
          onClick={() => { setTab('privateKey'); setSecret(''); }}
        >私钥</button>
      </div>

      {tab === 'privateKey' && (
        <div className="mb-4">
          <label className="label">选择账户</label>
          <select
            className="input-field"
            value={selectedAcc}
            onChange={(e) => setSelectedAcc(e.target.value)}
          >
            {accounts.map((a) => (
              <option key={a.address} value={a.address}>
                {a.name} ({shortenAddress(a.address)})
              </option>
            ))}
          </select>
        </div>
      )}

      {!secret ? (
        <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
            <div className="mb-4">
              <label className="label">输入密码确认</label>
              <input type="password" className="input-field" placeholder="钱包解锁密码"
                value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} />
            </div>
            {error && <p className="text-red-400 text-sm mb-2">{error}</p>}
          </div>
          <div className="shrink-0 pt-2">
            <button className="btn-danger" onClick={handleExport} disabled={loading || !password}>
              {loading ? '导出中...' : '显示秘钥'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
            <SecretCanvas
              text={secret}
              type={tab}
              addressHint={shortenAddress(selectedAcc, 4)}
            />
            {/* 保留复制按钮，方便用户备份 */}
            <button className="btn-secondary" onClick={() => { navigator.clipboard.writeText(secret); }}>
              复制
            </button>
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-2 text-yellow-300 text-xs">
              ⚠️ 建议妥善保管，勿截图或在线保存。
            </div>
          </div>
          <div className="shrink-0 pt-2">
            <button className="btn-primary" onClick={() => { setSecret(''); setPassword(''); }}>
              隐藏
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
