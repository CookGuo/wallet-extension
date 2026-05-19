import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWalletStore } from '../store/walletStore';
import SurfaceToggleButton from './SurfaceToggleButton';

const NAV_ITEMS = [
  { path: '/home', label: '首页' },
  { path: '/send', label: '发送' },
  { path: '/receive', label: '接收' },
  { path: '/settings', label: '设置' },
];

function isActive(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export default function SidePanelFrame({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isUnlocked,
    selectedAddress,
    accounts,
    networks,
    selectedChainId,
    lock,
  } = useWalletStore();

  const currentAccount = accounts.find((a) => a.address === selectedAddress) ?? accounts[0];
  const currentNetwork = networks.find((n) => n.chainId === selectedChainId);
  const shouldShowNav = isUnlocked && ['/home', '/send', '/receive', '/settings'].some((path) => isActive(location.pathname, path));

  const handleLock = async () => {
    await lock();
    navigate('/unlock', { replace: true });
  };

  return (
    <div className="h-full flex flex-col bg-[radial-gradient(circle_at_top,rgba(79,70,229,0.18),transparent_34%),linear-gradient(180deg,#0b1020_0%,#070b16_100%)] text-white">
      <div className="px-4 pt-4 pb-3 border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => {
              if (!isUnlocked) return;
              navigate('/home');
            }}
            disabled={!isUnlocked}
            className={`flex items-center gap-2 text-left min-w-0 ${!isUnlocked ? 'cursor-default opacity-80' : ''}`}
          >
            <div className="w-9 h-9 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-sm shadow-lg shadow-indigo-500/20">
              💼
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight">EVM Wallet</p>
              <p className="text-[11px] text-white/45 truncate">
                {isUnlocked ? '固定侧边栏模式' : '等待解锁'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <span className={`text-[11px] px-2.5 py-1 rounded-full border ${isUnlocked ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-300' : 'bg-white/8 border-white/15 text-white/50'}`}>
              {isUnlocked ? '已解锁' : '已锁定'}
            </span>
            {isUnlocked ? (
              <>
                <SurfaceToggleButton compact closePopupOnSwitch={false} className="h-7" />
                <button
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/8 border border-white/15 text-white/70 hover:bg-white/12 transition-colors"
                  onClick={handleLock}
                >
                  锁定
                </button>
              </>
            ) : (
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/8 border border-white/15 text-white/45">
                仅解锁
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2">
            <p className="text-white/35 mb-0.5">账户</p>
            <p className="truncate">
              {currentAccount ? currentAccount.name : '未解锁'}
            </p>
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2">
            <p className="text-white/35 mb-0.5">网络</p>
            <p className="truncate">
              {currentNetwork ? currentNetwork.name : 'Unknown'}
            </p>
          </div>
        </div>

        {shouldShowNav && (
          <div className="mt-3 grid grid-cols-4 gap-2">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`rounded-xl px-2 py-2 text-xs font-medium transition-colors border ${
                  isActive(location.pathname, item.path)
                    ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200'
                    : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
