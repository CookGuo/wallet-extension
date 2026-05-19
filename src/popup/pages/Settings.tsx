import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useWalletStore } from '../store/walletStore';
import { bgAPI } from '../utils/messaging';
import type { SitePermission } from '../../background/controllers/PermissionController';
import SurfaceToggleButton from '../components/SurfaceToggleButton';
import { isSidePanelSurface } from '../utils/surface';

export default function Settings() {
  const navigate = useNavigate();
  const { lock, permissions } = useWalletStore();

  const permList = Object.entries(permissions).map(([origin, accounts]) => ({
    origin,
    accounts,
  }));

  const handleRevoke = async (origin: string) => {
    await bgAPI.revokePermission(origin);
    window.location.reload();
  };

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <div className="shrink-0">
        <button onClick={() => navigate(-1)} className="text-white/50 text-sm mb-6 text-left">← 返回</button>
        <h2 className="text-xl font-bold mb-6 text-white">设置</h2>
      </div>

      <div className="flex flex-col gap-3 flex-1 min-h-0 overflow-y-auto">
        <div className="card flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-white font-medium">界面模式</p>
            <p className="text-white/40 text-xs">
              {isSidePanelSurface() ? '当前为固定侧边栏模式' : '当前为 popup 弹窗模式'}
            </p>
          </div>
          <SurfaceToggleButton closePopupOnSwitch={!isSidePanelSurface()} />
        </div>

        <button className="card text-left hover:bg-white/10 transition-colors" onClick={() => navigate('/accounts')}>
          <p className="text-white font-medium">账户管理</p>
          <p className="text-white/40 text-xs">添加账户、导入私钥</p>
        </button>

        <button className="card text-left hover:bg-white/10 transition-colors" onClick={() => navigate('/rpc-settings')}>
          <p className="text-white font-medium">RPC 节点配置</p>
          <p className="text-white/40 text-xs">配置 Alchemy API Key，获取实时准确数据</p>
        </button>

        <button className="card text-left hover:bg-white/10 transition-colors" onClick={() => navigate('/add-network')}>
          <p className="text-white font-medium">添加网络</p>
          <p className="text-white/40 text-xs">添加自定义 EVM 网络</p>
        </button>

        <button className="card text-left hover:bg-white/10 transition-colors" onClick={() => navigate('/export')}>
          <p className="text-white font-medium">导出秘钥</p>
          <p className="text-white/40 text-xs">导出助记词或私钥</p>
        </button>

        {permList.length > 0 && (
          <div className="card">
            <p className="text-white font-medium mb-3">已连接 DApp</p>
            {permList.map(({ origin, accounts }) => (
              <div key={origin} className="flex items-center justify-between py-2 border-b border-white/10 last:border-0">
                <div>
                  <p className="text-white/80 text-sm">{origin}</p>
                  <p className="text-white/40 text-xs">{accounts.length} 个账户</p>
                </div>
                <button className="text-red-400 text-xs hover:text-red-300" onClick={() => handleRevoke(origin)}>
                  断开
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 pt-4">
        <button className="btn-danger mt-4" onClick={() => { lock(); navigate('/unlock'); }}>
          锁定钱包
        </button>
      </div>
    </div>
  );
}
