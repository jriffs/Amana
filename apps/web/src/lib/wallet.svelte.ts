/**
 * Reactive wallet store (Svelte 5 runes).
 * Holds the connected Passkey smart-account address for the session.
 */

import { browser } from '$app/environment';
import {
  tryRestoreSession,
  createPasskeyWallet,
  connectPasskeyWallet,
  type WalletSession
} from './passkey';

class WalletState {
  session = $state<WalletSession | null>(null);
  loading = $state(false);
  error = $state<string | null>(null);
  ready = $state(false);

  get connected(): boolean {
    return !!this.session?.contractId;
  }

  get address(): string | null {
    return this.session?.contractId ?? null;
  }

  async init() {
    if (!browser) return;
    this.loading = true;
    this.error = null;
    try {
      const restored = await tryRestoreSession();
      this.session = restored;
    } catch (e) {
      console.warn('Session restore failed', e);
      this.session = null;
    } finally {
      this.loading = false;
      this.ready = true;
    }
  }

  async create() {
    this.loading = true;
    this.error = null;
    try {
      this.session = await createPasskeyWallet();
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Failed to create wallet';
      throw e;
    } finally {
      this.loading = false;
    }
  }

  async connect() {
    this.loading = true;
    this.error = null;
    try {
      this.session = await connectPasskeyWallet();
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Failed to connect wallet';
      throw e;
    } finally {
      this.loading = false;
    }
  }

  disconnect() {
    this.session = null;
  }
}

export const wallet = new WalletState();
