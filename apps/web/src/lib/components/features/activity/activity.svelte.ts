import { fetchActivity, type ActivityEvent, type ActivityMock } from './activity.service';

export type ActivityFilter = 'all' | 'invoice' | 'savings';

export class ActivityStore {
  status = $state<'loading' | 'error' | 'ready'>('loading');
  events = $state<ActivityEvent[]>([]);
  filter = $state<string>('all');

  counts = $derived({
    all: this.events.length,
    invoice: this.events.filter((e) => e.type === 'invoice').length,
    savings: this.events.filter((e) => e.type === 'savings').length
  });
  visible = $derived(this.filter === 'all' ? this.events : this.events.filter((e) => e.type === this.filter));

  async load(mock?: ActivityMock) {
    this.status = 'loading';
    try { this.events = await fetchActivity(mock); this.status = 'ready'; } catch { this.status = 'error'; }
  }
}
