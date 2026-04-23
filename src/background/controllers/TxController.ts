import { ethers } from 'ethers';
import type { NetworkController } from './NetworkController';
import type { KeyringController } from './KeyringController';
import type { TxParams, TxRecord } from '../../shared/types';
import { ERC20_TRANSFER_ABI } from '../../shared/constants';
import { withFallback } from '../utils/rpcFallback';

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
      // 1.5x buffer — prevents out-of-gas on complex contracts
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

    // Broadcast — do NOT use withFallback here; retry on different nodes would
    // result in duplicate or rejected broadcasts. Try primary first, then once fallback.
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

  private async broadcastOnce(signedTx: string): Promise<string> {
    const chainId = this.networkCtrl.getChainId();
    const { BROADCAST_RPC } = await import('../../shared/constants');
    const { getAlchemyUrl } = await import('../store/ApiKeyStore');
    const { makeProvider } = await import('../utils/rpcFallback');

    const alchemyUrl = await getAlchemyUrl(chainId);
    const broadcastNode = BROADCAST_RPC[chainId];

    // Priority: Alchemy (user's key) → dedicated broadcast node → primary RPC
    const candidates = [
      alchemyUrl,
      broadcastNode,
      this.networkCtrl.getRpcUrl(),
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
        // Hard errors mean the tx itself is invalid — no point trying other nodes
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

        // Transaction failed — try to get revert reason
        const reason = await this.getRevertReason(hash, receipt);
        await this.updateRecordStatus(hash, 'failed', receipt.gasUsed.toString(), reason, receipt.gasPrice?.toString());
        return;
      } catch { /* keep polling */ }
    }
    await this.updateRecordStatus(hash, 'failed');
  }

  private async getRevertReason(
    hash: string,
    receipt: ethers.TransactionReceipt
  ): Promise<string | undefined> {
    try {
      // Re-simulate the tx at the block it was mined to extract revert message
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
      // ethers decodes the revert reason from the error
      const err = e as { reason?: string; data?: string; message?: string };
      if (err.reason) return err.reason;
      // Try to decode custom error or raw message
      const msg = err.message ?? '';
      const match = msg.match(/reverted with reason string ['"](.*?)['"]/);
      if (match) return match[1];
      if (msg.includes('out of gas')) return 'Out of gas';
      if (msg.includes('execution reverted')) return 'Execution reverted';
      return msg.slice(0, 100) || undefined;
    }
  }

  async getHistory(): Promise<TxRecord[]> {
    const result = await chrome.storage.local.get(TX_HISTORY_KEY);
    return result[TX_HISTORY_KEY] ?? [];
  }

  private async saveRecord(record: TxRecord): Promise<void> {
    const history = await this.getHistory();
    history.unshift(record);
    await chrome.storage.local.set({ [TX_HISTORY_KEY]: history.slice(0, 200) });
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
      await chrome.storage.local.set({ [TX_HISTORY_KEY]: history });
    }
  }
}
