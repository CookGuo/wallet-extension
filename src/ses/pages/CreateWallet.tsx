import React, { useEffect, useMemo, useState } from 'react';
import SecretCanvas from '@popup/components/SecretCanvas';
import { useSesNavigate } from '../hooks/useSesNavigate';
import MnemonicGrid from '../components/MnemonicGrid';
import { useSesWalletStore } from '../store/walletStore';

type Step = 'generate' | 'backup' | 'verify' | 'password';

function getStep(pathname: string): Step {
  if (pathname.endsWith('/backup')) return 'backup';
  if (pathname.endsWith('/verify')) return 'verify';
  if (pathname.endsWith('/password')) return 'password';
  return 'generate';
}

export default function CreateWallet() {
  const navigate = useSesNavigate();
  const pathname = useSesWalletStore((state) => state.location.pathname);
  const { generateMnemonic, createWallet, error, setError } = useSesWalletStore();

  const [mnemonic, setMnemonic] = useState('');
  const [verifyWords, setVerifyWords] = useState<string[]>(Array(12).fill(''));
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const step = useMemo(() => getStep(pathname), [pathname]);

  useEffect(() => {
    if (mnemonic) return;
    setError(null);
    void generateMnemonic().then(setMnemonic);
  }, [generateMnemonic, mnemonic, setError]);

  const words = mnemonic.split(' ').filter(Boolean);

  const handleCopy = () => {
    navigator.clipboard.writeText(mnemonic);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const goStep = (nextStep: Step) => {
    const path = nextStep === 'generate'
      ? '/create-wallet'
      : `/create-wallet/${nextStep}`;
    void navigate(path);
  };

  const handleVerify = () => {
    if (verifyWords.join(' ').trim() === mnemonic.trim()) {
      goStep('password');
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
      await navigate('/home');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full p-6">
      <button onClick={() => void navigate(-1)} className="text-white/50 text-sm mb-4 text-left">← 返回</button>
      <h2 className="text-xl font-bold mb-4 text-white">
        {step === 'generate' && '创建新钱包'}
        {step === 'backup' && '备份助记词'}
        {step === 'verify' && '验证助记词'}
        {step === 'password' && '设置密码'}
      </h2>

      {(step === 'generate' || step === 'backup') && (
        <div className="flex flex-col gap-4 flex-1">
          <p className="text-white/60 text-sm">
            {step === 'generate' ? '请安全保存以下助记词，它是恢复钱包的唯一方式。' : '请再次确认你已妥善备份：'}
          </p>

          <SecretCanvas text={mnemonic} type="mnemonic" />

          <button className="btn-secondary" onClick={handleCopy}>
            {copied ? '已复制 ✓' : '复制助记词'}
          </button>

          <div className="flex-1" />
          <div className="bg-yellow-500/20 border border-yellow-500/30 rounded-xl p-3 text-yellow-300 text-xs">
            ⚠️ 切勿截图或在线保存助记词。任何人获取助记词即可控制你的资产。
          </div>
          <button
            className="btn-primary mt-1"
            onClick={() => goStep(step === 'generate' ? 'backup' : 'verify')}
          >
            {step === 'generate' ? '我已安全保存' : '下一步：验证'}
          </button>
        </div>
      )}

      {step === 'verify' && (
        <div className="flex flex-col gap-4 flex-1">
          <p className="text-white/60 text-sm">请依次输入你的助记词以验证备份正确：</p>
          <MnemonicGrid
            wordCount={words.length || 12}
            words={verifyWords}
            onChange={(nextWords) => { setVerifyWords(nextWords); setError(null); }}
          />
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex-1" />
          <button className="btn-primary" onClick={handleVerify}>验证</button>
        </div>
      )}

      {step === 'password' && (
        <div className="flex flex-col gap-4 flex-1">
          <p className="text-white/60 text-sm">设置解锁密码（至少8位）：</p>
          <div>
            <label className="label">密码</label>
            <input
              type="password"
              className="input-field"
              placeholder="输入密码"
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
          <button className="btn-primary" onClick={handleCreate} disabled={loading}>
            {loading ? '创建中...' : '创建钱包'}
          </button>
        </div>
      )}
    </div>
  );
}
