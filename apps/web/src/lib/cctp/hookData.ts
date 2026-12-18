/**
 * Encode CctpForwarder hook data for Stellar destination.
 * See Circle docs: CCTP on Stellar → Hook format.
 */

function u32be(n: number): Uint8Array {
  const b = new Uint8Array(4);
  b[0] = (n >>> 24) & 0xff;
  b[1] = (n >>> 16) & 0xff;
  b[2] = (n >>> 8) & 0xff;
  b[3] = n & 0xff;
  return b;
}

/**
 * @param forwardRecipientStrkey - AmanaCore C-address (or M/G address)
 * @returns 0x-prefixed hex of the hook payload
 */
export function buildForwarderHookData(forwardRecipientStrkey: string): `0x${string}` {
  const recipient = new TextEncoder().encode(forwardRecipientStrkey);
  const parts = [
    new Uint8Array(24), // magic zeros
    u32be(0), // version
    u32be(recipient.length),
    recipient
  ];
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return `0x${Array.from(out)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;
}
