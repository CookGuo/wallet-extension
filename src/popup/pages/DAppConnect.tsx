import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useWalletStore } from '../store/walletStore';
import { shortenAddress } from '../../shared/utils';
import { bgAPI } from '../utils/messaging';
import { isSidePanelSurface } from '../utils/surface';

export default function DAppConnect() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestId = searchParams.get('requestId') ?? '';
  const origin = decodeURIComponent(searchParams.get('origin') ?? '');
  const { accounts, selectedAddress } = useWalletStore();
  const [selected, setSelected] = useState<string>(selectedAddress ?? accounts[0]?.address ?? '');

  const finish = () => {
    if (isSidePanelSurface()) {
      navigate('/home', { replace: true });
      return;
    }
    window.close();
  };

  const approve = async () => {
    await bgAPI.approveDAppConnect(requestId, [selected]);
    finish();
  };

  const reject = async () => {
    await bgAPI.rejectPendingRequest(requestId);
    finish();
  };

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-6">
        <div className="text-center">
          <div className="w-16 h-16 bg-indigo-500/20 border border-indigo-500/40 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
            🔗
          </div>
          <h2 className="text-xl font-bold text-white">连接请求</h2>
          <p className="text-white/60 text-sm mt-1 break-all">{origin}</p>
        </div>

        <p className="text-white/50 text-sm text-center">选择要连接的账户：</p>

        <div className="flex flex-col gap-2">
          {accounts.map((acc) => (
            <button
              key={acc.address}
              className={`card flex items-center gap-3 w-full text-left transition-colors hover:bg-white/10 ${selected === acc.address ? 'border-indigo-500/60' : ''}`}
              onClick={() => setSelected(acc.address)}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selected === acc.address ? 'bg-indigo-500 border-indigo-500' : 'border-white/30'}`}>
                {selected === acc.address && <span className="w-2 h-2 bg-white rounded-full block" />}
              </div>
              <div>
                <p className="text-white text-sm font-medium">{acc.name}</p>
                <p className="text-white/40 text-xs font-mono">{shortenAddress(acc.address)}</p>
              </div>
            </button>
          ))}
        </div>

        <div className="card text-xs text-white/50">
          <p className="font-medium text-white/70 mb-1">该网站将能够：</p>
          <ul className="list-disc list-inside space-y-1">
            <li>查看你的账户地址</li>
            <li>请求交易签名（需你确认）</li>
          </ul>
          <p className="mt-2">该网站 <strong className="text-white/70">不能</strong> 自动转移资产。</p>
        </div>
      </div>

      <div className="flex gap-3 shrink-0 pt-4">
        <button className="flex-1 btn-secondary" onClick={reject}>拒绝</button>
        <button className="flex-1 btn-primary" onClick={approve} disabled={!selected}>
          连接
        </button>
      </div>
    </div>
  );
}
