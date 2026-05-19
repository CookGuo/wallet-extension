import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWalletStore } from '../store/walletStore';
import SecretCanvas from '../components/SecretCanvas';

type Step = 'generate' | 'backup' | 'verify' | 'password';

interface MnemonicGridProps {
  wordCount: number;
  words: string[];
  onChange?: (words: string[]) => void;
}

function MnemonicGrid({ wordCount, words, onChange }: MnemonicGridProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, value: string) => {
    const trimmed = value.trim();
    if (trimmed.includes(' ')) {
      const pasted = trimmed.split(/\s+/).slice(0, wordCount);
      const next = [...words];
      pasted.forEach((w, i) => { if (index + i < wordCount) next[index + i] = w.toLowerCase(); });
      onChange?.(next);
      const focusIdx = Math.min(index + pasted.length, wordCount - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...words];
    next[index] = value.toLowerCase();
    onChange?.(next);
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

  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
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
            className="w-full bg-white/10 border border-white/20 rounded-lg pl-6 pr-2 py-2 text-white text-xs font-mono focus:outline-none focus:border-indigo-400 transition-colors"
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

export default function CreateWallet() {
  const navigate = useNavigate();
  const { generateMnemonic, createWallet, error, setError } = useWalletStore();

  const [step, setStep] = useState<Step>('generate');
  const [mnemonic, setMnemonic] = useState('');
  const [verifyWords, setVerifyWords] = useState<string[]>(Array(12).fill(''));
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setError(null);
    generateMnemonic().then(setMnemonic);
  }, []);

  const words = mnemonic.split(' ').filter(Boolean);

  const handleCopy = () => {
    navigator.clipboard.writeText(mnemonic);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleVerify = () => {
    if (verifyWords.join(' ').trim() === mnemonic.trim()) {
      setStep('password');
    } else {
      setError('助记词不匹配，请重新输入');
    }
  };

  const handleCreate = async () => {
    if (password.length < 8) { setError('密码至少8位'); return; }
    if (password !== confirmPassword) { setError('两次密码不一致'); return; }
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
      <h2 className="text-xl font-bold mb-4 text-white">
        {step === 'generate' && '创建新钱包'}
        {step === 'backup' && '备份助记词'}
        {step === 'verify' && '验证助记词'}
        {step === 'password' && '设置密码'}
      </h2>

      {(step === 'generate' || step === 'backup') && (
        <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
            <p className="text-white/60 text-sm">
              {step === 'generate' ? '请安全保存以下助记词，它是恢复钱包的唯一方式。' : '请再次确认你已妥善备份：'}
            </p>

            {/* 使用画布渲染，DOM 中不保留明文内容 */}
            <SecretCanvas text={mnemonic} type="mnemonic" />

            <button className="btn-secondary" onClick={handleCopy}>
              {copied ? '已复制 ✓' : '复制助记词'}
            </button>

            <div className="bg-yellow-500/20 border border-yellow-500/30 rounded-xl p-3 text-yellow-300 text-xs">
              ⚠️ 切勿截图或在线保存助记词。任何人获取助记词即可控制你的资产。
            </div>
          </div>
          <div className="shrink-0 pt-2">
            <button
              className="btn-primary"
              onClick={() => step === 'generate' ? setStep('backup') : setStep('verify')}
            >
              {step === 'generate' ? '我已安全保存' : '下一步：验证'}
            </button>
          </div>
        </div>
      )}

      {step === 'verify' && (
        <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
            <p className="text-white/60 text-sm">请依次输入你的助记词以验证备份正确：</p>
            <MnemonicGrid
              wordCount={words.length || 12}
              words={verifyWords}
              onChange={(w) => { setVerifyWords(w); setError(null); }}
            />
            {error && <p className="text-red-400 text-sm">{error}</p>}
          </div>
          <div className="shrink-0 pt-2">
            <button className="btn-primary" onClick={handleVerify}>验证</button>
          </div>
        </div>
      )}

      {step === 'password' && (
        <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
            <p className="text-white/60 text-sm">设置解锁密码（至少8位）：</p>
            <div>
              <label className="label">密码</label>
              <input
                type="password"
                className="input-field"
                placeholder="输入密码"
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
            <button className="btn-primary" onClick={handleCreate} disabled={loading}>
              {loading ? '创建中...' : '创建钱包'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
