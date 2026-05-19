import { buildAlchemyUrl } from '../../shared/constants';
import { getPersistentValue, removePersistentValue, setPersistentValue } from './PersistentStore';

const ALCHEMY_KEY_STORAGE = 'wallet_alchemy_api_key';
const ETHERSCAN_KEY_STORAGE = 'wallet_etherscan_api_key';

let cachedAlchemyKey: string | null = null;
let cachedEtherscanKey: string | null = null;

function normalizeApiKey(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  const apikeyMatch = trimmed.match(/[?&]apikey=([^&#]+)/i);
  if (apikeyMatch?.[1]) return decodeURIComponent(apikeyMatch[1]).trim();

  const alchemyMatch = trimmed.match(/\/v2\/([^/?#]+)/i);
  if (alchemyMatch?.[1]) return alchemyMatch[1].trim();

  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1].trim();
  } catch { /* 不是网址 */ }

  return trimmed;
}

export async function getAlchemyKey(): Promise<string | null> {
  if (cachedAlchemyKey !== null) return cachedAlchemyKey || null;
  const key = await getPersistentValue<string>(ALCHEMY_KEY_STORAGE);
  const normalized = key ? normalizeApiKey(key) : '';
  cachedAlchemyKey = normalized;
  if (key && normalized !== key.trim()) {
    await setPersistentValue(ALCHEMY_KEY_STORAGE, normalized);
  }
  return cachedAlchemyKey || null;
}

export async function setAlchemyKey(key: string): Promise<void> {
  cachedAlchemyKey = normalizeApiKey(key);
  if (cachedAlchemyKey) await setPersistentValue(ALCHEMY_KEY_STORAGE, cachedAlchemyKey);
  else await removePersistentValue(ALCHEMY_KEY_STORAGE);
}

export async function clearAlchemyKey(): Promise<void> {
  cachedAlchemyKey = '';
  await removePersistentValue(ALCHEMY_KEY_STORAGE);
}

export async function getAlchemyUrl(chainId: number): Promise<string | null> {
  const key = await getAlchemyKey();
  if (!key) return null;
  return buildAlchemyUrl(chainId, key);
}

export async function getEtherscanKey(): Promise<string | null> {
  if (cachedEtherscanKey !== null) return cachedEtherscanKey || null;
  const key = await getPersistentValue<string>(ETHERSCAN_KEY_STORAGE);
  const normalized = key ? normalizeApiKey(key) : '';
  cachedEtherscanKey = normalized;
  if (key && normalized !== key.trim()) {
    await setPersistentValue(ETHERSCAN_KEY_STORAGE, normalized);
  }
  return cachedEtherscanKey || null;
}

export async function setEtherscanKey(key: string): Promise<void> {
  cachedEtherscanKey = normalizeApiKey(key);
  if (cachedEtherscanKey) await setPersistentValue(ETHERSCAN_KEY_STORAGE, cachedEtherscanKey);
  else await removePersistentValue(ETHERSCAN_KEY_STORAGE);
}

export async function clearEtherscanKey(): Promise<void> {
  cachedEtherscanKey = '';
  await removePersistentValue(ETHERSCAN_KEY_STORAGE);
}
