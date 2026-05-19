import React, { useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWalletStore } from '../store/walletStore';

interface MnemonicGridProps {
  wordCount: 12 | 24;
  words: string[];
  onChange: (words: string[]) => void;
  readOnly?: boolean;
}

function MnemonicGrid({ wordCount, words, onChange, readOnly = false }: MnemonicGridProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, value: string) => {
    // 处理整段助记词粘贴
    const trimmed = value.trim();
    if (trimmed.includes(' ')) {
      const pasted = trimmed.split(/\s+/).slice(0, wordCount);
      const next = [...words];
      pasted.forEach((w, i) => { if (index + i < wordCount) next[index + i] = w.toLowerCase(); });
      onChange(next);
      const focusIdx = Math.min(index + pasted.length, wordCount - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...words];
    next[index] = value.toLowerCase();
    onChange(next);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
    if (e.key === 'Backspace' && words[index] === '') {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    }
  };

  const cols = 3;
  const rows = wordCount / cols;

  return (
    <div className={`grid gap-2`} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {Array.from({ length: wordCount }, (_, i) => (
        <div key={i} className="relative">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-white/30 text-xs select-none pointer-events-none">
            {i + 1}.
          </span>
          <input
            ref={(el) => { inputRefs.current[i] = el; }}
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            readOnly={readOnly}
            className={`w-full bg-white/10 border rounded-lg pl-6 pr-2 py-2 text-white text-xs font-mono focus:outline-none transition-colors
              ${readOnly
                ? 'border-white/10 cursor-default select-all'
                : 'border-white/20 focus:border-indigo-400'}
              ${words[i] && !readOnly ? 'border-indigo-500/40 bg-indigo-500/10' : ''}`}
            value={words[i] ?? ''}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            placeholder="word"
          />
        </div>
      ))}
    </div>
  );
}

export default function ImportWallet() {
  const navigate = useNavigate();
  const { createWallet, error, setError } = useWalletStore();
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
    if (filled.some((w) => !w.trim())) {
      setError(`请填写全部 ${wordCount} 个单词`); return;
    }
    if (password.length < 8) { setError('密码至少8位'); return; }
    if (password !== confirmPassword) { setError('两次密码不一致'); return; }
    const mnemonic = filled.join(' ');
    setLoading(true);
    try {
      await createWallet(mnemonic, password);
      navigate('/home');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <button onClick={() => navigate(-1)} className="text-white/50 text-sm mb-4 text-left">← 返回</button>
      <h2 className="text-xl font-bold mb-1 text-white">导入助记词</h2>
      <p className="text-white/50 text-sm mb-4">输入助记词以恢复已有钱包</p>

      {/* 12 / 24 切换 */}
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

      <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
          <MnemonicGrid
            wordCount={wordCount}
            words={words}
            onChange={(w) => { setWords(w); setError(null); }}
          />

          <div>
            <label className="label">设置密码</label>
            <input
              type="password"
              className="input-field"
              placeholder="至少8位密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="label">确认密码</label>
            <input
              type="password"
              className="input-field"
              placeholder="再次输入密码"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
        </div>
        <div className="shrink-0 pt-2">
          <button className="btn-primary" onClick={handleImport} disabled={loading}>
            {loading ? '导入中...' : '导入钱包'}
          </button>
        </div>
      </div>
    </div>
  );
}
