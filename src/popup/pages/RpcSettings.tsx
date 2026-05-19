import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bgAPI } from '../utils/messaging';

export default function RpcSettings() {
  const navigate = useNavigate();
  const [alchemyKey, setAlchemyKey] = useState('');
  const [alchemySaved, setAlchemySaved] = useState('');
  const [alchemyLoading, setAlchemyLoading] = useState(false);
  const [alchemyStatus, setAlchemyStatus] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');

  const [etherscanKey, setEtherscanKey] = useState('');
  const [etherscanSaved, setEtherscanSaved] = useState('');
  const [etherscanLoading, setEtherscanLoading] = useState(false);
  const [etherscanStatus, setEtherscanStatus] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');

  useEffect(() => {
    bgAPI.getAlchemyKey().then((r) => {
      const k = typeof r === 'string' ? r : (r as any)?.key;
      if (k) { setAlchemyKey(k); setAlchemySaved(k); }
    });
    bgAPI.getEtherscanKey().then((r) => {
      if (r?.key) { setEtherscanKey(r.key); setEtherscanSaved(r.key); }
    });
  }, []);

  // ── Alchemy 节点配置 ──
  const handleAlchemyTest = async () => {
    if (!alchemyKey.trim()) return;
    setAlchemyStatus('testing');
    try {
      const url = `https://eth-mainnet.g.alchemy.com/v2/${alchemyKey.trim()}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }),
      });
      const data = await res.json();
      setAlchemyStatus(data.result ? 'ok' : 'fail');
    } catch { setAlchemyStatus('fail'); }
  };

  const handleAlchemySave = async () => {
    setAlchemyLoading(true);
    try {
      if (alchemyKey.trim()) await bgAPI.setAlchemyKey(alchemyKey.trim());
      else await bgAPI.clearAlchemyKey();
      setAlchemySaved(alchemyKey.trim());
      setAlchemyStatus('idle');
    } finally { setAlchemyLoading(false); }
  };

  const handleAlchemyClear = async () => {
    setAlchemyKey(''); setAlchemySaved(''); setAlchemyStatus('idle');
    await bgAPI.clearAlchemyKey();
  };

  // ── Etherscan API 配置 ──
  const handleEtherscanTest = async () => {
    if (!etherscanKey.trim()) return;
    setEtherscanStatus('testing');
    try {
      const url = `https://api.etherscan.io/v2/api?chainid=1&module=proxy&action=eth_blockNumber&apikey=${etherscanKey.trim()}`;
      const res = await fetch(url);
      const data = await res.json();
      setEtherscanStatus(data.result && data.result !== '0x' ? 'ok' : 'fail');
    } catch { setEtherscanStatus('fail'); }
  };

  const handleEtherscanSave = async () => {
    setEtherscanLoading(true);
    try {
      if (etherscanKey.trim()) await bgAPI.setEtherscanKey(etherscanKey.trim());
      else await bgAPI.clearEtherscanKey();
      setEtherscanSaved(etherscanKey.trim());
      setEtherscanStatus('idle');
    } finally { setEtherscanLoading(false); }
  };

  const handleEtherscanClear = async () => {
    setEtherscanKey(''); setEtherscanSaved(''); setEtherscanStatus('idle');
    await bgAPI.clearEtherscanKey();
  };

  const statusNode = (s: 'idle' | 'testing' | 'ok' | 'fail') => {
    if (s === 'ok') return <p className="text-green-400 text-sm">✓ 连接成功</p>;
    if (s === 'fail') return <p className="text-red-400 text-sm">✕ 连接失败，请检查 Key</p>;
    if (s === 'testing') return <p className="text-white/50 text-sm">测试中...</p>;
    return null;
  };

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <button onClick={() => navigate(-1)} className="text-white/50 text-sm mb-4 text-left">← 返回</button>
      <h2 className="text-xl font-bold mb-1 text-white">RPC 节点配置</h2>
      <p className="text-white/50 text-sm mb-6">配置 API Key 获得更快、更准确的链上数据</p>

      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
      {/* Alchemy 配置 */}
      <div className="card flex flex-col gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-500/20 rounded-xl flex items-center justify-center text-xl">⚗️</div>
          <div>
            <p className="text-white font-semibold">Alchemy</p>
            <p className="text-white/40 text-xs">RPC 节点 · 免费 3亿次/月 · 多链</p>
          </div>
          {alchemySaved && (
            <span className="ml-auto text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full">已启用</span>
          )}
        </div>
        <div>
          <label className="label">API Key</label>
          <input className="input-field font-mono text-sm" placeholder="粘贴 Alchemy API Key"
            value={alchemyKey} onChange={(e) => { setAlchemyKey(e.target.value); setAlchemyStatus('idle'); }} />
        </div>
        {statusNode(alchemyStatus)}
        <div className="flex gap-2">
          <button className="flex-1 btn-secondary py-2 text-sm" onClick={handleAlchemyTest}
            disabled={!alchemyKey.trim() || alchemyStatus === 'testing'}>测试连接</button>
          <button className="flex-1 btn-primary py-2 text-sm" onClick={handleAlchemySave}
            disabled={alchemyLoading}>{alchemyLoading ? '保存中...' : '保存'}</button>
        </div>
        {alchemySaved && (
          <button className="text-red-400 text-xs text-center hover:text-red-300" onClick={handleAlchemyClear}>
            清除，恢复公共节点
          </button>
        )}
      </div>

      {/* Etherscan 配置 */}
      <div className="card flex flex-col gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center text-xl">🔍</div>
          <div>
            <p className="text-white font-semibold">Etherscan</p>
            <p className="text-white/40 text-xs">交易历史查询 · 免费 · 覆盖 ETH/BSC/Polygon/Arbitrum</p>
          </div>
          {etherscanSaved && (
            <span className="ml-auto text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full">已启用</span>
          )}
        </div>
        <div>
          <label className="label">API Key</label>
          <input className="input-field font-mono text-sm" placeholder="粘贴 Etherscan API Key"
            value={etherscanKey} onChange={(e) => { setEtherscanKey(e.target.value); setEtherscanStatus('idle'); }} />
        </div>
        {statusNode(etherscanStatus)}
        <div className="flex gap-2">
          <button className="flex-1 btn-secondary py-2 text-sm" onClick={handleEtherscanTest}
            disabled={!etherscanKey.trim() || etherscanStatus === 'testing'}>测试连接</button>
          <button className="flex-1 btn-primary py-2 text-sm" onClick={handleEtherscanSave}
            disabled={etherscanLoading}>{etherscanLoading ? '保存中...' : '保存'}</button>
        </div>
        {etherscanSaved && (
          <button className="text-red-400 text-xs text-center hover:text-red-300" onClick={handleEtherscanClear}>
            清除
          </button>
        )}
        <div className="border-t border-white/10 pt-3 flex flex-col gap-2">
          <p className="text-white/50 text-xs font-medium">如何获取 Etherscan API Key？</p>
          {['访问 etherscan.io，注册免费账户', '进入 My Profile → API Keys', '点击 Add，创建一个 Key', '复制粘贴到上方'].map((s, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="w-4 h-4 rounded-full bg-blue-500/30 text-blue-300 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
              <p className="text-white/50 text-xs">{s}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 当前状态 */}
      <div className="card">
        <p className="text-white/60 text-xs mb-3">当前状态</p>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${alchemySaved ? 'bg-green-400' : 'bg-yellow-400'}`} />
            <p className="text-white/70 text-xs">
              RPC：{alchemySaved ? 'Alchemy（主） + 公共节点（备）' : '公共节点轮询'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${etherscanSaved ? 'bg-green-400' : 'bg-red-400'}`} />
            <p className="text-white/70 text-xs">
              交易历史：{etherscanSaved ? 'Etherscan API（已配置）' : '未配置，历史查询可能失败'}
            </p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
