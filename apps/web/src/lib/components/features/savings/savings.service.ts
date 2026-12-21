import { sampleBalances } from '$lib/fixtures/sample';

export type MovementKind = 'autosave' | 'withdrawal' | 'yield';

export interface SavingsMovement {
  id: string;
  kind: MovementKind;
  /** USDC. Positive = money in, negative = money out. Yield uses 4 decimals (D5). */
  amount: number;
  at: string; // ISO
  /** Set for auto-save movements. */
  invoiceId?: string;
}

export interface SavingsSummary {
  /** USDC the freelancer can withdraw today. */
  principal: number;
  /** Accrued yield, 4dp. */
  yield: number;
  lifetimeYield: number;
}

export interface SavingsData { summary: SavingsSummary; movements: SavingsMovement[]; }

/** Dev-only switches so every state can be checked: /savings?mock=empty | error | slow */
export type MockMode = 'empty' | 'error' | 'slow' | 'withdraw-error' | undefined;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// TODO(chain): replace the functions below with AmanaCore calls (savings balance, yield, movement events).
// Everything under features/savings talks to this file only, so the swap stays local.

export async function fetchSavings(mock?: MockMode): Promise<SavingsData> {
  await wait(mock === 'slow' ? 4000 : 700);
  if (mock === 'error') throw new Error('Savings could not be loaded');
  if (mock === 'empty') return { summary: { principal: 0, yield: 0, lifetimeYield: 0 }, movements: [] };
  return {
    summary: { principal: sampleBalances.savings, yield: sampleBalances.savingsYield, lifetimeYield: sampleBalances.lifetimeYield },
    // Design sample content (Foundation §7); timestamps for the two non-INV rows are illustrative.
    movements: [
      { id: 'm3', kind: 'yield', amount: 14.2731, at: '2026-12-08T00:00:00' },
      { id: 'm2', kind: 'withdrawal', amount: -100, at: '2026-12-03T16:05:00' },
      { id: 'm1', kind: 'autosave', amount: 45, at: '2026-12-01T09:30:00', invoiceId: 'INV-1041' }
    ]
  };
}

/** Step 1: the withdrawal is accepted. Step 2 (`settle`): it is confirmed. Two calls so the UI can show "processing". */
export async function submitWithdrawal(_amount: number, mock?: MockMode): Promise<void> {
  await wait(800);
  if (mock === 'withdraw-error') throw new Error('Withdrawal rejected');
}
export async function settleWithdrawal(): Promise<void> {
  await wait(2200);
}
