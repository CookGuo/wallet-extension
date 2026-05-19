import { ethers } from 'ethers';
import type { NetworkController } from './NetworkController';
import type { KeyringController } from './KeyringController';
import type { TxParams, TxRecord } from '../../shared/types';
import { ERC20_TRANSFER_ABI } from '../../shared/constants';
import { withFallback } from '../utils/rpcFallback';
import { getPersistentValue, removePersistentValue, setPersistentValue } from '../store/PersistentStore';

const TX_HISTORY_KEY = 'wallet_tx_history';

export class TxController {
  constructor(
    private networkCtrl: NetworkController,
    private keyringCtrl: KeyringController
  ) {}

  private rpc<T>(fn: (provider: ethers.JsonRpcProvider) => Promise<T>): Promise<T> {
    return withFallback(this.networkCtrl.getChainId(), this.networkCtrl.getRpcUrl(), fn);
  }

  async getBalance(address: string): Promise<string> {
    return this.rpc(async (p) => {
      const bal = await p.getBalance(address);
      return bal.toString();
    });
  }

  async getTokenBalance(tokenAddress: string, walletAddress: string): Promise<string> {
    return this.rpc(async (p) => {
      const contract = new ethers.Contract(tokenAddress, ERC20_TRANSFER_ABI, p);
      const bal = await contract.balanceOf(walletAddress);
      return bal.toString();
    });
  }

  async estimateGas(params: TxParams): Promise<string> {
    return this.rpc(async (p) => {
      const estimate = await p.estimateGas({
        from: params.from,
        to: params.to,
        value: params.value ? BigInt(params.value) : undefined,
        data: params.data,
      });
      return estimate.toString();
    });
  }

  async getGasPrice(): Promise<{ maxFeePerGas: string; maxPriorityFeePerGas: string; gasPrice: string }> {
    return this.rpc(async (p) => {
      const feeData = await p.getFeeData();
      return {
        maxFeePerGas: (feeData.maxFeePerGas ?? BigInt(0)).toString(),
        maxPriorityFeePerGas: (feeData.maxPriorityFeePerGas ?? BigInt(0)).toString(),
        gasPrice: (feeData.gasPrice ?? BigInt(0)).toString(),
      };
    });
  }

  async sendTransaction(params: TxParams): Promise<string> {
    const chainId = this.networkCtrl.getChainId();
    console.log(`[sendTx] start chain=${chainId} from=${params.from} to=${params.to} value=${params.value}`);

    const { feeData, nonce, gasLimit } = await this.rpc(async (p) => {
      const [fee, n, est] = await Promise.all([
        p.getFeeData(),
        p.getTransactionCount(params.from, 'latest'),
        p.estimateGas({
          from: params.from,
          to: params.to,
          value: params.value ? BigInt(params.value) : BigInt(0),
          data: params.data ?? '0x',
        }).catch(() => BigInt(21000)),
      ]);
      // 1.5 倍缓冲，避免复杂合约执行时燃料费不足
      return { feeData: fee, nonce: n, gasLimit: (est * BigInt(15)) / BigInt(10) };
    });

    const tx: ethers.TransactionRequest = {
      chainId,
      nonce,
      to: params.to,
      value: params.value ? BigInt(params.value) : BigInt(0),
      data: params.data ?? '0x',
      gasLimit: params.gasLimit ? BigInt(params.gasLimit) : gasLimit,
      maxFeePerGas: params.maxFeePerGas
        ? BigInt(params.maxFeePerGas)
        : (feeData.maxFeePerGas ?? BigInt(0)),
      maxPriorityFeePerGas: params.maxPriorityFeePerGas
        ? BigInt(params.maxPriorityFeePerGas)
        : (feeData.maxPriorityFeePerGas ?? BigInt(0)),
      type: 2,
    };

    console.log(`[sendTx] nonce=${nonce} gasLimit=${tx.gasLimit} maxFeePerGas=${tx.maxFeePerGas} maxPriorityFeePerGas=${tx.maxPriorityFeePerGas}`);

    const signedTx = await this.keyringCtrl.signTransaction(params.from, tx);
    console.log(`[sendTx] signed, broadcasting…`);

    // 广播时不要使用 withFallback；不同节点重试会导致重复广播或被拒绝。
    // 这里先尝试主节点，再只做一次备用尝试。
    const hash = await this.broadcastOnce(signedTx);

    const record: TxRecord = {
      hash,
      from: params.from,
      to: params.to,
      value: (params.value ?? '0').toString(),
      data: params.data,
      chainId,
      status: 'pending',
      timestamp: Date.now(),
      type: 2,
      gasLimit: (params.gasLimit ? BigInt(params.gasLimit) : gasLimit).toString(),
      maxFeePerGas: tx.maxFeePerGas?.toString(),
      maxPriorityFeePerGas: tx.maxPriorityFeePerGas?.toString(),
    };
    await this.saveRecord(record);
    this.watchTx(hash).catch(() => {});

    return hash;
  }

  async upsertHistory(record: TxRecord): Promise<void> {
    const history = await this.getHistory();
    const idx = history.findIndex((r) => r.hash === record.hash);
    if (idx >= 0) {
      history[idx] = { ...history[idx], ...record };
    } else {
      history.unshift(record);
    }
    await this.persistHistory(history);
  }

  async clearHistory(): Promise<void> {
    await removePersistentValue(TX_HISTORY_KEY);
  }

  private async broadcastOnce(signedTx: string): Promise<string> {
    const chainId = this.networkCtrl.getChainId();
    const { BROADCAST_RPC, RPC_FALLBACKS } = await import('../../shared/constants');
    const { getAlchemyUrl } = await import('../store/ApiKeyStore');
    const { makeProvider } = await import('../utils/rpcFallback');

    const alchemyUrl = await getAlchemyUrl(chainId);
    const broadcastNode = BROADCAST_RPC[chainId];
    const knownFallbacks = RPC_FALLBACKS[chainId] ?? [];

    // 优先级：Alchemy（用户的密钥）→ 专用广播节点 → 主 RPC
    const candidates = [
      alchemyUrl,
      broadcastNode,
      this.networkCtrl.getRpcUrl(),
      ...knownFallbacks,
    ].filter((u, i, arr) => u && arr.indexOf(u) === i) as string[];

    console.log(`[broadcast] chain=${chainId} candidates=[${candidates.join(', ')}]`);

    let lastErr: unknown;
    for (const url of candidates) {
      try {
        const provider = makeProvider(chainId, url);
        const response = await provider.broadcastTransaction(signedTx);
        console.log(`[broadcast] success via ${url} hash=${response.hash}`);
        return response.hash;
      } catch (e) {
        const msg = ((e as Error).message ?? '').toLowerCase();
        console.warn(`[broadcast] ${url} failed: ${(e as Error).message?.slice(0, 120)}`);
        // 硬错误说明交易本身无效，没必要再试其他节点
        if (
          msg.includes('nonce too low') ||
          msg.includes('already known') ||
          msg.includes('insufficient funds') ||
          msg.includes('intrinsic gas') ||
          msg.includes('invalid sender') ||
          msg.includes('underpriced') ||
          msg.includes('max fee per gas less than block base fee') ||
          msg.includes('transaction fee cap')
        ) throw e;
        lastErr = e;
      }
    }
    throw lastErr ?? new Error('All broadcast nodes failed');
  }

  private async watchTx(hash: string): Promise<void> {
    const maxAttempts = 40;
    const interval = 6000;

    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((r) => setTimeout(r, interval));
      try {
        const receipt = await this.rpc((p) => p.getTransactionReceipt(hash));
        if (!receipt) continue;

        if (receipt.status === 1) {
          await this.updateRecordStatus(hash, 'confirmed', receipt.gasUsed.toString(), undefined, receipt.gasPrice?.toString());
          return;
        }

        // 交易失败，尝试获取回滚原因
        const reason = await this.getRevertReason(hash, receipt);
        await this.updateRecordStatus(hash, 'failed', receipt.gasUsed.toString(), reason, receipt.gasPrice?.toString());
        return;
      } catch { /* 继续轮询 */ }
    }
    await this.updateRecordStatus(hash, 'failed');
  }

  private async getRevertReason(
    hash: string,
    receipt: ethers.TransactionReceipt
  ): Promise<string | undefined> {
    try {
      // 在交易被打包的区块上重新模拟，以提取回滚信息
      const tx = await this.rpc((p) => p.getTransaction(hash));
      if (!tx) return undefined;

      await this.rpc((p) =>
        p.call({
          from: tx.from,
          to: tx.to,
          data: tx.data,
          value: tx.value,
          gasLimit: tx.gasLimit,
          blockTag: receipt.blockNumber,
        })
      );
      return undefined;
    } catch (e: unknown) {
      // ethers 会从错误中解析回滚原因
      const err = e as { reason?: string; data?: string; message?: string };
      if (err.reason) return err.reason;
      // 尝试解析自定义错误或原始消息
      const msg = err.message ?? '';
      const match = msg.match(/reverted with reason string ['"](.*?)['"]/);
      if (match) return match[1];
      if (msg.includes('out of gas')) return 'Out of gas';
      if (msg.includes('execution reverted')) return 'Execution reverted';
      return msg.slice(0, 100) || undefined;
    }
  }

  async getHistory(): Promise<TxRecord[]> {
    return (await getPersistentValue<TxRecord[]>(TX_HISTORY_KEY)) ?? [];
  }

  private async saveRecord(record: TxRecord): Promise<void> {
    const history = await this.getHistory();
    history.unshift(record);
    await this.persistHistory(history);
  }

  private async persistHistory(history: TxRecord[]): Promise<void> {
    await setPersistentValue(TX_HISTORY_KEY, history.slice(0, 200));
  }

  private async updateRecordStatus(
    hash: string,
    status: TxRecord['status'],
    gasUsed?: string,
    failReason?: string,
    effectiveGasPrice?: string,
  ): Promise<void> {
    const history = await this.getHistory();
    const idx = history.findIndex((r) => r.hash === hash);
    if (idx >= 0) {
      history[idx].status = status;
      if (gasUsed) history[idx].gasUsed = gasUsed;
      if (failReason) history[idx].failReason = failReason;
      if (effectiveGasPrice) {
        history[idx].effectiveGasPrice = effectiveGasPrice;
        if (gasUsed) {
          history[idx].gasFeeWei = (BigInt(gasUsed) * BigInt(effectiveGasPrice)).toString();
        }
      }
      await this.persistHistory(history);
    }
  }
}
