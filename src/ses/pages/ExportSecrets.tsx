import React, { useEffect, useState } from 'react';
import SecretCanvas from '@popup/components/SecretCanvas';
import { shortenAddress } from '@shared/utils';
import { useSesNavigate } from '../hooks/useSesNavigate';
import { useSesWalletStore } from '../store/walletStore';

export default function ExportSecrets() {
  const navigate = useSesNavigate();
  const {
    exportMnemonic,
    exportPrivateKey,
    accounts,
    selectedAddress,
    location,
  } = useSesWalletStore();
  const [password, setPassword] = useState('');
  const [secret, setSecret] = useState('');
  const [selectedAcc, setSelectedAcc] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const tab = location.pathname.endsWith('/private-key') ? 'privateKey' : 'mnemonic';

  useEffect(() => {
    setSelectedAcc(selectedAddress ?? accounts[0]?.address ?? '');
  }, [accounts, selectedAddress]);

  const handleExport = async () => {
    setError('');
    setSecret('');
    setLoading(true);
    try {
      if (tab === 'mnemonic') {
        const mnemonic = await exportMnemonic(password);
        setSecret(mnemonic);
      } else {
        const privateKey = await exportPrivateKey(selectedAcc, password);
        setSecret(privateKey);
      }
    } catch (event) {
      setError((event as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full p-6">
      <button onClick={() => void navigate(-1)} className="text-white/50 text-sm mb-6 text-left">← 返回</button>
      <h2 className="text-xl font-bold mb-6 text-white">导出秘钥</h2>

      <div className="bg-red-500/20 border border-red-500/30 rounded-xl p-3 text-red-300 text-xs mb-4">
        ⚠️ 切勿在可能被截屏或录屏的环境中操作。任何人获取你的秘钥即可控制你的资产。
      </div>

      <div className="flex gap-2 mb-4">
        <button
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${tab === 'mnemonic' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60'}`}
          onClick={() => { void navigate('/export', { replace: true }); setSecret(''); }}
        >助记词</button>
        <button
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${tab === 'privateKey' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60'}`}
          onClick={() => { void navigate('/export/private-key', { replace: true }); setSecret(''); }}
        >私钥</button>
      </div>

      {tab === 'privateKey' && (
        <div className="mb-4">
          <label className="label">选择账户</label>
          <select
            className="input-field"
            value={selectedAcc}
            onChange={(event) => setSelectedAcc(event.target.value)}
          >
            {accounts.map((account) => (
              <option key={account.address} value={account.address}>
                {account.name} ({shortenAddress(account.address)})
              </option>
            ))}
          </select>
        </div>
      )}

      {!secret ? (
        <>
          <div className="mb-4">
            <label className="label">输入密码确认</label>
            <input
              type="password"
              className="input-field"
              placeholder="钱包解锁密码"
              value={password}
              onChange={(event) => { setPassword(event.target.value); setError(''); }}
            />
          </div>
          {error && <p className="text-red-400 text-sm mb-2">{error}</p>}
          <div className="flex-1" />
          <button className="btn-danger" onClick={handleExport} disabled={loading || !password}>
            {loading ? '导出中...' : '显示秘钥'}
          </button>
        </>
      ) : (
        <div className="flex flex-col gap-4 flex-1">
          <SecretCanvas
            text={secret}
            type={tab}
            addressHint={shortenAddress(selectedAcc || selectedAddress || '', 4)}
          />
          <button className="btn-secondary" onClick={() => { navigator.clipboard.writeText(secret); }}>
            复制
          </button>
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-2 text-yellow-300 text-xs">
            ⚠️ 建议妥善保管，勿截图或在线保存。
          </div>
          <div className="flex-1" />
          <button className="btn-primary" onClick={() => { setSecret(''); setPassword(''); }}>
            隐藏
          </button>
        </div>
      )}
    </div>
  );
}
