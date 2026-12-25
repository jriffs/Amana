import { claimWithPasskey, confirmPayment, connectWallet, fetchPublicInvoice, InvalidSecretError, readWallet, releaseFunds, sendPayment, switchWalletNetwork, type PayMock, type PublicInvoice } from './pay.service';

export class PayStore {
  load = $state<'loading' | 'ready' | 'not-found' | 'error'>('loading');
  invoice = $state<PublicInvoice | null>(null);
  network = $state('base');
  wallet = $state<'disconnected' | 'connecting' | 'connected'>('disconnected');
  address = $state<string | null>(null);
  chainOk = $state(true);
  balance = $state<number | null>(null);
  reading = $state(false);
  payment = $state<'idle' | 'signing' | 'processing' | 'funded'>('idle');
  switching = $state(false);

  /** The invoice was already Funded or Released when the page opened. */
  paidBefore = $derived(this.invoice?.status === 'Funded' || this.invoice?.status === 'Released');
  needsSwitch = $derived(this.wallet === 'connected' && !this.reading && !this.chainOk);
  insufficient = $derived(this.wallet === 'connected' && !this.reading && this.chainOk && this.balance !== null && !!this.invoice && this.balance < this.invoice.amount);
  canPay = $derived(this.wallet === 'connected' && !this.reading && this.chainOk && !this.insufficient && this.payment === 'idle');

  async loadInvoice(id: string, mock: PayMock, intent: 'pay' | 'release' = 'pay') {
    this.load = 'loading';
    try {
      const r = await fetchPublicInvoice(id, mock, intent);
      if (r.kind === 'not-found') { this.load = 'not-found'; return; }
      this.invoice = r.invoice;
      this.load = 'ready';
    } catch { this.load = 'error'; }
  }

  async connect(mock: PayMock) {
    this.wallet = 'connecting';
    try {
      this.address = (await connectWallet()).address;
      this.wallet = 'connected';
      await this.refresh(mock);
    } catch { this.wallet = 'disconnected'; }
  }

  async refresh(mock: PayMock) {
    if (!this.address) return;
    this.reading = true;
    try {
      const r = await readWallet(this.address, this.network, mock);
      this.chainOk = r.onNetwork; this.balance = r.balance;
    } finally { this.reading = false; }
  }

  async switchNetwork(mock: PayMock) {
    this.switching = true;
    try { await switchWalletNetwork(); await this.refresh(mock); } finally { this.switching = false; }
  }

  /** Resolves true when the invoice is Funded. */
  async pay(mock: PayMock): Promise<boolean> {
    if (!this.invoice) return false;
    this.payment = 'signing';
    try {
      const sendResult = await sendPayment(this.invoice, this.network, mock);
      this.payment = 'processing';
      await confirmPayment(this.invoice, sendResult);
      this.payment = 'funded';
      return true;
    } catch (e) {
      console.error(e);
      this.payment = 'idle';
      return false;
    }
  }

  async paySimulate(): Promise<boolean> {
    if (!this.invoice) return false;
    this.payment = 'processing';
    try {
      await confirmPayment(this.invoice, { mode: 'simulate' });
      this.payment = 'funded';
      return true;
    } catch {
      this.payment = 'idle';
      return false;
    }
  }
}

export class ReleaseStore {
  method = $state('passkey');
  claimed = $state(false);
  claiming = $state(false);
  secret = $state('');
  secretError = $state<string | undefined>(undefined);
  status = $state<'idle' | 'releasing' | 'released'>('idle');

  canRelease = $derived(this.status === 'idle' && (this.method === 'passkey' ? this.claimed : this.secret.trim().length > 0));

  async claim() {
    this.claiming = true;
    try { await claimWithPasskey(); this.claimed = true; } finally { this.claiming = false; }
  }

  async release(id: string, mock: PayMock): Promise<'ok' | 'invalid' | 'error'> {
    this.status = 'releasing';
    try {
      await releaseFunds(id, this.method === 'passkey' ? { method: 'passkey' } : { method: 'secret', secret: this.secret }, mock);
      this.status = 'released';
      return 'ok';
    } catch (e) {
      this.status = 'idle';
      if (e instanceof InvalidSecretError) { this.secretError = 'Claim secret is invalid or already used'; return 'invalid'; }
      return 'error';
    }
  }
}
