import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWalletStore } from '../store/walletStore';
import { bgAPI } from '../utils/messaging';
import { shortenAddress, formatEther } from '../../shared/utils';
import { fetchOnChainHistory, mergeHistory } from '../utils/explorerApi';
import { isSidePanelSurface } from '../utils/surface';
import SurfaceToggleButton from '../components/SurfaceToggleButton';

interface TxRecord {
  hash: string;
  from: string;
  to: string;
  value: string;
  data?: string;
  status: 'pending' | 'confirmed' | 'failed';
  timestamp: number;
  chainId: number;
  type?: number;
  gasUsed?: string;
  gasLimit?: string;
  maxFeePerGas?: string;
  maxPriorityFeePerGas?: string;
  gasPrice?: string;
  effectiveGasPrice?: string;
  gasFeeWei?: string;
  failReason?: string;
}

// ── 交易详情弹窗 ──────────────────────────────────────────────────
function TxDetailModal({
  tx,
  networks,
  onClose,
}: {
  tx: TxRecord;
  networks: { chainId: number; name?: string; explorerUrl?: string; symbol?: string }[];
  onClose: () => void;
}) {
  const [hashCopied, setHashCopied] = useState(false);

  // 使用交易自身的 chainId 来解析浏览器地址，而不是当前网络
  const txNetwork = networks.find((n) => n.chainId === tx.chainId);
  const explorerUrl = txNetwork?.explorerUrl;
  const statusColor = (s: TxRecord['status']) =>
    s === 'confirmed' ? 'text-green-400' : s === 'failed' ? 'text-red-400' : 'text-yellow-400';
  const statusLabel = (s: TxRecord['status']) =>
    s === 'confirmed' ? '已确认' : s === 'failed' ? '失败' : '待确认';
  const statusBg = (s: TxRecord['status']) =>
    s === 'confirmed' ? 'bg-green-500/20' : s === 'failed' ? 'bg-red-500/20' : 'bg-yellow-500/20';
  const statusIcon = (s: TxRecord['status']) =>
    s === 'confirmed' ? '✓' : s === 'failed' ? '✕' : '⏳';

  const copyHash = () => {
    navigator.clipboard.writeText(tx.hash);
    setHashCopied(true);
    setTimeout(() => setHashCopied(false), 2000);
  };

  const txTypeLabel = tx.type === 2 ? 'EIP-1559 (type 2)' : tx.type === 0 ? '传统 (type 0)' : '—';

  const gweiStr = (wei: string) => (Number(wei) / 1e9).toFixed(4) + ' Gwei';

  const rows: { label: string; value: React.ReactNode }[] = [
    {
      label: '交易类型',
      value: (
        <span className={`text-xs px-2 py-0.5 rounded-full ${tx.type === 2 ? 'bg-indigo-500/20 text-indigo-300' : 'bg-white/10 text-white/60'}`}>
          {txTypeLabel}
        </span>
      ),
    },
    {
      label: '发送方',
      value: <span className="font-mono text-xs break-all">{tx.from}</span>,
    },
    {
      label: '接收方',
      value: <span className="font-mono text-xs break-all">{tx.to}</span>,
    },
    {
      label: '金额',
      value: <span className="font-semibold">{formatEther(tx.value)} {txNetwork?.symbol ?? 'ETH'}</span>,
    },
    ...(tx.gasFeeWei
      ? [{ label: 'Gas 费用', value: <span className="text-xs text-yellow-300">{formatEther(tx.gasFeeWei, 8)} {txNetwork?.symbol ?? 'ETH'}</span> }]
      : []),
    ...(tx.gasUsed
      ? [{ label: 'Gas 消耗', value: <span className="text-xs">{Number(tx.gasUsed).toLocaleString()} units</span> }]
      : []),
    ...(tx.gasLimit
      ? [{ label: 'Gas Limit', value: <span className="text-xs">{Number(tx.gasLimit).toLocaleString()} units</span> }]
      : []),
    ...(tx.effectiveGasPrice
      ? [{ label: '实际 Gas 单价', value: <span className="text-xs">{gweiStr(tx.effectiveGasPrice)}</span> }]
      : []),
    ...(tx.maxFeePerGas
      ? [{ label: 'Max Fee', value: <span className="text-xs">{gweiStr(tx.maxFeePerGas)}</span> }]
      : []),
    ...(tx.maxPriorityFeePerGas
      ? [{ label: 'Priority Fee', value: <span className="text-xs">{gweiStr(tx.maxPriorityFeePerGas)}</span> }]
      : []),
    ...(tx.gasPrice && tx.type !== 2
      ? [{ label: 'Gas Price', value: <span className="text-xs">{gweiStr(tx.gasPrice)}</span> }]
      : []),
    ...(tx.failReason
      ? [{ label: '失败原因', value: <span className="text-xs text-red-400">{tx.failReason}</span> }]
      : []),
    {
      label: '时间',
      value: <span className="text-xs">{new Date(tx.timestamp).toLocaleString('zh-CN')}</span>,
    },
    {
      label: 'Chain ID',
      value: (
        <span className="text-xs">
          {tx.chainId}
          {txNetwork ? <span className="text-white/40 ml-1">({txNetwork.name ?? ''})</span> : null}
        </span>
      ),
    },
    ...(tx.data && tx.data !== '0x'
      ? [
          {
            label: 'Input Data',
            value: (
              <span className="font-mono text-xs break-all opacity-60">
                {tx.data.slice(0, 42)}…
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      onClick={onClose}
    >
      {/* 背景遮罩 */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* 底部抽屉 */}
      <div
        className="relative w-full bg-[#141420] rounded-t-3xl p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 拖拽条 */}
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto -mt-2 mb-1" />

        {/* 状态徽标 */}
        <div className="flex items-center justify-between">
          <h3 className="text-white font-bold text-lg">交易详情</h3>
          <span
            className={`text-xs px-3 py-1 rounded-full font-medium flex items-center gap-1 ${statusBg(tx.status)} ${statusColor(tx.status)}`}
          >
            {statusIcon(tx.status)} {statusLabel(tx.status)}
          </span>
        </div>

        {/* 哈希 */}
        <div className="card flex flex-col gap-1">
          <span className="text-white/40 text-xs">交易哈希</span>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-white/80 break-all">{tx.hash}</span>
            <button
              onClick={copyHash}
              className="flex-shrink-0 text-white/40 hover:text-indigo-400 transition-colors text-sm"
            >
              {hashCopied ? '✓' : '⎘'}
            </button>
          </div>
        </div>

        {/* 详情行 */}
        <div className="card flex flex-col divide-y divide-white/10">
          {rows.map(({ label, value }) => (
            <div key={label} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="text-white/40 text-xs flex-shrink-0 w-20">{label}</span>
              <div className="text-white text-right flex-1">{value}</div>
            </div>
          ))}
        </div>

        {/* 操作 */}
        <div className="flex gap-2 mt-1">
          {explorerUrl && (
            <a
              href={`${explorerUrl}/tx/${tx.hash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 btn-secondary py-2 text-sm text-center"
            >
              在浏览器中查看 ↗
            </a>
          )}
          <button className="flex-1 btn-primary py-2 text-sm" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}

// ── 首页 ─────────────────────────────────────────────────────────────────
export default function Home() {
  const navigate = useNavigate();
  const sidePanel = isSidePanelSurface();
  const { accounts, selectedAddress, networks, selectedChainId, lock, switchAccount, switchNetwork } =
    useWalletStore();
  const [balance, setBalance] = useState('0');
  const [txHistory, setTxHistory] = useState<TxRecord[]>([]);
  const [showAccounts, setShowAccounts] = useState(false);
  const [showNetworks, setShowNetworks] = useState(false);
  const [addrCopied, setAddrCopied] = useState(false);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedTx, setSelectedTx] = useState<TxRecord | null>(null);

  const currentAccount = accounts.find((a) => a.address === selectedAddress) ?? accounts[0];
  const currentNetwork = networks.find((n) => n.chainId === selectedChainId);

  useEffect(() => {
    if (!currentAccount) return;
    loadBalance();
    loadHistory();
  }, [currentAccount?.address, selectedChainId]);

  const loadBalance = async () => {
    setBalanceLoading(true);
    try {
      const bal = await bgAPI.getBalance(currentAccount.address);
      setBalance(bal);
    } catch {
      setBalance('0');
    } finally {
      setBalanceLoading(false);
    }
  };

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const local = await bgAPI.getTransactionHistory();
      const localForAddr = local.filter(
        (t) => t.from.toLowerCase() === currentAccount.address.toLowerCase(),
      );

      if (currentNetwork?.explorerApiUrl) {
        try {
          const { key: etherscanKey } = await bgAPI.getEtherscanKey();
          const onChain = await fetchOnChainHistory(
            currentNetwork.explorerApiUrl,
            currentAccount.address,
            selectedChainId,
            etherscanKey,
          );
          setTxHistory(mergeHistory(onChain, localForAddr).slice(0, 50));
        } catch {
          setTxHistory(localForAddr.slice(0, 20));
        }
      } else {
        setTxHistory(localForAddr.slice(0, 20));
      }
    } catch {
      setTxHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const statusColor = (s: TxRecord['status']) =>
    s === 'confirmed' ? 'text-green-400' : s === 'failed' ? 'text-red-400' : 'text-yellow-400';
  const statusLabel = (s: TxRecord['status']) =>
    s === 'confirmed' ? '已确认' : s === 'failed' ? '失败' : '待确认';

  if (!currentAccount) return null;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* 头部 */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2 gap-2">
        <button
          onClick={() => setShowNetworks(!showNetworks)}
          className="flex items-center gap-1 bg-white/10 rounded-full px-3 py-1 text-xs text-white/80 hover:bg-white/20"
        >
          <span className="w-2 h-2 bg-green-400 rounded-full" />
          {currentNetwork?.name ?? 'Unknown'}
        </button>
        <button
          onClick={() => setShowAccounts(!showAccounts)}
          className="text-white/70 text-xs hover:text-white"
        >
          {currentAccount.name} ▾
        </button>
        <div className="ml-auto flex items-center gap-2">
          {!sidePanel && <SurfaceToggleButton compact className="h-7" />}
          <button onClick={() => navigate('/settings')} className="text-white/50 hover:text-white text-lg">
            ⚙️
          </button>
        </div>
      </div>

      {/* 网络下拉菜单 */}
      {showNetworks && (
        <div className="mx-4 mb-2 card z-10">
          {networks.map((n) => (
            <button
              key={n.chainId}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 hover:bg-white/10 ${n.chainId === selectedChainId ? 'text-indigo-400' : 'text-white/80'}`}
              onClick={() => { switchNetwork(n.chainId); setShowNetworks(false); }}
            >
              <span className={`w-2 h-2 rounded-full ${n.chainId === selectedChainId ? 'bg-indigo-400' : 'bg-white/30'}`} />
              {n.name}
            </button>
          ))}
          <button
            className="w-full text-center text-indigo-400 text-xs mt-2 hover:text-indigo-300"
            onClick={() => { setShowNetworks(false); navigate('/add-network'); }}
          >
            + 添加网络
          </button>
        </div>
      )}

      {/* 账户下拉菜单 */}
      {showAccounts && (
        <div className="mx-4 mb-2 card z-10">
          {accounts.map((a) => (
            <button
              key={a.address}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm flex flex-col hover:bg-white/10 ${a.address === selectedAddress ? 'text-indigo-400' : 'text-white/80'}`}
              onClick={() => { switchAccount(a.address); setShowAccounts(false); }}
            >
              <span className="font-medium">{a.name}</span>
              <span className="text-white/40 text-xs font-mono">{shortenAddress(a.address)}</span>
            </button>
          ))}
          <div className="border-t border-white/10 mt-2 pt-2">
            <button
              className="w-full text-indigo-400 text-xs hover:text-indigo-300"
              onClick={() => { setShowAccounts(false); navigate('/accounts'); }}
            >
              管理账户
            </button>
          </div>
        </div>
      )}

      {/* 余额卡片 */}
      <div className="mx-4 mt-2 card text-center">
        <button
          className="flex items-center justify-center gap-1.5 mx-auto mb-1 group"
          onClick={() => {
            navigator.clipboard.writeText(currentAccount.address);
            setAddrCopied(true);
            setTimeout(() => setAddrCopied(false), 2000);
          }}
        >
          <span className="text-white/40 text-xs group-hover:text-white/70 transition-colors">
            {shortenAddress(currentAccount.address)}
          </span>
          <span className="text-white/30 text-xs group-hover:text-indigo-400 transition-colors">
            {addrCopied ? '✓' : '⎘'}
          </span>
        </button>
        <div className="flex items-center justify-center gap-2">
          <p className="text-4xl font-bold text-white">
            {formatEther(balance)}{' '}
            <span className="text-xl text-white/60">{currentNetwork?.symbol ?? 'ETH'}</span>
          </p>
          <button
            onClick={loadBalance}
            disabled={balanceLoading}
            className="text-white/30 hover:text-white/70 transition-colors text-sm mt-1"
            title="刷新余额"
          >
            {balanceLoading ? '⟳' : '↻'}
          </button>
        </div>
      </div>

      {/* 操作 */}
      {sidePanel ? (
        <div className="grid grid-cols-2 gap-2 mx-4 mt-4">
          <button className="card text-left hover:bg-white/10 transition-colors" onClick={() => navigate('/send')}>
            <p className="text-white font-medium text-sm">发送</p>
            <p className="text-white/40 text-[11px]">转账 / 代币</p>
          </button>
          <button className="card text-left hover:bg-white/10 transition-colors" onClick={() => navigate('/receive')}>
            <p className="text-white font-medium text-sm">接收</p>
            <p className="text-white/40 text-[11px]">二维码 / 地址</p>
          </button>
          <button className="card text-left hover:bg-white/10 transition-colors" onClick={() => navigate('/accounts')}>
            <p className="text-white font-medium text-sm">账户</p>
            <p className="text-white/40 text-[11px]">切换 / 导入</p>
          </button>
          <button className="card text-left hover:bg-white/10 transition-colors" onClick={() => navigate('/settings')}>
            <p className="text-white font-medium text-sm">设置</p>
            <p className="text-white/40 text-[11px]">网络 / RPC</p>
          </button>
        </div>
      ) : (
        <div className="flex gap-3 mx-4 mt-4">
          <button className="flex-1 btn-primary py-2 text-sm" onClick={() => navigate('/send')}>
            发送
          </button>
          <button className="flex-1 btn-secondary py-2 text-sm" onClick={() => navigate('/receive')}>
            接收
          </button>
        </div>
      )}

      {/* 交易历史 */}
      <div className="flex-1 min-h-0 overflow-y-auto mx-4 mt-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-white/60 text-xs uppercase tracking-wider">近期交易</h3>
          <button
            onClick={loadHistory}
            disabled={historyLoading}
            className="text-white/30 hover:text-white/60 transition-colors text-sm"
            title="刷新交易记录"
          >
            {historyLoading ? '⟳' : '↻'}
          </button>
        </div>
        {historyLoading && txHistory.length === 0 ? (
          <div className="text-center text-white/30 text-sm mt-8">加载中…</div>
        ) : txHistory.length === 0 ? (
          <div className="text-center text-white/30 text-sm mt-8">暂无交易记录</div>
        ) : (
          <div className="flex flex-col gap-2">
            {txHistory.slice(0, sidePanel ? 8 : 20).map((tx) => {
              const isSend = tx.from.toLowerCase() === currentAccount.address.toLowerCase();
              return (
              <button
                key={tx.hash}
                className="card flex items-center justify-between hover:bg-white/10 transition-colors w-full text-left py-3"
                onClick={() => setSelectedTx(tx)}
              >
                <div className="flex items-center gap-2">
                  <span className={`text-base ${isSend ? 'text-red-400' : 'text-green-400'}`}>
                    {isSend ? '↑' : '↓'}
                  </span>
                  <div>
                    <p className="text-white text-sm font-mono">
                      {shortenAddress(isSend ? tx.to : tx.from)}
                    </p>
                    <p className="text-white/40 text-xs">
                      {new Date(tx.timestamp).toLocaleDateString('zh-CN')}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm ${isSend ? 'text-white' : 'text-green-400'}`}>
                    {isSend ? '-' : '+'}{formatEther(tx.value)} {networks.find((n) => n.chainId === tx.chainId)?.symbol ?? 'ETH'}
                  </p>
                  <p className={`text-xs ${statusColor(tx.status)}`}>{statusLabel(tx.status)}</p>
                </div>
              </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 锁定 */}
      {!sidePanel && (
        <div className="mx-4 my-4">
          <button
            className="w-full text-white/30 text-xs hover:text-white/60 transition-colors"
            onClick={() => lock()}
          >
            锁定钱包
          </button>
        </div>
      )}

      {/* 交易详情弹窗 */}
      {selectedTx && (
        <TxDetailModal
          tx={selectedTx}
          networks={networks}
          onClose={() => setSelectedTx(null)}
        />
      )}
    </div>
  );
}
