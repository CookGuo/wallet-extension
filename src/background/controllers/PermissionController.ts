const PERMISSIONS_KEY = 'wallet_permissions';

export interface SitePermission {
  origin: string;
  accounts: string[];
  grantedAt: number;
}

export class PermissionController {
  private permissions: Map<string, SitePermission> = new Map();

  async init(): Promise<void> {
    const result = await chrome.storage.local.get(PERMISSIONS_KEY);
    const saved: SitePermission[] = result[PERMISSIONS_KEY] ?? [];
    for (const p of saved) {
      this.permissions.set(p.origin, p);
    }
  }

  hasPermission(origin: string): boolean {
    const perm = this.permissions.get(origin);
    return !!perm && perm.accounts.length > 0;
  }

  getPermittedAccounts(origin: string): string[] {
    return this.permissions.get(origin)?.accounts ?? [];
  }

  async grantPermission(origin: string, accounts: string[]): Promise<void> {
    this.permissions.set(origin, { origin, accounts, grantedAt: Date.now() });
    await this.persist();
  }

  async revokePermission(origin: string): Promise<void> {
    this.permissions.delete(origin);
    await this.persist();
  }

  getAllPermissions(): SitePermission[] {
    return Array.from(this.permissions.values());
  }

  private async persist(): Promise<void> {
    await chrome.storage.local.set({
      [PERMISSIONS_KEY]: Array.from(this.permissions.values()),
    });
  }
}
