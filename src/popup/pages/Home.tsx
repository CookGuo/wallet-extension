import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWalletStore } from '../store/walletStore';
import { bgAPI } from '../utils/messaging';
import { fetchOnChainHistory, mergeHistory } from '../utils/explorerApi';
import { type NativeAsset, type PortfolioAsset, type TokenAsset } from '../utils/portfolio';
import { fetchMergedPortfolioAssets } from '../utils/portfolioCache';
import { fetchNativeUsdPrice, formatUsdFromWei } from '../utils/price';
import { isSidePanelSurface } from '../utils/surface';
import SurfaceToggleButton from '../components/SurfaceToggleButton';
import { formatEther, formatNativeBalanceDisplay, shortenAddress, shortenTokenLabel } from '../../shared/utils';
import type { Network, TxRecord } from '../../shared/types';

type HomeTab = 'assets' | 'history' | 'auth';

type HistoryItem = TxRecord & {
  networkName?: string;
  symbol?: string;
  explorerUrl?: string;
};

function TabButton({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-2xl px-3 py-2 text-sm font-medium border transition-colors ${
        active
          ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200'
          : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
      }`}
    >
      {label}
      {typeof count === 'number' ? <span className="ml-1 text-[11px] opacity-70">{count}</span> : null}
    </button>
  );
}

function NetworkBadge({
  chainId,
  label,
}: {
  chainId: number;
  label: string;
}) {
  const palette: Record<number, string> = {
    1: 'from-sky-500/90 to-cyan-400/90',
    11155111: 'from-rose-500/90 to-fuchsia-400/90',
    56: 'from-amber-500/90 to-orange-400/90',
    137: 'from-violet-500/90 to-purple-400/90',
    42161: 'from-cyan-500/90 to-blue-400/90',
  };
  const bg = palette[chainId] ?? 'from-white/30 to-white/15';
  const badgeText = label.slice(0, 2).toUpperCase();

  return (
    <div className={`h-10 w-10 shrink-0 rounded-2xl bg-gradient-to-br ${bg} flex items-center justify-center text-[11px] font-bold text-white shadow-lg shadow-black/10`}>
      {badgeText}
    </div>
  );
}

function getBalanceFontSize(text: string, maxRem = 3.5, minRem = 1.1): string {
  const length = text.replace(/\s+/g, '').length;
  const next = Math.max(minRem, maxRem - Math.max(0, length - 5) * 0.22);
  return `${next.toFixed(2)}rem`;
}

function AssetRow({
  asset,
  onClick,
}: {
  asset: PortfolioAsset;
  onClick: () => void;
}) {
  const isNative = asset.kind === 'native';
  const balanceFontSize = getBalanceFontSize(asset.formattedBalance, 1.15, 0.82);
  return (
    <button
      onClick={onClick}
      className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left hover:bg-white/[0.08] transition-colors"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-3">
          {isNative ? (
            <div className="h-10 w-10 shrink-0 rounded-2xl border border-white/10 bg-white/10 flex items-center justify-center text-[11px] font-bold text-white/80">
              {shortenTokenLabel(asset.symbol, 2).toUpperCase()}
            </div>
          ) : (
            <NetworkBadge chainId={asset.chainId} label={asset.networkName} />
          )}
          <div className="min-w-0">
            <p
              className="text-white font-medium truncate block leading-tight"
              title={isNative ? asset.symbol : `${asset.symbol} · ${asset.name}`}
            >
              {isNative ? shortenTokenLabel(asset.symbol, 8) : `${shortenTokenLabel(asset.symbol, 8)} · ${shortenTokenLabel(asset.name, 10)}`}
            </p>
            <p className="text-white/35 text-xs mt-1 truncate block" title={isNative ? '主币资产' : asset.networkName}>
              {isNative ? '主币资产' : asset.networkName}
            </p>
            {!isNative ? (
              <p className="text-white/25 text-[11px] mt-0.5">
                合约 {shortenAddress(asset.address, 4)}
              </p>
            ) : null}
          </div>
        </div>
        <div className="min-w-0 max-w-[46%] text-right">
          <p
            className="text-white font-semibold leading-none whitespace-nowrap tabular-nums overflow-hidden"
            style={{ fontSize: balanceFontSize }}
          >
            {asset.formattedBalance}
          </p>
          <p className="text-white/35 text-xs truncate max-w-[7rem] ml-auto" title={asset.symbol}>
            {shortenTokenLabel(asset.symbol, 8)}
          </p>
        </div>
      </div>
    </button>
  );
}

function HistoryRow({
  tx,
  currentAddress,
  networks,
  onClick,
}: {
  tx: HistoryItem;
  currentAddress: string;
  networks: Network[];
  onClick: () => void;
}) {
  const isSend = tx.from.toLowerCase() === currentAddress.toLowerCase();
  const network = networks.find((n) => n.chainId === tx.chainId);
  const symbol = tx.symbol ?? network?.symbol ?? 'ETH';
  return (
    <button
      onClick={onClick}
      className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left hover:bg-white/[0.08] transition-colors"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`text-base ${isSend ? 'text-red-400' : 'text-green-400'}`}>
              {isSend ? '↑' : '↓'}
            </span>
            <p className="text-white text-sm font-mono truncate">
              {shortenAddress(isSend ? tx.to : tx.from)}
            </p>
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-white/50">
              {tx.networkName ?? network?.name ?? `Chain ${tx.chainId}`}
            </span>
          </div>
          <p className="text-white/35 text-xs mt-1">
            {new Date(tx.timestamp).toLocaleString('zh-CN')}
          </p>
        </div>
        <div className="text-right">
          <p className={`text-sm ${isSend ? 'text-white' : 'text-green-400'}`}>
            {isSend ? '-' : '+'}{formatEther(tx.value)} {symbol}
          </p>
          <p className={`text-xs ${
            tx.status === 'confirmed' ? 'text-green-400' : tx.status === 'failed' ? 'text-red-400' : 'text-yellow-400'
          }`}>
            {tx.status === 'confirmed' ? '已确认' : tx.status === 'failed' ? '失败' : '待确认'}
          </p>
        </div>
      </div>
    </button>
  );
}

function PermissionRow({
  origin,
  accounts,
  onRevoke,
}: {
  origin: string;
  accounts: string[];
  onRevoke: () => void;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-white text-sm truncate">{origin}</p>
        <p className="text-white/35 text-xs">{accounts.length} 个账户已授权</p>
      </div>
      <button className="text-red-400 text-xs hover:text-red-300 shrink-0" onClick={onRevoke}>
        断开
      </button>
    </div>
  );
}

function TxDetailModal({
  tx,
  networks,
  onClose,
}: {
  tx: HistoryItem;
  networks: Network[];
  onClose: () => void;
}) {
  const [hashCopied, setHashCopied] = useState(false);
  const txNetwork = networks.find((n) => n.chainId === tx.chainId);
  const explorerUrl = tx.explorerUrl ?? txNetwork?.explorerUrl;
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
  const symbol = tx.symbol ?? txNetwork?.symbol ?? 'ETH';
  const rows: { label: string; value: React.ReactNode }[] = [
    {
      label: '交易类型',
      value: (
        <span className={`text-xs px-2 py-0.5 rounded-full ${tx.type === 2 ? 'bg-indigo-500/20 text-indigo-300' : 'bg-white/10 text-white/60'}`}>
          {txTypeLabel}
        </span>
      ),
    },
    { label: '发送方', value: <span className="font-mono text-xs break-all">{tx.from}</span> },
    { label: '接收方', value: <span className="font-mono text-xs break-all">{tx.to}</span> },
    { label: '金额', value: <span className="font-semibold">{formatEther(tx.value)} {symbol}</span> },
    ...(tx.gasFeeWei ? [{ label: 'Gas 费用', value: <span className="text-xs text-yellow-300">{formatEther(tx.gasFeeWei, 8)} {symbol}</span> }] : []),
    ...(tx.gasUsed ? [{ label: 'Gas 消耗', value: <span className="text-xs">{Number(tx.gasUsed).toLocaleString()} units</span> }] : []),
    ...(tx.gasLimit ? [{ label: 'Gas Limit', value: <span className="text-xs">{Number(tx.gasLimit).toLocaleString()} units</span> }] : []),
    ...(tx.effectiveGasPrice ? [{ label: '实际 Gas 单价', value: <span className="text-xs">{gweiStr(tx.effectiveGasPrice)}</span> }] : []),
    ...(tx.maxFeePerGas ? [{ label: 'Max Fee', value: <span className="text-xs">{gweiStr(tx.maxFeePerGas)}</span> }] : []),
    ...(tx.maxPriorityFeePerGas ? [{ label: 'Priority Fee', value: <span className="text-xs">{gweiStr(tx.maxPriorityFeePerGas)}</span> }] : []),
    ...(tx.gasPrice && tx.type !== 2 ? [{ label: 'Gas Price', value: <span className="text-xs">{gweiStr(tx.gasPrice)}</span> }] : []),
    ...(tx.failReason ? [{ label: '失败原因', value: <span className="text-xs text-red-400">{tx.failReason}</span> }] : []),
    { label: '时间', value: <span className="text-xs">{new Date(tx.timestamp).toLocaleString('zh-CN')}</span> },
    {
      label: '网络',
      value: (
        <span className="text-xs">
          {tx.chainId}
          {txNetwork ? <span className="text-white/40 ml-1">({txNetwork.name ?? ''})</span> : null}
        </span>
      ),
    },
    ...(tx.data && tx.data !== '0x'
      ? [{
          label: 'Input Data',
          value: <span className="font-mono text-xs break-all opacity-60">{tx.data.slice(0, 42)}…</span>,
        }]
      : []),
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative w-full bg-[#141420] rounded-t-3xl p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto -mt-2 mb-1" />
        <div className="flex items-center justify-between">
          <h3 className="text-white font-bold text-lg">交易详情</h3>
          <span className={`text-xs px-3 py-1 rounded-full font-medium flex items-center gap-1 ${statusBg(tx.status)} ${statusColor(tx.status)}`}>
            {statusIcon(tx.status)} {statusLabel(tx.status)}
          </span>
        </div>
        <div className="card flex flex-col gap-1">
          <span className="text-white/40 text-xs">交易哈希</span>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-white/80 break-all">{tx.hash}</span>
            <button onClick={copyHash} className="flex-shrink-0 text-white/40 hover:text-indigo-400 transition-colors text-sm">
              {hashCopied ? '✓' : '⎘'}
            </button>
          </div>
        </div>
        <div className="card flex flex-col divide-y divide-white/10">
          {rows.map(({ label, value }) => (
            <div key={label} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="text-white/40 text-xs flex-shrink-0 w-20">{label}</span>
              <div className="text-white text-right flex-1">{value}</div>
            </div>
          ))}
        </div>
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

function buildSendUrl(params: {
  chainId: number;
  token?: TokenAsset | null;
}) {
  const search = new URLSearchParams({ chainId: String(params.chainId) });
  if (params.token) {
    search.set('tokenAddress', params.token.address);
    search.set('tokenSymbol', params.token.symbol);
    search.set('tokenName', params.token.name);
    search.set('tokenDecimals', String(params.token.decimals));
  }
  return `/send?${search.toString()}`;
}

export default function Home() {
  const navigate = useNavigate();
  const sidePanel = isSidePanelSurface();
  const {
    accounts,
    selectedAddress,
    networks,
    selectedChainId,
    lock,
    switchAccount,
    switchNetwork,
    permissions,
  } = useWalletStore();

  const [activeTab, setActiveTab] = useState<HomeTab>('assets');
  const [showAccounts, setShowAccounts] = useState(false);
  const [showNetworks, setShowNetworks] = useState(false);
  const [addrCopied, setAddrCopied] = useState(false);
  const [assets, setAssets] = useState<PortfolioAsset[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedTx, setSelectedTx] = useState<HistoryItem | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [balanceDisplayMode, setBalanceDisplayMode] = useState<'native' | 'usd'>('native');
  const [nativeUsdPrice, setNativeUsdPrice] = useState<number | null>(null);
  const loadSeq = useRef(0);

  const currentAccount = accounts.find((a) => a.address === selectedAddress) ?? accounts[0];
  const currentNetwork = networks.find((n) => n.chainId === selectedChainId);
  const currentAddress = currentAccount?.address ?? '';

  const nativeAssets = useMemo(
    () => assets.filter((asset): asset is NativeAsset => asset.kind === 'native'),
    [assets],
  );
  const currentNetworkNative = useMemo(
    () => nativeAssets.find((asset) => asset.chainId === selectedChainId),
    [nativeAssets, selectedChainId],
  );
  const currentNetworkAssets = useMemo(() => {
    return assets
      .filter((asset) => asset.chainId === selectedChainId)
      .sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'native' ? -1 : 1;
        if (a.kind === 'token' && b.kind === 'token') {
          return a.symbol.localeCompare(b.symbol) || a.name.localeCompare(b.name);
        }
        return 0;
      });
  }, [assets, selectedChainId]);
  const nativeBalanceRaw = currentNetworkNative?.balance ?? '0';
  const nativeBalanceDisplay = formatNativeBalanceDisplay(nativeBalanceRaw, 18, 5);
  const nativeUsdDisplay = nativeUsdPrice != null ? formatUsdFromWei(nativeBalanceRaw, nativeUsdPrice) : null;
  const currentBalanceDisplay = balanceDisplayMode === 'native'
    ? nativeBalanceDisplay
    : nativeUsdDisplay ?? '—';
  const balanceFontSize = getBalanceFontSize(currentBalanceDisplay, 3.1, 1.15);
  const authList = useMemo(() => {
    if (!currentAddress) return [];
    return Object.entries(permissions)
      .filter(([, accountList]) => accountList.some((addr) => addr.toLowerCase() === currentAddress.toLowerCase()))
      .map(([origin, accountList]) => ({ origin, accounts: accountList }))
      .sort((a, b) => a.origin.localeCompare(b.origin));
  }, [permissions, currentAddress]);

  const refreshDashboard = async () => {
    if (!currentAccount) return;
    const seq = ++loadSeq.current;
    setDashboardError(null);
    setPortfolioLoading(true);
    setHistoryLoading(true);

    try {
      const apiKey = await bgAPI.getEtherscanKey()
        .then((result) => result.key)
        .catch(() => null);

      const [portfolioResult, historyResult] = await Promise.allSettled([
        fetchMergedPortfolioAssets(networks, currentAccount.address, apiKey),
        loadHistory(currentAccount.address, networks, apiKey),
      ]);

      if (seq !== loadSeq.current) return;

      if (portfolioResult.status === 'fulfilled') {
        setAssets(portfolioResult.value.assets);
      } else {
        setAssets([]);
        setDashboardError((portfolioResult.reason as Error).message ?? '资产加载失败');
      }

      if (historyResult.status === 'fulfilled') {
        setHistory(historyResult.value);
      } else {
        setHistory([]);
        setDashboardError((historyResult.reason as Error).message ?? '历史加载失败');
      }
    } finally {
      if (seq === loadSeq.current) {
        setPortfolioLoading(false);
        setHistoryLoading(false);
      }
    }
  };

  async function loadHistory(address: string, networkList: Network[], apiKey: string | null) {
    const local = await bgAPI.getTransactionHistory();
    const localForAddr = local.filter((tx) => tx.from.toLowerCase() === address.toLowerCase());

    const onChainList = await Promise.all(
      networkList.map(async (network) => {
        if (!network.explorerApiUrl) return [] as TxRecord[];
        try {
          const onChain = await fetchOnChainHistory(
            network.explorerApiUrl,
            address,
            network.chainId,
            apiKey,
          );
          return onChain;
        } catch {
          return [] as TxRecord[];
        }
      }),
    );

    const merged = mergeHistory(onChainList.flat(), localForAddr)
      .sort((a, b) => b.timestamp - a.timestamp)
      .map((tx) => {
        const network = networkList.find((item) => item.chainId === tx.chainId);
        return {
          ...tx,
          networkName: network?.name,
          symbol: network?.symbol,
          explorerUrl: network?.explorerUrl,
        } as HistoryItem;
      });

    return merged;
  }

  useEffect(() => {
    if (!currentAccount) return;
    void refreshDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAccount?.address, networks]);

  useEffect(() => {
    let cancelled = false;
    setNativeUsdPrice(null);
    fetchNativeUsdPrice(selectedChainId, currentNetwork?.symbol ?? null).then((price) => {
      if (!cancelled) setNativeUsdPrice(price);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedChainId, currentNetwork?.symbol]);

  if (!currentAccount) return null;

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="sticky top-0 z-30 flex items-center justify-between px-4 pt-4 pb-2 gap-2 bg-[#141420]/95 backdrop-blur-sm">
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

      {showNetworks && (
        <div className="mx-4 mb-2 card z-10">
          {networks.map((n) => (
            <button
              key={n.chainId}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 hover:bg-white/10 ${
                n.chainId === selectedChainId ? 'text-indigo-400' : 'text-white/80'
              }`}
              onClick={() => {
                void switchNetwork(n.chainId);
                setShowNetworks(false);
              }}
            >
              <span className={`w-2 h-2 rounded-full ${n.chainId === selectedChainId ? 'bg-indigo-400' : 'bg-white/30'}`} />
              {n.name}
            </button>
          ))}
          <button
            className="w-full text-center text-indigo-400 text-xs mt-2 hover:text-indigo-300"
            onClick={() => {
              setShowNetworks(false);
              navigate('/add-network');
            }}
          >
            + 添加网络
          </button>
        </div>
      )}

      {showAccounts && (
        <div className="mx-4 mb-2 card z-10">
          {accounts.map((account) => (
            <button
              key={account.address}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm flex flex-col hover:bg-white/10 ${
                account.address === selectedAddress ? 'text-indigo-400' : 'text-white/80'
              }`}
              onClick={() => {
                void switchAccount(account.address);
                setShowAccounts(false);
              }}
            >
              <span className="font-medium">{account.name}</span>
              <span className="text-white/40 text-xs font-mono">{shortenAddress(account.address)}</span>
            </button>
          ))}
          <div className="border-t border-white/10 mt-2 pt-2">
            <button
              className="w-full text-indigo-400 text-xs hover:text-indigo-300"
              onClick={() => {
                setShowAccounts(false);
                navigate('/accounts');
              }}
            >
              管理账户
            </button>
          </div>
        </div>
      )}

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
          <p
            className="font-bold text-white leading-none whitespace-nowrap tabular-nums overflow-hidden"
            style={{ fontSize: balanceFontSize }}
            title={currentBalanceDisplay}
          >
            {currentBalanceDisplay}
            <span className="ml-2 text-[0.45em] text-white/60">
              {balanceDisplayMode === 'native' ? (currentNetwork?.symbol ?? 'ETH') : 'USD'}
            </span>
          </p>
          <button
            onClick={() => void refreshDashboard()}
            disabled={portfolioLoading}
            className="text-white/30 hover:text-white/70 transition-colors text-sm mt-1"
            title="刷新资产"
          >
            {portfolioLoading ? '⟳' : '↻'}
          </button>
          <button
            onClick={() => setBalanceDisplayMode((mode) => (mode === 'native' ? 'usd' : 'native'))}
            className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed"
            title={nativeUsdPrice == null ? '当前网络暂无 USD 估值，已尝试按 chainId / symbol 取价' : '切换显示方式'}
          >
            {balanceDisplayMode === 'native' ? 'USD' : (currentNetwork?.symbol ?? 'ETH')}
          </button>
        </div>
        {balanceDisplayMode === 'usd' && nativeUsdDisplay != null ? (
          <p className="mt-2 text-white/35 text-xs">≈ {nativeBalanceDisplay} {currentNetwork?.symbol ?? 'ETH'}</p>
        ) : balanceDisplayMode === 'usd' && nativeUsdDisplay == null ? (
          <p className="mt-2 text-white/35 text-xs">当前网络暂无价格，无法估值</p>
        ) : null}
      </div>

      {!sidePanel && (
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
      )}

      <div className="mx-4 mt-4 grid grid-cols-3 gap-2">
        <TabButton active={activeTab === 'assets'} label="资产" count={currentNetworkAssets.length} onClick={() => setActiveTab('assets')} />
        <TabButton active={activeTab === 'history'} label="History" count={history.length} onClick={() => setActiveTab('history')} />
        <TabButton active={activeTab === 'auth'} label="授权" count={authList.length} onClick={() => setActiveTab('auth')} />
      </div>

      {dashboardError ? (
        <div className="mx-4 mt-3 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-red-200 text-xs">
          {dashboardError}
        </div>
      ) : null}

      <div className="mx-4 mt-4 pb-4">
        {activeTab === 'assets' && (
          <>
            {portfolioLoading && currentNetworkAssets.length === 0 ? (
              <div className="text-center text-white/30 text-sm mt-8">资产加载中…</div>
            ) : currentNetworkAssets.length === 0 ? (
              <div className="text-center text-white/30 text-sm mt-8">暂无资产</div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-white/60 text-xs uppercase tracking-wider">
                    {currentNetwork?.name ?? '当前网络'}
                  </h3>
                  <span className="text-white/30 text-xs">{currentNetworkAssets.length} 项</span>
                </div>
                <div className="flex flex-col gap-2">
                  {currentNetworkAssets.map((asset) => (
                    <AssetRow
                      key={`${asset.kind}-${asset.chainId}-${asset.kind === 'token' ? asset.address : 'native'}`}
                      asset={asset}
                      onClick={() => {
                        if (asset.kind === 'token') {
                          navigate(buildSendUrl({ chainId: asset.chainId, token: asset }));
                          return;
                        }
                        navigate(buildSendUrl({ chainId: asset.chainId }));
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'history' && (
          <>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-white/60 text-xs uppercase tracking-wider">交易历史</h3>
              <button
                onClick={() => void refreshDashboard()}
                disabled={historyLoading}
                className="text-white/30 hover:text-white/60 transition-colors text-sm"
                title="刷新交易记录"
              >
                {historyLoading ? '⟳' : '↻'}
              </button>
            </div>
            {historyLoading && history.length === 0 ? (
              <div className="text-center text-white/30 text-sm mt-8">历史加载中…</div>
            ) : history.length === 0 ? (
              <div className="text-center text-white/30 text-sm mt-8">暂无交易记录</div>
            ) : (
              <div className="flex flex-col gap-2">
                {history.map((tx) => (
                  <HistoryRow
                    key={tx.hash}
                    tx={tx}
                    currentAddress={currentAccount.address}
                    networks={networks}
                    onClick={() => setSelectedTx(tx)}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'auth' && (
          <>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-white/60 text-xs uppercase tracking-wider">授权列表</h3>
              <span className="text-white/30 text-xs">{authList.length} 个站点</span>
            </div>
            {authList.length === 0 ? (
              <div className="text-center text-white/30 text-sm mt-8">当前账户暂无授权站点</div>
            ) : (
              <div className="flex flex-col gap-2">
                {authList.map(({ origin, accounts: accountList }) => (
                  <PermissionRow
                    key={origin}
                    origin={origin}
                    accounts={accountList}
                    onRevoke={() => {
                      void bgAPI.revokePermission(origin).then(() => {
                        useWalletStore.setState((state) => ({
                          ...state,
                          permissions: Object.fromEntries(
                            Object.entries(state.permissions).filter(([key]) => key !== origin),
                          ),
                        }));
                      });
                    }}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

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
