import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { bgAPI } from '../utils/messaging';
import { shortenAddress, formatEther } from '../../shared/utils';
import type { TxParams } from '../../shared/types';
import { isSidePanelSurface } from '../utils/surface';

interface PendingTxRequest {
  id: string;
  payload: {
    method: string;
    txParams: TxParams;
    origin: string;
  };
}

export default function TxConfirm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestId = searchParams.get('requestId') ?? '';
  const [request, setRequest] = useState<PendingTxRequest | null>(null);
  const [loading, setLoading] = useState(false);

  const finish = () => {
    if (isSidePanelSurface()) {
      navigate('/home', { replace: true });
      return;
    }
    window.close();
  };

  useEffect(() => {
    bgAPI.getPendingRequests().then((reqs) => {
      const req = reqs.find((r) => r.id === requestId);
      if (req) setRequest(req as PendingTxRequest);
    });
  }, [requestId]);

  const approve = async () => {
    if (!request) return;
    setLoading(true);
    try {
      const hash = await bgAPI.sendTransaction(request.payload.txParams);
      await bgAPI.approvePendingRequest(requestId, hash);
      finish();
    } catch (e) {
      await bgAPI.rejectPendingRequest(requestId);
      finish();
    }
  };

  const reject = async () => {
    await bgAPI.rejectPendingRequest(requestId);
    finish();
  };

  if (!request) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const { txParams, origin } = request.payload;

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
        <div className="text-center">
          <div className="w-16 h-16 bg-orange-500/20 border border-orange-500/40 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
            📤
          </div>
          <h2 className="text-xl font-bold text-white">确认交易</h2>
          <p className="text-white/50 text-xs mt-1">{origin}</p>
        </div>

        <div className="card flex flex-col gap-3">
          <div className="flex justify-between text-sm">
            <span className="text-white/50">发送方</span>
            <span className="text-white font-mono">{shortenAddress(txParams.from ?? '')}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-white/50">接收方</span>
            <span className="text-white font-mono">{shortenAddress(txParams.to ?? '')}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-white/50">金额</span>
            <span className="text-white font-bold">{formatEther(txParams.value ?? '0')} ETH</span>
          </div>
          {txParams.data && txParams.data !== '0x' && (
            <div className="flex justify-between text-sm">
              <span className="text-white/50">数据</span>
              <span className="text-white/60 text-xs font-mono">{txParams.data.slice(0, 10)}...</span>
            </div>
          )}
          {txParams.maxFeePerGas && (
            <div className="flex justify-between text-sm">
              <span className="text-white/50">最大 Gas 费</span>
              <span className="text-white/80 text-xs">{(Number(txParams.maxFeePerGas) / 1e9).toFixed(2)} Gwei</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-3 shrink-0 pt-4">
        <button className="flex-1 btn-secondary" onClick={reject}>拒绝</button>
        <button className="flex-1 btn-primary" onClick={approve} disabled={loading}>
          {loading ? '发送中...' : '确认'}
        </button>
      </div>
    </div>
  );
}
