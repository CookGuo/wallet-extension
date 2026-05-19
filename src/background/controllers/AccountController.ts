import type { Account } from '../../shared/types';
import { getPersistentValue, setPersistentValue } from '../store/PersistentStore';

const SELECTED_ADDR_KEY = 'wallet_selected_address';

export class AccountController {
  private selectedAddress: string | null = null;

  async init(): Promise<void> {
    this.selectedAddress = await getPersistentValue<string>(SELECTED_ADDR_KEY);
  }

  getSelectedAddress(): string | null {
    return this.selectedAddress;
  }

  async switchAccount(address: string, accounts: Account[]): Promise<void> {
    const exists = accounts.find((a) => a.address.toLowerCase() === address.toLowerCase());
    if (!exists) throw new Error('Account not found');
    this.selectedAddress = exists.address;
    await setPersistentValue(SELECTED_ADDR_KEY, this.selectedAddress);
  }

  async setDefaultAccount(accounts: Account[]): Promise<void> {
    if (!this.selectedAddress && accounts.length > 0) {
      this.selectedAddress = accounts[0].address;
      await setPersistentValue(SELECTED_ADDR_KEY, this.selectedAddress);
    }
  }
}
