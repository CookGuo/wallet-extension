import type { VaultData } from '../../shared/types';
import { getPersistentValue, removePersistentValue, setPersistentValue } from './PersistentStore';

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password) as unknown as BufferSource,
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: 600_000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVault(data: unknown, password: string): Promise<VaultData> {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    encoded as unknown as BufferSource
  );
  return {
    encrypted: bufToHex(new Uint8Array(ciphertext)),
    salt: bufToHex(salt),
    iv: bufToHex(iv),
  };
}

export async function decryptVault<T>(vault: VaultData, password: string): Promise<T> {
  const salt = hexToBuf(vault.salt);
  const iv = hexToBuf(vault.iv);
  const key = await deriveKey(password, salt);
  const ciphertext = hexToBuf(vault.encrypted);
  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key,
      ciphertext as unknown as BufferSource
    );
  } catch {
    throw new Error('Invalid password');
  }
  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

function bufToHex(buf: Uint8Array): string {
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBuf(hex: string): Uint8Array {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

const VAULT_KEY = 'wallet_vault';
const ACCOUNTS_KEY = 'wallet_accounts_meta';

export async function saveVault(vault: VaultData): Promise<void> {
  await setPersistentValue(VAULT_KEY, vault);
}

export async function loadVault(): Promise<VaultData | null> {
  return getPersistentValue<VaultData>(VAULT_KEY);
}

export async function clearVault(): Promise<void> {
  await removePersistentValue(VAULT_KEY);
  await removePersistentValue(ACCOUNTS_KEY);
}
