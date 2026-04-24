import { ethers } from 'ethers';
import { HDKeyring } from '../keyring/HDKeyring';
import { SimpleKeyring } from '../keyring/SimpleKeyring';
import { encryptVault, decryptVault, saveVault, loadVault } from '../store/VaultStore';
import type { Account, VaultData } from '../../shared/types';

interface VaultPayload {
  hd?: ReturnType<HDKeyring['serialize']>;
  simple?: ReturnType<SimpleKeyring['serialize']>;
}

export class KeyringController {
  private hdKeyring: HDKeyring | null = null;
  private simpleKeyring: SimpleKeyring = new SimpleKeyring();
  private isUnlocked = false;
  private password = '';

  async createVault(mnemonic: string, password: string): Promise<void> {
    this.hdKeyring = await HDKeyring.create(mnemonic);
    this.simpleKeyring = new SimpleKeyring();
    this.password = password;
    this.isUnlocked = true;
    await this.persistVault();
  }

  async unlockVault(password: string): Promise<void> {
    const vault = await loadVault();
    if (!vault) throw new Error('No vault found. Please create a wallet first.');

    const payload = await decryptVault<VaultPayload>(vault, password);
    this.password = password;
    this.isUnlocked = true;

    if (payload.hd) {
      this.hdKeyring = await HDKeyring.create(payload.hd.mnemonic, payload.hd.accounts);
    }
    if (payload.simple) {
      this.simpleKeyring = new SimpleKeyring(payload.simple);
    }
  }

  lockVault(): void {
    this.isUnlocked = false;
    this.password = '';
    this.hdKeyring = null;
    this.simpleKeyring = new SimpleKeyring();
  }

  getIsUnlocked(): boolean {
    return this.isUnlocked;
  }

  async isInitialized(): Promise<boolean> {
    const vault = await loadVault();
    return vault !== null;
  }

  getAccounts(): Account[] {
    const hdAccounts = this.hdKeyring?.getAccounts() ?? [];
    const simpleAccounts = this.simpleKeyring.getAccounts();
    return [...hdAccounts, ...simpleAccounts];
  }

  async addAccount(): Promise<Account> {
    this.assertUnlocked();
    if (!this.hdKeyring) throw new Error('No HD keyring');
    const account = await this.hdKeyring.addAccount();
    await this.persistVault();
    return account;
  }

  async importPrivateKey(privateKey: string, name?: string): Promise<Account> {
    this.assertUnlocked();
    const account = await this.simpleKeyring.importPrivateKey(privateKey, name);
    await this.persistVault();
    return account;
  }

  getPrivateKey(address: string): string {
    this.assertUnlocked();
    try {
      return this.hdKeyring?.getPrivateKey(address) ?? this.simpleKeyring.getPrivateKey(address);
    } catch {
      return this.simpleKeyring.getPrivateKey(address);
    }
  }

  async getMnemonic(password: string): Promise<string> {
    this.assertUnlocked();
    if (!this.hdKeyring) throw new Error('No HD keyring');
    // Re-decrypt vault with the supplied password — this is the canonical password check
    const vault = await loadVault();
    if (!vault) throw new Error('No vault found');
    await decryptVault<VaultPayload>(vault, password); // throws 'Invalid password' if wrong
    return this.hdKeyring.getMnemonic();
  }

  async verifyAndGetPrivateKey(address: string, password: string): Promise<string> {
    this.assertUnlocked();
    const vault = await loadVault();
    if (!vault) throw new Error('No vault found');
    await decryptVault<VaultPayload>(vault, password);
    return this.getPrivateKey(address);
  }

  async signTransaction(address: string, tx: ethers.TransactionRequest): Promise<string> {
    this.assertUnlocked();
    const pk = this.getPrivateKey(address);
    const wallet = new ethers.Wallet(pk);
    return wallet.signTransaction(tx);
  }

  async signMessage(address: string, message: string): Promise<string> {
    this.assertUnlocked();
    const pk = this.getPrivateKey(address);
    const wallet = new ethers.Wallet(pk);
    return wallet.signMessage(
      message.startsWith('0x') ? ethers.getBytes(message) : message
    );
  }

  async signTypedData(
    address: string,
    domain: ethers.TypedDataDomain,
    types: Record<string, ethers.TypedDataField[]>,
    value: Record<string, unknown>
  ): Promise<string> {
    this.assertUnlocked();
    const pk = this.getPrivateKey(address);
    const wallet = new ethers.Wallet(pk);
    return wallet.signTypedData(domain, types, value);
  }

  private assertUnlocked(): void {
    if (!this.isUnlocked) throw new Error('Wallet is locked');
  }

  private async persistVault(): Promise<void> {
    const payload: VaultPayload = {};
    if (this.hdKeyring) payload.hd = this.hdKeyring.serialize();
    payload.simple = this.simpleKeyring.serialize();
    const vault = await encryptVault(payload, this.password);
    await saveVault(vault);
  }
}
