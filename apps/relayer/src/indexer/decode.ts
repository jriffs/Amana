/**
 * Decode Soroban RPC event topic/value XDR-ish JSON into plain JS.
 * RPC returns topics/value as base64 XDR or already-parsed scVal JSON
 * depending on server version — we handle the common "json" form from
 * getEvents with xdrFormat: 'json'.
 */

/** Contract amount (i128 base units, 7 decimals) → numeric string for Postgres */
export function fromContractAmount(raw: bigint | string | number): string {
  const n = typeof raw === 'bigint' ? raw : BigInt(raw);
  const neg = n < 0n;
  const abs = neg ? -n : n;
  const whole = abs / 10_000_000n;
  const frac = abs % 10_000_000n;
  const fracStr = frac.toString().padStart(7, '0');
  return `${neg ? '-' : ''}${whole}.${fracStr}`;
}

export function bytesToHex(bytes: Uint8Array | Buffer | number[]): string {
  const arr = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
  return Buffer.from(arr).toString('hex');
}

export function unixToDate(ts: number | bigint | string): Date {
  const s = typeof ts === 'bigint' ? Number(ts) : Number(ts);
  return new Date(s * 1000);
}

/** Pull a symbol name from various RPC shapes */
export function asSymbol(v: unknown): string | null {
  if (v == null) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.symbol === 'string') return o.symbol;
    if (typeof o.sym === 'string') return o.sym;
  }
  return null;
}

/** Address string from RPC scVal JSON */
export function asAddress(v: unknown): string | null {
  if (v == null) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.address === 'string') return o.address;
  }
  return null;
}

export function asU64(v: unknown): bigint | null {
  if (v == null) return null;
  if (typeof v === 'bigint') return v;
  if (typeof v === 'number') return BigInt(v);
  if (typeof v === 'string') return BigInt(v);
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (o.u64 != null) return BigInt(String(o.u64));
    if (o.i64 != null) return BigInt(String(o.i64));
  }
  return null;
}

export function asI128(v: unknown): bigint | null {
  if (v == null) return null;
  if (typeof v === 'bigint') return v;
  if (typeof v === 'number') return BigInt(v);
  if (typeof v === 'string') return BigInt(v);
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    // common: { i128: { hi, lo } } or { i128: "123" }
    if (o.i128 != null) {
      if (typeof o.i128 === 'string' || typeof o.i128 === 'number') {
        return BigInt(o.i128);
      }
      if (typeof o.i128 === 'object' && o.i128 !== null) {
        const hilo = o.i128 as { hi?: string | number; lo?: string | number };
        const hi = BigInt(hilo.hi ?? 0);
        const lo = BigInt(hilo.lo ?? 0);
        // unsigned lo in lower 64 bits
        return (hi << 64n) + (lo < 0n ? lo + (1n << 64n) : lo);
      }
    }
  }
  return null;
}

export function asU32(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  if (typeof v === 'string') return Number(v);
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (o.u32 != null) return Number(o.u32);
  }
  return null;
}

export function asBytes32Hex(v: unknown): string | null {
  if (v == null) return null;

  const fromString = (s: string): string | null => {
    const t = s.trim();
    if (/^[0-9a-fA-F]{64}$/.test(t)) return t.toLowerCase();
    // try base64 → hex
    try {
      const buf = Buffer.from(t, 'base64');
      if (buf.length === 32) return buf.toString('hex');
    } catch {
      /* ignore */
    }
    return t.length ? t : null;
  };

  if (typeof v === 'string') return fromString(v);

  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.bytes === 'string') return fromString(o.bytes);
    if (typeof o.Bytes === 'string') return fromString(o.Bytes);
  }
  return null;
}