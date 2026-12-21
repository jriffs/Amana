import { fetchSavings, settleWithdrawal, submitWithdrawal, type MockMode, type SavingsMovement, type SavingsSummary } from './savings.service';

export type LoadStatus = 'loading' | 'error' | 'ready';
export type WithdrawStatus = 'idle' | 'submitting' | 'pending';

export class SavingsStore {
  status = $state<LoadStatus>('loading');
  summary = $state<SavingsSummary>({ principal: 0, yield: 0, lifetimeYield: 0 });
  movements = $state<SavingsMovement[]>([]);
  withdrawal = $state<WithdrawStatus>('idle');

  isEmpty = $derived(this.summary.principal === 0 && this.movements.length === 0);
  /** Principal plus accrued yield, shown as the headline balance. */
  total = $derived(this.summary.principal + this.summary.yield);

  async load(mock?: MockMode) {
    this.status = 'loading';
    try {
      const data = await fetchSavings(mock);
      this.summary = data.summary;
      this.movements = data.movements;
      this.status = 'ready';
    } catch {
      this.status = 'error';
    }
  }

  /** Resolves true when the withdrawal is confirmed, false if it could not be submitted or confirmed. */
  async withdraw(amount: number, mock?: MockMode): Promise<boolean> {
    this.withdrawal = 'submitting';
    try {
      await submitWithdrawal(amount, mock);
      this.withdrawal = 'pending';
      await settleWithdrawal();
      this.summary = { ...this.summary, principal: Math.max(0, this.summary.principal - amount) };
      this.movements = [{ id: `w-${Date.now()}`, kind: 'withdrawal', amount: -amount, at: new Date().toISOString() }, ...this.movements];
      return true;
    } catch {
      return false;
    } finally {
      this.withdrawal = 'idle';
    }
  }
}
