import { config } from '../config.js';
import { logger } from '../logger.js';

export type IrisMessage = {
  message: string;       // 0x…
  attestation: string;   // 0x…
  status: string;        // 'pending' | 'complete' | …
  eventNonce?: string;
  cctpVersion?: number;
};

export type IrisResponse = { messages: IrisMessage[] };

const SOURCE_DOMAIN: Record<string, number> = {
  base: 6,
  'base-sepolia': 6,
  arbitrum: 3,
  'arbitrum-sepolia': 3,
  ethereum: 0,
  sepolia: 0,
};

export function resolveSourceDomain(
  sourceChain: string | null | undefined,
  explicit?: number | null
): number {
  if (explicit != null && Number.isFinite(explicit)) return explicit;
  const key = (sourceChain || 'base').toLowerCase();
  const d = SOURCE_DOMAIN[key];
  if (d == null) throw new Error(`unknown source_chain: ${sourceChain}`);
  return d;
}

/** One-shot fetch. Returns null if not ready (404 / empty / pending). */
export async function fetchAttestation(
  sourceDomain: number,
  burnTx: string
): Promise<IrisMessage | null> {
  const hash = burnTx.startsWith('0x') ? burnTx : `0x${burnTx}`;
  const url = `${config.IRIS_API_URL}/v2/messages/${sourceDomain}?transactionHash=${hash}`;

  const res = await fetch(url, { method: 'GET' });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Iris ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as IrisResponse;
  const msg = data.messages?.[0];
  if (!msg) return null;
  if (msg.status !== 'complete') {
    logger.debug({ status: msg.status, burnTx }, 'Iris not complete yet');
    return null;
  }
  if (!msg.message || !msg.attestation) {
    throw new Error('Iris complete but missing message/attestation');
  }
  return msg;
}