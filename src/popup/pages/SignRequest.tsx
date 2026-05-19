import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { bgAPI } from '../utils/messaging';
import { shortenAddress } from '../../shared/utils';
import { isSidePanelSurface } from '../utils/surface';

interface PendingSignRequest {
  id: string;
  payload: {
    method: string;
    address: string;
    data: string;
    origin: string;
  };
}

export default function SignRequest() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestId = searchParams.get('requestId') ?? '';
  const [request, setRequest] = useState<PendingSignRequest | null>(null);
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
      if (req) setRequest(req as PendingSignRequest);
    });
  }, [requestId]);

  const approve = async () => {
    if (!request) return;
    setLoading(true);
    try {
      let result: string;
      const { method, address, data } = request.payload;
      if (method === 'personal_sign') {
        result = await bgAPI.signMessage(address, data);
      } else {
        const parsed = JSON.parse(data);
        result = await bgAPI.signTypedData(address, parsed.domain, parsed.types, parsed.message);
      }
      await bgAPI.approvePendingRequest(requestId, result);
      finish();
    } catch {
      await bgAPI.rejectPendingRequest(requestId);
      finish();
    }
  };

  const reject = async () => {
    await bgAPI.rejectPendingRequest(requestId);
    finish();
  };

  const isTypedData = request?.payload.method === 'eth_signTypedData_v4';

  let displayData = '';
  if (request?.payload.data) {
    if (isTypedData) {
      try {
        const parsed = JSON.parse(request.payload.data);
        displayData = JSON.stringify(parsed.message, null, 2);
      } catch {
        displayData = request.payload.data;
      }
    } else {
      try {
        displayData = decodeURIComponent(request.payload.data.startsWith('0x')
          ? Buffer.from(request.payload.data.slice(2), 'hex').toString('utf8')
          : request.payload.data);
      } catch {
        displayData = request.payload.data;
      }
    }
  }

  if (!request) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
        <div className="text-center">
          <div className="w-16 h-16 bg-purple-500/20 border border-purple-500/40 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
            ✍️
          </div>
          <h2 className="text-xl font-bold text-white">
            {isTypedData ? '签名结构化数据' : '签名消息'}
          </h2>
          <p className="text-white/50 text-xs mt-1">{request.payload.origin}</p>
        </div>

        <div className="card">
          <p className="text-white/40 text-xs mb-1">签名账户</p>
          <p className="text-white font-mono text-sm">{shortenAddress(request.payload.address, 8)}</p>
        </div>

        <div className="card flex-1">
          <p className="text-white/40 text-xs mb-2">{isTypedData ? '签名内容' : '消息内容'}</p>
          <pre className="text-white/80 text-xs font-mono whitespace-pre-wrap break-all overflow-y-auto max-h-48">
            {displayData}
          </pre>
        </div>

        <div className="bg-yellow-500/20 border border-yellow-500/30 rounded-xl p-3 text-yellow-300 text-xs">
          ⚠️ 签名操作不会消耗 Gas，但请确认你信任该网站后再签名。
        </div>
      </div>

      <div className="flex gap-3 mt-4 shrink-0 pt-4">
        <button className="flex-1 btn-secondary" onClick={reject}>拒绝</button>
        <button className="flex-1 btn-primary" onClick={approve} disabled={loading}>
          {loading ? '签名中...' : '签名'}
        </button>
      </div>
    </div>
  );
}
