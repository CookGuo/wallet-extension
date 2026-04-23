import { ethers } from 'ethers';
import type { Account } from '../../shared/types';

export interface SimpleKeyringData {
  accounts: Account[];
  privateKeys: Record<string, string>;
}

export class SimpleKeyring {
  private accounts: Account[] = [];
  private privateKeys = new Map<string, string>();

  constructor(data?: SimpleKeyringData) {
    if (data) {
      this.accounts = data.accounts;
      for (const [addr, pk] of Object.entries(data.privateKeys)) {
        this.privateKeys.set(addr.toLowerCase(), pk);
      }
    }
  }

  importPrivateKey(privateKey: string, name?: string): Account {
    const normalized = privateKey.startsWith('0x') ? privateKey : `0x${privateKey}`;
    const wallet = new ethers.Wallet(normalized);
    const addr = wallet.address.toLowerCase();

    if (this.privateKeys.has(addr)) {
      return this.accounts.find((a) => a.address.toLowerCase() === addr)!;
    }

    const account: Account = {
      address: wallet.address,
      index: this.accounts.length,
      name: name ?? `Imported ${this.accounts.length + 1}`,
      type: 'imported',
    };
    this.accounts.push(account);
    this.privateKeys.set(addr, normalized);
    return account;
  }

  getAccounts(): Account[] {
    return [...this.accounts];
  }

  getPrivateKey(address: string): string {
    const pk = this.privateKeys.get(address.toLowerCase());
    if (!pk) throw new Error('Account not found in simple keyring');
    return pk;
  }

  serialize(): SimpleKeyringData {
    return {
      accounts: this.accounts,
      privateKeys: Object.fromEntries(this.privateKeys),
    };
  }
}
