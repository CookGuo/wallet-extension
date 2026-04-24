import type { Account } from '@shared/types';

export type CryptoCompartmentApi = {
  generateMnemonic: (strength?: 128 | 256) => Promise<string> | string;
  deriveHdAccount: (mnemonic: string, index: number, accountName?: string) => Promise<{
    account: Account;
    privateKey: string;
  }> | {
    account: Account;
    privateKey: string;
  };
  importPrivateKey: (privateKey: string, accountIndex: number, accountName?: string) => Promise<{
    account: Account;
    privateKey: string;
  }> | {
    account: Account;
    privateKey: string;
  };
};
