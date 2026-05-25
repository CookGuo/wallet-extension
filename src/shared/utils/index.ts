export function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export function shortenAddress(address: string, chars = 4): string {
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

export function shortenText(text: string, maxChars = 7): string {
  if (!text) return text;
  return text.length > maxChars ? `${text.slice(0, maxChars)}…` : text;
}

export function shortenTokenLabel(text: string, maxChars = 8): string {
  if (!text) return text;
  return text.length > maxChars ? `${text.slice(0, maxChars)}...` : text;
}

export function formatUnits(value: bigint | string, decimals = 18): string {
  const raw = typeof value === 'string' ? BigInt(value) : value;
  const base = BigInt(10) ** BigInt(decimals);
  const intPart = raw / base;
  const fracPart = raw % base;

  if (decimals === 0) return intPart.toString();

  const frac = fracPart.toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${intPart}.${frac}` : `${intPart}`;
}

export function formatEther(wei: bigint | string, decimals = 8): string {
  const value = typeof wei === 'string' ? BigInt(wei) : wei;
  // 使用整数运算，避免浮点精度损失
  const factor = BigInt(10 ** decimals);
  const eth18 = BigInt(1e18.toString());
  const scaled = (value * factor) / eth18;
  const intPart = scaled / factor;
  const fracPart = scaled % factor;
  const frac = fracPart.toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${intPart}.${frac}` : `${intPart}`;
}

function roundDigitString(digits: string, keep: number): { rounded: string; carry: boolean } {
  if (digits.length <= keep) {
    return { rounded: digits, carry: false };
  }

  const prefix = digits.slice(0, keep).split('');
  const nextDigit = digits[keep];
  if (nextDigit < '5') {
    return { rounded: prefix.join(''), carry: false };
  }

  for (let i = prefix.length - 1; i >= 0; i -= 1) {
    if (prefix[i] !== '9') {
      prefix[i] = String(Number(prefix[i]) + 1);
      return { rounded: prefix.join(''), carry: false };
    }
    prefix[i] = '0';
  }

  return { rounded: `1${'0'.repeat(keep)}`, carry: true };
}

export function formatUnitsRounded(value: bigint | string, decimals = 18, significantDigits = 7): string {
  const raw = typeof value === 'string' ? BigInt(value) : value;
  if (raw === BigInt(0)) return '0';

  const sign = raw < BigInt(0) ? '-' : '';
  const full = formatUnits(raw < BigInt(0) ? -raw : raw, decimals);
  const [intPart, fracPart = ''] = full.split('.');

  if (intPart !== '0') {
    const digits = intPart + fracPart;
    if (digits.length <= significantDigits) {
      return `${sign}${full}`;
    }

    const { rounded, carry } = roundDigitString(digits, significantDigits);
    const newIntLen = intPart.length + (carry ? 1 : 0);

    if (newIntLen >= rounded.length) {
      return `${sign}${rounded}${'0'.repeat(newIntLen - rounded.length)}`;
    }

    const nextInt = rounded.slice(0, newIntLen);
    const nextFrac = rounded.slice(newIntLen).replace(/0+$/, '');
    return `${sign}${nextFrac ? `${nextInt}.${nextFrac}` : nextInt}`;
  }

  if (!fracPart || /^0+$/.test(fracPart)) return '0';

  const leadingZeros = fracPart.match(/^0*/)?.[0].length ?? 0;
  const keepDecimals = leadingZeros + significantDigits;

  if (fracPart.length <= keepDecimals) {
    return `${sign}${full}`;
  }

  const { rounded, carry } = roundDigitString(fracPart, keepDecimals);
  if (carry) {
    return `${sign}1`;
  }

  const nextFrac = rounded.replace(/0+$/, '');
  return `${sign}${nextFrac ? `0.${nextFrac}` : '0'}`;
}

export function formatUnitsMaxDecimals(
  value: bigint | string,
  decimals = 18,
  maxDecimals = 5,
  thresholdDecimals = 5,
): string {
  const raw = typeof value === 'string' ? BigInt(value) : value;
  if (raw === BigInt(0)) return '0';

  const threshold = BigInt(10) ** BigInt(Math.max(decimals - thresholdDecimals, 0));
  if (raw > BigInt(0) && raw < threshold) {
    return '<0.00001';
  }

  const sign = raw < BigInt(0) ? '-' : '';
  const absRaw = raw < BigInt(0) ? -raw : raw;
  const divisor = BigInt(10) ** BigInt(Math.max(decimals - maxDecimals, 0));
  const scale = BigInt(10) ** BigInt(maxDecimals);
  const rounded = (absRaw + divisor / BigInt(2)) / divisor;
  const intPart = rounded / scale;
  const fracPart = rounded % scale;

  if (fracPart === BigInt(0)) {
    return `${sign}${intPart}`;
  }

  const frac = fracPart.toString().padStart(maxDecimals, '0').replace(/0+$/, '');
  return `${sign}${intPart}.${frac}`;
}

export function formatNativeBalanceDisplay(value: bigint | string, decimals = 18, maxDecimals = 5): string {
  return formatUnitsMaxDecimals(value, decimals, maxDecimals, 5);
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
