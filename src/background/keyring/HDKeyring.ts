import * as bip39 from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { HDKey } from '@scure/bip32';
import { ethers } from 'ethers';
import { HD_PATH_BASE } from '../../shared/constants';
import type { Account } from '../../shared/types';

export interface HDKeyringData {
  mnemonic: string;
  accounts: Account[];
}

export class HDKeyring {
  private mnemonic: string;
  private hdKey: HDKey;
  private accounts: Account[] = [];
  private privateKeys = new Map<string, string>();

  constructor(mnemonic: string, existingAccounts: Account[] = []) {
    if (!bip39.validateMnemonic(mnemonic, wordlist)) {
      throw new Error('Invalid mnemonic');
    }
    this.mnemonic = mnemonic;
    const seed = bip39.mnemonicToSeedSync(mnemonic);
    this.hdKey = HDKey.fromMasterSeed(seed);

    if (existingAccounts.length > 0) {
      for (const acc of existingAccounts) {
        this.deriveAtIndex(acc.index);
      }
    } else {
      this.deriveAtIndex(0);
    }
  }

  static generateMnemonic(strength: 128 | 256 = 128): string {
    return bip39.generateMnemonic(wordlist, strength);
  }

  private deriveAtIndex(index: number): Account {
    const existing = this.accounts.find((a) => a.index === index);
    if (existing) return existing;

    const path = `${HD_PATH_BASE}/${index}`;
    const child = this.hdKey.derive(path);
    if (!child.privateKey) throw new Error('Cannot derive key');

    const wallet = new ethers.Wallet(ethers.hexlify(child.privateKey));
    const account: Account = {
      address: wallet.address,
      index,
      name: `Account ${index + 1}`,
      type: 'hd',
      hdPath: path,
    };
    this.accounts.push(account);
    this.privateKeys.set(wallet.address.toLowerCase(), ethers.hexlify(child.privateKey));
    return account;
  }

  addAccount(): Account {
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
