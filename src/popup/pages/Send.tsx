import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { formatEther as ethersFormatEther } from 'ethers';
import { useWalletStore } from '../store/walletStore';
import { bgAPI } from '../utils/messaging';
import { isValidAddress, formatEther, parseEther, shortenAddress, shortenTokenLabel } from '../../shared/utils';
import { ERC20_TRANSFER_ABI } from '../../shared/constants';
import type { TxParams, TxRecord, Account } from '../../shared/types';

type SpeedPreset = 'slow' | 'normal' | 'fast' | 'custom';

const SPEED_LABELS: Record<SpeedPreset, string> = {
  slow: '🐢 慢',
  normal: '🚶 普通',
  fast: '🚀 快',
  custom: '✏️ 自定义',
};

function calcPresetFees(baseFeeGwei: number, networkPriorityGwei: number): Record<SpeedPreset, { maxFee: number; priority: number }> {
  // 将网络建议的 priority fee 作为下限，不同链的最低值差异很大
  // （Ethereum 约 1.5 Gwei，Polygon 约 30 Gwei，BSC 约 1 Gwei）
  const p = Math.max(networkPriorityGwei, 1.5);
  return {
    slow:   { priority: p * 0.8,  maxFee: baseFeeGwei * 1.2 + p * 0.8 },
    normal: { priority: p,         maxFee: baseFeeGwei * 2   + p },
    fast:   { priority: p * 2,     maxFee: baseFeeGwei * 2   + p * 2 },
    custom: { priority: p,         maxFee: baseFeeGwei * 2   + p },
  };
}

function gweiToWei(gwei: number): bigint {
  return BigInt(Math.round(gwei * 1e9));
}

// ── 地址选择弹窗 ───────────────────────────────────────────────────────
function AddressPickerModal({
  currentAddress,
  accounts,
  recentAddresses,
  onSelect,
  onClose,
}: {
  currentAddress: string;
  accounts: Account[];
  recentAddresses: { address: string; label: string; ts: number }[];
  onSelect: (address: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const lower = search.toLowerCase();

  const otherAccounts = accounts.filter(
    (a) => a.address.toLowerCase() !== currentAddress.toLowerCase(),
  );

  const filteredAccounts = lower
    ? otherAccounts.filter(
        (a) => a.name.toLowerCase().includes(lower) || a.address.toLowerCase().includes(lower),
      )
    : otherAccounts;

  const filteredRecent = lower
    ? recentAddresses.filter(
        (r) => r.label.toLowerCase().includes(lower) || r.address.toLowerCase().includes(lower),
      )
    : recentAddresses;

  const pick = (addr: string) => { onSelect(addr); onClose(); };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative w-full bg-[#141420] rounded-t-3xl flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mt-4 mb-3" />
        <div className="px-5 pb-3">
          <h3 className="text-white font-bold text-base mb-3">选择收款地址</h3>
          <input
            className="input-field text-sm"
            placeholder="搜索名称或地址…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
        </div>

        <div className="overflow-y-auto flex-1 px-5 pb-6 flex flex-col gap-4">
          {/* 我的其他账户 */}
          {filteredAccounts.length > 0 && (
            <div>
              <p className="text-white/40 text-xs uppercase tracking-wider mb-2">我的账户</p>
              <div className="flex flex-col gap-1">
                {filteredAccounts.map((a) => (
                  <button
                    key={a.address}
                    className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/10 transition-colors text-left w-full"
                    onClick={() => pick(a.address)}
                  >
                    <div className="w-8 h-8 rounded-full bg-indigo-500/30 flex items-center justify-center text-indigo-300 text-sm font-bold flex-shrink-0">
                      {a.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm font-medium">{a.name}</p>
                      <p className="text-white/40 text-xs font-mono truncate">{a.address}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 最近地址 */}
          {filteredRecent.length > 0 && (
            <div>
              <p className="text-white/40 text-xs uppercase tracking-wider mb-2">最近 3 天</p>
              <div className="flex flex-col gap-1">
                {filteredRecent.map((r) => (
                  <button
                    key={r.address}
                    className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/10 transition-colors text-left w-full"
                    onClick={() => pick(r.address)}
                  >
                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/40 text-base flex-shrink-0">
                      ↑
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white/70 text-xs font-mono truncate">{r.address}</p>
                      <p className="text-white/30 text-xs">
                        {new Date(r.ts).toLocaleDateString('zh-CN')}
                      </p>
                    </div>
                    <span className="text-white/30 text-xs flex-shrink-0">{shortenAddress(r.address)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredAccounts.length === 0 && filteredRecent.length === 0 && (
            <p className="text-white/30 text-sm text-center mt-6">暂无匹配地址</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Gas 弹窗 ──────────────────────────────────────────────────────────────────
function GasModal({
  baseFeeGwei,
  networkPriorityGwei,
  speed,
  customMaxFee,
  customPriority,
  estimatedGas,
  symbol,
  onSpeedChange,
  onCustomMaxFeeChange,
  onCustomPriorityChange,
  onClose,
}: {
  baseFeeGwei: number;
  networkPriorityGwei: number;
  speed: SpeedPreset;
  customMaxFee: string;
  customPriority: string;
  estimatedGas: string;
  symbol: string;
  onSpeedChange: (s: SpeedPreset) => void;
  onCustomMaxFeeChange: (v: string) => void;
  onCustomPriorityChange: (v: string) => void;
  onClose: () => void;
}) {
  const presets = calcPresetFees(baseFeeGwei, networkPriorityGwei);
  const effectivePriority = speed === 'custom' ? Number(customPriority) || presets.normal.priority : presets[speed].priority;
  const effectiveMaxFee   = speed === 'custom' ? Number(customMaxFee)   || presets.normal.maxFee   : presets[speed].maxFee;
  const gasUnits = Number(estimatedGas) || 21000;
  const estimatedFeeWei = BigInt(Math.round(effectiveMaxFee * 1e9)) * BigInt(gasUnits);
  const estimatedFeeEth = formatEther(estimatedFeeWei, 6);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative w-full bg-[#141420] rounded-t-3xl p-6 flex flex-col gap-4 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto -mt-2 mb-1" />
        <h3 className="text-white font-bold text-lg">Gas 费用设置</h3>

        {/* 基础费用信息 */}
        <div className="flex justify-between text-xs text-white/40 px-1">
          <span>当前 Base Fee</span>
          <span>{baseFeeGwei.toFixed(4)} Gwei</span>
        </div>

        {/* 速度选项卡 */}
        <div className="grid grid-cols-4 gap-1">
          {(['slow', 'normal', 'fast', 'custom'] as SpeedPreset[]).map((s) => (
            <button
              key={s}
              className={`py-2 rounded-xl text-xs font-medium transition-colors ${speed === s ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/50 hover:bg-white/20'}`}
              onClick={() => onSpeedChange(s)}
            >
              {SPEED_LABELS[s]}
            </button>
          ))}
        </div>

        {/* 预设详情 */}
        {speed !== 'custom' && (
          <div className="card flex flex-col gap-2 text-xs">
            <div className="flex justify-between text-white/60">
              <span>Max Fee Per Gas</span>
              <span className="font-mono">{presets[speed].maxFee.toFixed(4)} Gwei</span>
            </div>
            <div className="flex justify-between text-white/60">
              <span>Priority Fee (矿工小费)</span>
              <span className="font-mono">{presets[speed].priority.toFixed(4)} Gwei</span>
            </div>
            <div className="border-t border-white/10 pt-2 flex justify-between text-white/40">
              <span>预计等待</span>
              <span>{speed === 'slow' ? '1–5 分钟' : speed === 'normal' ? '15–30 秒' : '~15 秒'}</span>
            </div>
          </div>
        )}

        {/* 自定义输入 */}
        {speed === 'custom' && (
          <div className="card flex flex-col gap-3">
            <div>
              <label className="label text-xs">Max Fee Per Gas (Gwei)</label>
              <input
                className="input-field text-sm"
                type="number" min="0" step="0.001"
                placeholder={presets.normal.maxFee.toFixed(4)}
                value={customMaxFee}
                onChange={(e) => onCustomMaxFeeChange(e.target.value)}
              />
              <p className="text-white/30 text-xs mt-1">最高愿意支付的单价，超出部分退回</p>
            </div>
            <div>
              <label className="label text-xs">Priority Fee Per Gas (Gwei)</label>
              <input
                className="input-field text-sm"
                type="number" min="0" step="0.001"
                placeholder={presets.normal.priority.toFixed(4)}
                value={customPriority}
                onChange={(e) => onCustomPriorityChange(e.target.value)}
              />
              <p className="text-white/30 text-xs mt-1">矿工小费，影响打包优先级</p>
            </div>
          </div>
        )}

        {/* 费用计算说明 */}
        <p className="text-white/25 text-xs px-1">
          实际支付 = min(maxFee, baseFee + priority) × gasUsed，多余退回。
        </p>

        {/* 预估手续费 */}
        <div className="flex justify-between text-sm px-1">
          <span className="text-white/50">预估手续费</span>
            <span className="text-white font-medium">
              ≈ {estimatedFeeEth} <span title={symbol}>{shortenTokenLabel(symbol, 8)}</span>
            </span>
        </div>

        <button className="btn-primary py-3 text-sm" onClick={onClose}>
          确认
        </button>
      </div>
    </div>
  );
}

// ── 发送页 ──────────────────────────────────────────────────────────────────
export default function Send() {
  const navigate = useNavigate();
  const location = useLocation();
  const { selectedAddress, accounts, networks, selectedChainId } = useWalletStore();
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [tokenAddress, setTokenAddress] = useState('');
  const [tokenLabel, setTokenLabel] = useState('');
  const [isToken, setIsToken] = useState(false);
  const [rawFeeData, setRawFeeData] = useState<{ maxFeePerGas: string; maxPriorityFeePerGas: string; gasPrice: string } | null>(null);
  const [estimatedGas, setEstimatedGas] = useState('21000');
  const [speed, setSpeed] = useState<SpeedPreset>('normal');
  const [customMaxFee, setCustomMaxFee] = useState('');
  const [customPriority, setCustomPriority] = useState('');
  const [showGasModal, setShowGasModal] = useState(false);
  const [showAddrPicker, setShowAddrPicker] = useState(false);
  const [recentAddresses, setRecentAddresses] = useState<{ address: string; label: string; ts: number }[]>([]);
  const [balance, setBalance] = useState('0');
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState('');
  const [error, setError] = useState('');
  const appliedRouteRef = useRef<string>('');

  const currentNetwork = networks.find((n) => n.chainId === selectedChainId);
  const symbol = currentNetwork?.symbol ?? 'ETH';

  useEffect(() => {
    if (appliedRouteRef.current === location.search) return;
    appliedRouteRef.current = location.search;

    const params = new URLSearchParams(location.search);
    const chainIdParam = Number(params.get('chainId'));
    const nextTokenAddress = params.get('tokenAddress');
    const nextTokenLabel = params.get('tokenSymbol') || params.get('tokenName') || '';

    if (Number.isFinite(chainIdParam) && chainIdParam > 0 && chainIdParam !== selectedChainId) {
      void bgAPI.switchNetwork(chainIdParam);
    }

    if (nextTokenAddress) {
      setIsToken(true);
      setTokenAddress(nextTokenAddress);
      setTokenLabel(nextTokenLabel);
    } else {
      setIsToken(false);
      setTokenAddress('');
      setTokenLabel('');
    }
  }, [location.search, selectedChainId]);

  const baseFeeGwei = rawFeeData
    ? Math.max((Number(rawFeeData.maxFeePerGas) - Number(rawFeeData.maxPriorityFeePerGas)) / 1e9, 1)
    : 10;
  const networkPriorityGwei = rawFeeData ? Number(rawFeeData.maxPriorityFeePerGas) / 1e9 : 1.5;

  const presets = calcPresetFees(baseFeeGwei, networkPriorityGwei);
  const effectivePriority = speed === 'custom' ? Number(customPriority) || presets.normal.priority : presets[speed].priority;
  const effectiveMaxFee   = speed === 'custom' ? Number(customMaxFee)   || presets.normal.maxFee   : presets[speed].maxFee;

  const gasUnits = Number(estimatedGas) || 21000;
  const estimatedFeeWei = BigInt(Math.round(effectiveMaxFee * 1e9)) * BigInt(gasUnits);
  const estimatedFeeEth = formatEther(estimatedFeeWei, 6);

  useEffect(() => {
    if (!selectedAddress) return;
    bgAPI.getBalance(selectedAddress)
      .then(setBalance)
      .catch(() => {});
  }, [selectedAddress, selectedChainId]);

  useEffect(() => {
    bgAPI.getGasPrice()
      .then((data) => {
        setRawFeeData(data as any);
        if (data) {
          const d = data as any;
          const base = Math.max((Number(d.maxFeePerGas) - Number(d.maxPriorityFeePerGas)) / 1e9, 1);
          const netPriority = Number(d.maxPriorityFeePerGas) / 1e9;
          const p = calcPresetFees(base, netPriority);
          setCustomMaxFee(p.normal.maxFee.toFixed(4));
          setCustomPriority(p.normal.priority.toFixed(4));
        }
      })
      .catch(() => {});
  }, [selectedChainId]);

  // 从交易历史加载最近地址（最近 3 天，且由当前账户发出）
  useEffect(() => {
    if (!selectedAddress) return;
    bgAPI.getTransactionHistory().then((history) => {
      const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
      const seen = new Set<string>();
      const recent: { address: string; label: string; ts: number }[] = [];
      for (const tx of history) {
        if (tx.timestamp < cutoff) continue;
        if (tx.from.toLowerCase() !== selectedAddress.toLowerCase()) continue;
        if (!tx.to) continue;
        const addr = tx.to.toLowerCase();
        // 排除自己的账户
        if (accounts.some((a) => a.address.toLowerCase() === addr)) continue;
        if (seen.has(addr)) continue;
        seen.add(addr);
        recent.push({ address: tx.to, label: tx.to, ts: tx.timestamp });
        if (recent.length >= 10) break;
      }
      setRecentAddresses(recent);
    }).catch(() => {});
  }, [selectedAddress]);

  useEffect(() => {
    if (!isValidAddress(to) || !amount || !selectedAddress) return;
    const timer = setTimeout(async () => {
      try {
        let params: TxParams;
        if (isToken && isValidAddress(tokenAddress)) {
          // 后台接口里没有 wallet_buildERC20Transfer，所以改为本地构造
          const { ethers } = await import('ethers');
          const iface = new ethers.Interface(ERC20_TRANSFER_ABI);
          const data = iface.encodeFunctionData('transfer', [to, parseEther(amount)]);
          params = { from: selectedAddress, to: tokenAddress, value: '0', data };
        } else {
          params = { from: selectedAddress, to, value: parseEther(amount).toString() };
        }
        const gas = await bgAPI.estimateGas(params);
        setEstimatedGas(gas);
      } catch { /* 保留上一次预估结果 */ }
    }, 500);
    return () => clearTimeout(timer);
  }, [to, amount, isToken, tokenAddress]);

  const handleMax = () => {
    if (isToken) return;
    const bal = BigInt(balance);
    const fee = estimatedFeeWei;
    const max = bal > fee ? bal - fee : BigInt(0);
    setAmount(ethersFormatEther(max));
  };

  const handleSend = async () => {
    setError('');
    if (!isValidAddress(to)) { setError('无效的收款地址'); return; }
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) { setError('请输入有效金额'); return; }
    if (speed === 'custom') {
      if (!customMaxFee || Number(customMaxFee) <= 0) { setError('请在 Gas 设置中输入有效的 Max Fee'); return; }
      if (Number(customMaxFee) < Number(customPriority)) { setError('Max Fee 必须 ≥ Priority Fee'); return; }
    }
    if (!selectedAddress) return;

    // 余额校验：转账金额 + gas 费用不能超过余额
    if (!isToken) {
      try {
        const sendWei = parseEther(amount);
        const total = sendWei + estimatedFeeWei;
        if (total > BigInt(balance)) {
          const shortfall = total - BigInt(balance);
          setError(`余额不足，还差约 ${ethersFormatEther(shortfall)} ${symbol}（含 Gas 费用）`);
          return;
        }
      } catch { /* 金额解析失败时跳过，后台会报错 */ }
    }

    setLoading(true);
    try {
      const maxFeeWei = gweiToWei(effectiveMaxFee).toString();
      const priorityWei = gweiToWei(effectivePriority).toString();
      let txParams: TxParams;
      if (isToken && isValidAddress(tokenAddress)) {
        const { ethers } = await import('ethers');
        const iface = new ethers.Interface(ERC20_TRANSFER_ABI);
        const data = iface.encodeFunctionData('transfer', [to, parseEther(amount)]);
        txParams = { from: selectedAddress, to: tokenAddress, value: '0', data, maxFeePerGas: maxFeeWei, maxPriorityFeePerGas: priorityWei };
      } else {
        txParams = { from: selectedAddress, to, value: parseEther(amount).toString(), maxFeePerGas: maxFeeWei, maxPriorityFeePerGas: priorityWei };
      }
      const hash = await bgAPI.sendTransaction(txParams);
      setTxHash(hash);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (txHash) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 gap-6">
        <div className="text-6xl">✅</div>
        <h2 className="text-xl font-bold text-white">交易已广播</h2>
        <p className="text-white/50 text-xs font-mono text-center break-all">{txHash}</p>
        {currentNetwork?.explorerUrl && (
          <a href={`${currentNetwork.explorerUrl}/tx/${txHash}`} target="_blank" rel="noopener noreferrer"
            className="text-indigo-400 text-sm hover:text-indigo-300">
            在区块链浏览器查看 →
          </a>
        )}
        <button className="btn-primary" onClick={() => navigate('/home')}>返回主页</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-6">
      <button onClick={() => navigate(-1)} className="text-white/50 text-sm mb-6 text-left">← 返回</button>
      <h2 className="text-xl font-bold mb-6 text-white">发送</h2>

      <div className="flex flex-col gap-4 flex-1">
        {/* 代币切换 */}
        <div className="flex gap-2">
          <button
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${!isToken ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60'}`}
          onClick={() => setIsToken(false)}
        >
          <span title={symbol} className="truncate max-w-[8rem] inline-block align-bottom">
            {shortenTokenLabel(symbol, 8)}
          </span>
        </button>
        <button
          className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${isToken ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60'}`}
          onClick={() => setIsToken(true)}
        >
          <span
            className="truncate max-w-[10rem] inline-block align-bottom"
            title={tokenLabel || 'ERC-20 代币'}
          >
            {shortenTokenLabel(tokenLabel || 'ERC-20 代币', 10)}
          </span>
        </button>
      </div>

        {isToken && (
          <div>
            <label className="label">代币合约地址</label>
            <input className="input-field font-mono text-sm" placeholder="0x..." value={tokenAddress}
              onChange={(e) => setTokenAddress(e.target.value.trim())} />
          </div>
        )}

        <div>
          <label className="label">收款地址</label>
          <div className="relative">
            <input className="input-field font-mono text-sm pr-10" placeholder="0x..." value={to}
              onChange={(e) => { setTo(e.target.value.trim()); setError(''); }} />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 hover:text-indigo-400 transition-colors text-lg leading-none"
              onClick={() => setShowAddrPicker(true)}
              title="从地址本选择"
            >
              ⊕
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="label mb-0">金额</label>
            {!isToken && (
              <button
                type="button"
                className="text-indigo-400 text-xs hover:text-indigo-300 transition-colors"
                onClick={handleMax}
              >
                MAX
              </button>
            )}
          </div>
          <input className="input-field" placeholder="0.0" type="number" min="0" step="any"
            value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>

        {/* 燃料费行 */}
        <button
          className="card flex items-center justify-between hover:bg-white/10 transition-colors w-full text-left"
          onClick={() => setShowGasModal(true)}
        >
          <div className="flex items-center gap-2">
            <span className="text-white/50 text-xs">Gas 费用</span>
            <span className="text-xs bg-white/10 text-white/70 rounded-full px-2 py-0.5">{SPEED_LABELS[speed]}</span>
          </div>
          <div className="text-right">
            <span className="text-white text-xs">
              ≈ {estimatedFeeEth} <span title={symbol}>{shortenTokenLabel(symbol, 8)}</span>
            </span>
            <span className="text-white/30 text-xs ml-1">›</span>
          </div>
        </button>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <div className="flex-1" />
        <button className="btn-primary" onClick={handleSend} disabled={loading}>
          {loading ? '发送中...' : '确认发送'}
        </button>
      </div>

      {showAddrPicker && (
        <AddressPickerModal
          currentAddress={selectedAddress ?? ''}
          accounts={accounts}
          recentAddresses={recentAddresses}
          onSelect={(addr) => { setTo(addr); setError(''); }}
          onClose={() => setShowAddrPicker(false)}
        />
      )}

      {showGasModal && (
        <GasModal
          baseFeeGwei={baseFeeGwei}
          networkPriorityGwei={networkPriorityGwei}
          speed={speed}
          customMaxFee={customMaxFee}
          customPriority={customPriority}
          estimatedGas={estimatedGas}
          symbol={symbol}
          onSpeedChange={setSpeed}
          onCustomMaxFeeChange={setCustomMaxFee}
          onCustomPriorityChange={setCustomPriority}
          onClose={() => setShowGasModal(false)}
        />
      )}
    </div>
  );
}
