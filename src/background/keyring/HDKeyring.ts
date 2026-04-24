import type { Account } from '../../shared/types';
import {
  deriveHdAccountInSandbox,
  generateMnemonicInSandbox,
} from '../ses/cryptoCompartment';

export interface HDKeyringData {
  mnemonic: string;
  accounts: Account[];
}

export class HDKeyring {
  private mnemonic: string;
  private accounts: Account[] = [];
  private privateKeys = new Map<string, string>();

  private constructor(mnemonic: string) {
    this.mnemonic = mnemonic;
  }

  static async create(mnemonic: string, existingAccounts: Account[] = []): Promise<HDKeyring> {
    const keyring = new HDKeyring(mnemonic);

    if (existingAccounts.length > 0) {
      const sortedAccounts = [...existingAccounts].sort((a, b) => a.index - b.index);
      for (const acc of sortedAccounts) {
        await keyring.deriveAtIndex(acc.index, acc.name);
      }
    } else {
      await keyring.deriveAtIndex(0);
    }

    return keyring;
  }

  static generateMnemonic(strength: 128 | 256 = 128): Promise<string> {
    return generateMnemonicInSandbox(strength);
  }

  private async deriveAtIndex(index: number, accountName?: string): Promise<Account> {
    const existing = this.accounts.find((a) => a.index === index);
    if (existing) return existing;

    const derived = await deriveHdAccountInSandbox(this.mnemonic, index, accountName);
    const { account, privateKey } = derived;
    this.accounts.push(account);
    this.privateKeys.set(account.address.toLowerCase(), privateKey);
    return account;
  }

  addAccount(): Promise<Account> {
    const nextIndex = this.accounts.length > 0
      ? Math.max(...this.accounts.map((a) => a.index)) + 1
      : 0;
    return this.deriveAtIndex(nextIndex);
  }

  getAccounts(): Account[] {
    return [...this.accounts];
  }

  getPrivateKey(address: string): string {
    const pk = this.privateKeys.get(address.toLowerCase());
    if (!pk) throw new Error('Account not found in keyring');
    return pk;
  }

  getMnemonic(): string {
    return this.mnemonic;
  }

  serialize(): HDKeyringData {
    return { mnemonic: this.mnemonic, accounts: this.accounts };
  }
}
