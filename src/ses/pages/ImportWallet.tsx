import React, { useState } from 'react';
import { useSesNavigate } from '../hooks/useSesNavigate';
import MnemonicGrid from '../components/MnemonicGrid';
import { useSesWalletStore } from '../store/walletStore';

export default function ImportWallet() {
  const navigate = useSesNavigate();
  const { createWallet, error, setError } = useSesWalletStore();
  const [wordCount, setWordCount] = useState<12 | 24>(12);
  const [words, setWords] = useState<string[]>(Array(12).fill(''));
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleWordCountSwitch = (count: 12 | 24) => {
    setWordCount(count);
    setWords(Array(count).fill(''));
    setError(null);
  };

  const handleImport = async () => {
    setError(null);
    const filled = words.slice(0, wordCount);
    if (filled.some((word) => !word.trim())) {
      setError(`请填写全部 ${wordCount} 个单词`);
      return;
    }
    if (password.length < 8) { setError('密码至少8位'); return; }
    if (password !== confirmPassword) { setError('两次密码不一致'); return; }
    const mnemonic = filled.join(' ');
    setLoading(true);
    try {
      await createWallet(mnemonic, password);
      await navigate('/home');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full p-6">
      <button onClick={() => void navigate(-1)} className="text-white/50 text-sm mb-4 text-left">← 返回</button>
      <h2 className="text-xl font-bold mb-1 text-white">导入助记词</h2>
      <p className="text-white/50 text-sm mb-4">输入助记词以恢复已有钱包</p>

      <div className="flex gap-2 mb-4">
        <button
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${wordCount === 12 ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60 hover:bg-white/20'}`}
          onClick={() => handleWordCountSwitch(12)}
        >
          12 个单词
        </button>
        <button
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${wordCount === 24 ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60 hover:bg-white/20'}`}
          onClick={() => handleWordCountSwitch(24)}
        >
          24 个单词
        </button>
      </div>

      <div className="flex flex-col gap-4 flex-1">
        <MnemonicGrid
          wordCount={wordCount}
          words={words}
          onChange={(nextWords) => { setWords(nextWords); setError(null); }}
        />

        <div>
          <label className="label">设置密码</label>
          <input
            type="password"
            className="input-field"
            placeholder="至少8位密码"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <div>
          <label className="label">确认密码</label>
          <input
            type="password"
            className="input-field"
            placeholder="再次输入密码"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </div>
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <div className="flex-1" />
        <button className="btn-primary" onClick={handleImport} disabled={loading}>
          {loading ? '导入中...' : '导入钱包'}
        </button>
      </div>
    </div>
  );
}
