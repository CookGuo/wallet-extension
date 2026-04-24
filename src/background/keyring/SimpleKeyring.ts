import type { Account } from '../../shared/types';
import { importPrivateKeyInSandbox } from '../ses/cryptoCompartment';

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

  async importPrivateKey(privateKey: string, name?: string): Promise<Account> {
    const derived = await importPrivateKeyInSandbox(
      privateKey,
      this.accounts.length,
      name,
    );
    const addr = derived.account.address.toLowerCase();

    if (this.privateKeys.has(addr)) {
      return this.accounts.find((a) => a.address.toLowerCase() === addr)!;
    }

    const account: Account = derived.account;
    this.accounts.push(account);
    this.privateKeys.set(addr, derived.privateKey);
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
