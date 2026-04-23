import { buildAlchemyUrl } from '../../shared/constants';

const ALCHEMY_KEY_STORAGE = 'wallet_alchemy_api_key';
const ETHERSCAN_KEY_STORAGE = 'wallet_etherscan_api_key';

let cachedAlchemyKey: string | null = null;
let cachedEtherscanKey: string | null = null;

export async function getAlchemyKey(): Promise<string | null> {
  if (cachedAlchemyKey !== null) return cachedAlchemyKey || null;
  const result = await chrome.storage.local.get(ALCHEMY_KEY_STORAGE);
  cachedAlchemyKey = result[ALCHEMY_KEY_STORAGE] ?? '';
  return cachedAlchemyKey || null;
}

export async function setAlchemyKey(key: string): Promise<void> {
  cachedAlchemyKey = key.trim();
  await chrome.storage.local.set({ [ALCHEMY_KEY_STORAGE]: cachedAlchemyKey });
}

export async function clearAlchemyKey(): Promise<void> {
  cachedAlchemyKey = '';
  await chrome.storage.local.remove(ALCHEMY_KEY_STORAGE);
}

export async function getAlchemyUrl(chainId: number): Promise<string | null> {
  const key = await getAlchemyKey();
  if (!key) return null;
  return buildAlchemyUrl(chainId, key);
}

export async function getEtherscanKey(): Promise<string | null> {
  if (cachedEtherscanKey !== null) return cachedEtherscanKey || null;
  const result = await chrome.storage.local.get(ETHERSCAN_KEY_STORAGE);
  cachedEtherscanKey = result[ETHERSCAN_KEY_STORAGE] ?? '';
  return cachedEtherscanKey || null;
}

export async function setEtherscanKey(key: string): Promise<void> {
  cachedEtherscanKey = key.trim();
  await chrome.storage.local.set({ [ETHERSCAN_KEY_STORAGE]: cachedEtherscanKey });
}

export async function clearEtherscanKey(): Promise<void> {
  cachedEtherscanKey = '';
  await chrome.storage.local.remove(ETHERSCAN_KEY_STORAGE);
}
