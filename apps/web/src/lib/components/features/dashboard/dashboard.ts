import type { Invoice } from '$lib/types';
import { sampleBalances, sampleInvoices } from '$lib/fixtures/sample';

export interface DashboardData {
  balances: { liquid: number; savings: number; savingsYield: number; lifetimeYield: number };
  invoices: Invoice[];
}

/** Dev only: /dashboard?state=empty | error | slow previews those states. */
export type Simulate = 'empty' | 'error' | 'slow' | null | undefined;

/** TODO(api): replace with the real indexer / contract reads. Uses the design sample content for now. */
export async function loadDashboard(simulate?: Simulate): Promise<DashboardData> {
  await new Promise((r) => setTimeout(r, simulate === 'slow' ? 4000 : 600));
  if (simulate === 'error') throw new Error('Could not load the dashboard');
  if (simulate === 'empty') return { balances: { liquid: 0, savings: 0, savingsYield: 0, lifetimeYield: 0 }, invoices: [] };
  return { balances: sampleBalances, invoices: sampleInvoices };
}

/** Created and Funded invoices are "active". */
export function summarise(invoices: Invoice[]) {
  const active = invoices.filter((i) => i.status === 'Created' || i.status === 'Funded');
  return {
    activeCount: active.length,
    activeTotal: active.reduce((sum, i) => sum + i.amount, 0),
    accruedYield: invoices.filter((i) => i.status === 'Funded').reduce((sum, i) => sum + (i.accruedYield ?? 0), 0),
    recent: [...invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5)
  };
}
