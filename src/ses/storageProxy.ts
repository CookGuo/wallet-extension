class MemoryStorageProxy implements Storage {
  private cache = new Map<string, string>();

  get length() {
    return this.cache.size;
  }

  clear() {
    this.cache.clear();
  }

  getItem(key: string) {
    return this.cache.get(key) ?? null;
  }

  key(index: number) {
    return Array.from(this.cache.keys())[index] ?? null;
  }

  removeItem(key: string) {
    this.cache.delete(key);
  }

  setItem(key: string, value: string) {
    this.cache.set(key, String(value));
  }

  setDataDirectly(data: Record<string, unknown>) {
    this.cache.clear();
    Object.entries(data).forEach(([key, value]) => {
      this.cache.set(key, String(value));
    });
  }
}

export const localStorageProxy = new MemoryStorageProxy();
export const sessionStorageProxy = new MemoryStorageProxy();
