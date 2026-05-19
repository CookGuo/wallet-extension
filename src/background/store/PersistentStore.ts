import { idbGet, idbRemove, idbSet } from './IndexedDbStore';

async function readLegacyLocal<T>(key: string): Promise<T | null> {
  const result = await chrome.storage.local.get(key);
  if (!Object.prototype.hasOwnProperty.call(result, key)) return null;
  return (result[key] ?? null) as T | null;
}

export async function getPersistentValue<T>(key: string): Promise<T | null> {
  const current = await idbGet<T>(key);
  if (current !== null && current !== undefined) return current;

  const legacy = await readLegacyLocal<T>(key);
  if (legacy !== null && legacy !== undefined) {
    await idbSet(key, legacy);
    await chrome.storage.local.remove(key);
  }
  return legacy;
}

export async function setPersistentValue<T>(key: string, value: T): Promise<void> {
  await idbSet(key, value);
  await chrome.storage.local.remove(key);
}

export async function removePersistentValue(key: string): Promise<void> {
  await idbRemove(key);
  await chrome.storage.local.remove(key);
}
