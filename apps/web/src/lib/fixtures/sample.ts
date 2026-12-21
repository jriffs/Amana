import type { Invoice } from '$lib/types';

/** Design sample content (Foundation Section 7). Use for dev, Storybook-style galleries and tests only. */
export const sampleUser = { name: 'Adaeze Okafor', device: 'iPhone 15 · Face ID' };

export const sampleBalances = { liquid: 1240.5, savings: 860.0, savingsYield: 14.2731, lifetimeYield: 31.882 };

export const sampleInvoices: Invoice[] = [
  { id: 'INV-1042', amount: 1000, saveRatio: 20, status: 'Funded', description: 'Brand identity — milestone 2', client: 'Northwind Studio', createdAt: '2026-12-02T09:10:00', fundedAt: '2026-12-05T14:20:00', accruedYield: 2.184 },
  { id: 'INV-1041', amount: 450, saveRatio: 10, status: 'Released', description: 'Landing page copy', createdAt: '2026-11-20T10:00:00', fundedAt: '2026-11-24T10:00:00', releasedAt: '2026-12-01T10:00:00' },
  { id: 'INV-1043', amount: 300, saveRatio: 0, status: 'Created', description: 'Logo revisions', createdAt: '2026-12-16T10:00:00' },
  { id: 'INV-1039', amount: 120, saveRatio: 20, status: 'Cancelled', description: 'Duplicate invoice', createdAt: '2026-11-10T10:00:00', cancelledAt: '2026-11-10T10:30:00' }
];

/** Dev only. The real claim secret is shown ONLY on invoice-created and Invoice Detail, never in lists. */
export const sampleClaimSecret = 'amn_7Kq2-xP9dVm4Z';
export const samplePayLink = 'https://amana.app/pay/INV-1042';
