import type { Account } from '../../shared/types';

const SELECTED_ADDR_KEY = 'wallet_selected_address';

export class AccountController {
  private selectedAddress: string | null = null;

  async init(): Promise<void> {
    const result = await chrome.storage.local.get(SELECTED_ADDR_KEY);
    this.selectedAddress = result[SELECTED_ADDR_KEY] ?? null;
  }

  getSelectedAddress(): string | null {
    return this.selectedAddress;
  }

  async switchAccount(address: string, accounts: Account[]): Promise<void> {
    const exists = accounts.find((a) => a.address.toLowerCase() === address.toLowerCase());
    if (!exists) throw new Error('Account not found');
    this.selectedAddress = exists.address;
    await chrome.storage.local.set({ [SELECTED_ADDR_KEY]: this.selectedAddress });
  }

  async setDefaultAccount(accounts: Account[]): Promise<void> {
    if (!this.selectedAddress && accounts.length > 0) {
      this.selectedAddress = accounts[0].address;
      await chrome.storage.local.set({ [SELECTED_ADDR_KEY]: this.selectedAddress });
    }
  }
}
