import type { Invoice } from '$lib/types';

/** Contract Invoice → frontend Invoice. Amount is 7-decimal. */
export function mapContractInvoice(raw: any): Invoice {
  const statusMap = ['Created', 'Funded', 'Released', 'Cancelled'] as const;
  const status = typeof raw.status === 'number'
    ? statusMap[raw.status]
    : String(raw.status);

  const amount = Number(raw.amount) / 10_000_000; // 7 decimals → human
  const saveRatio = Number(raw.save_bps) / 100;   // bps → %

  return {
    id: String(raw.id ?? raw.invoice_id),
    amount,
    saveRatio,
    status: status as Invoice['status'],
    description: raw.description || undefined,
    createdAt: raw.created_at
      ? new Date(Number(raw.created_at) * 1000).toISOString()
      : new Date().toISOString(),
    fundedAt: raw.funded_at
      ? new Date(Number(raw.funded_at) * 1000).toISOString()
      : undefined,
    releasedAt: raw.released_at
      ? new Date(Number(raw.released_at) * 1000).toISOString()
      : undefined,
    // client / accruedYield optional — fill later from indexer
  };
}

export function toContractAmount(human: number): bigint {
  return BigInt(Math.round(human * 10_000_000));
}

export function toSaveBps(pct: number): number {
  return Math.round(pct * 100); // 20% → 2000
}

export function fromContractAmount(raw: bigint | number | string): number {
  return Number(raw) / 10_000_000;
}