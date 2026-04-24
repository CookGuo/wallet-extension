import { getCryptoRuntimeClient } from './cryptoRuntimeClient';

export async function generateMnemonicInSandbox(strength: 128 | 256 = 128): Promise<string> {
  const client = await getCryptoRuntimeClient();
  return client.generateMnemonic(strength) as Promise<string>;
}

export async function deriveHdAccountInSandbox(
  mnemonic: string,
  index: number,
  accountName?: string,
) {
  const client = await getCryptoRuntimeClient();
  return client.deriveHdAccount(mnemonic, index, accountName);
}

export async function importPrivateKeyInSandbox(
  privateKey: string,
  accountIndex: number,
  accountName?: string,
) {
  const client = await getCryptoRuntimeClient();
  return client.importPrivateKey(privateKey, accountIndex, accountName);
}
