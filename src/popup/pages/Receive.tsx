import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useWalletStore } from '../store/walletStore';
import { shortenAddress } from '../../shared/utils';

export default function Receive() {
  const navigate = useNavigate();
  const { selectedAddress, accounts } = useWalletStore();
  const address = selectedAddress ?? accounts[0]?.address ?? '';
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 使用 data URL 形式生成简单二维码（基于第三方接口）
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(address)}&bgcolor=1a1a2e&color=ffffff`;

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <button onClick={() => navigate(-1)} className="text-white/50 text-sm mb-6 text-left">← 返回</button>
      <h2 className="text-xl font-bold mb-2 text-white">接收</h2>
      <p className="text-white/50 text-sm mb-6">将此地址分享给对方以接收资产</p>

      <div className="flex flex-col items-center gap-6 flex-1 min-h-0 overflow-y-auto">
        <div className="card p-6 flex items-center justify-center">
          <img src={qrUrl} alt="QR Code" className="w-48 h-48 rounded-xl" />
        </div>

        <div className="w-full card">
          <p className="text-white/40 text-xs mb-1">钱包地址</p>
          <p className="text-white font-mono text-sm break-all">{address}</p>
        </div>
      </div>
      <div className="shrink-0 w-full pt-4">
        <button className="btn-primary" onClick={handleCopy}>
          {copied ? '已复制 ✓' : '复制地址'}
        </button>
      </div>
    </div>
  );
}
