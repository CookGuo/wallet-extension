import { getPersistentValue, setPersistentValue } from '../store/PersistentStore';

const PERMISSIONS_KEY = 'wallet_permissions';

export interface SitePermission {
  origin: string;
  accounts: string[];
  grantedAt: number;
}

export class PermissionController {
  private permissions: Map<string, SitePermission> = new Map();

  async init(): Promise<void> {
    const saved = await getPersistentValue<SitePermission[]>(PERMISSIONS_KEY);
    const list = saved ?? [];
    for (const p of list) {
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
    await setPersistentValue(PERMISSIONS_KEY, Array.from(this.permissions.values()));
  }
}
