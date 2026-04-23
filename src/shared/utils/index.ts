export function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export function shortenAddress(address: string, chars = 4): string {
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

export function formatEther(wei: bigint | string, decimals = 8): string {
  const value = typeof wei === 'string' ? BigInt(wei) : wei;
  // Use integer arithmetic to avoid float precision loss
  const factor = BigInt(10 ** decimals);
  const eth18 = BigInt(1e18.toString());
  const scaled = (value * factor) / eth18;
  const intPart = scaled / factor;
  const fracPart = scaled % factor;
  const frac = fracPart.toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${intPart}.${frac}` : `${intPart}`;
}

export function parseEther(ether: string): bigint {
  const parts = ether.split('.');
  const whole = BigInt(parts[0] || '0');
  const decimals = (parts[1] || '').padEnd(18, '0').slice(0, 18);
  return whole * BigInt(1e18) + BigInt(decimals);
}

export function hexToNumber(hex: string): number {
  return parseInt(hex, 16);
}

export function numberToHex(num: number | bigint): string {
  return `0x${num.toString(16)}`;
}

export async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export function isValidAddress(address: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(address);
}

export function isValidPrivateKey(pk: string): boolean {
  const clean = pk.startsWith('0x') ? pk.slice(2) : pk;
  return /^[0-9a-fA-F]{64}$/.test(clean);
}
