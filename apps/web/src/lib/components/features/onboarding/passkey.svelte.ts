import { sampleUser } from '$lib/fixtures/sample';
import { getKit } from '$lib/stellar/amanaClient';
import { useLive } from '$lib/stellar/liveFlag';

export type PasskeyMode = 'create' | 'signin';
export type FlowStep = 'idle' | 'waiting' | 'success' | 'cancelled' | 'unsupported' | 'error';
export type FailureKind = 'cancelled' | 'unsupported' | 'network';

export class PasskeyFailure extends Error {
  constructor(public kind: FailureKind) { super(kind); }
}

/** Everything the screen needs from the Passkey layer. Swap the mock for the Smart Account Kit adapter later. */
export interface PasskeyAdapter {
  isSupported(): Promise<boolean>;
  authenticate(mode: PasskeyMode, signal: AbortSignal): Promise<{ device?: string }>;
}

/** Real browser capability check, for the production adapter to reuse. */
export async function platformSupportsPasskeys(): Promise<boolean> {
  if (typeof window === 'undefined' || !('PublicKeyCredential' in window)) return false;
  try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}

/** TODO(auth): replace with the Smart Account Kit adapter (create / connect a Passkey Smart Account).
 *  `simulate` (dev only, from ?simulate=) previews the failure states: cancel | network | unsupported. */
export function createMockAdapter(simulate?: string | null): PasskeyAdapter {
  return {
    async isSupported() {
      return simulate !== 'unsupported';
    },
    authenticate(_mode, signal) {
      return new Promise((resolve, reject) => {
        const t = setTimeout(() => {
          if (simulate === 'cancel') reject(new PasskeyFailure('cancelled'));
          else if (simulate === 'network') reject(new PasskeyFailure('network'));
          else resolve({ device: sampleUser.device });
        }, 1400);
        signal.addEventListener('abort', () => {
          clearTimeout(t);
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    }
  };
}


export function createLiveAdapter(): PasskeyAdapter {
  const kit = getKit();
  return {
    async isSupported() {
      return platformSupportsPasskeys();
    },
    async authenticate(mode, _signal) {
      if (mode === 'create') {
        await kit.createWallet('Amana', 'freelancer', { autoSubmit: true });
        return { device: 'Passkey · Smart Account' };
      }
      // sign-in: silent restore, or prompt if none
      let session = await kit.connectWallet();
      if (!session) {
        session = await kit.connectWallet({ prompt: true });
      }
      if (!session?.contractId) throw new PasskeyFailure('network');
      return { device: 'Passkey · Smart Account' };
    }
  };
}

/** Factory used by the welcome page — pass simulate from the URL there. */
export function createPasskeyAdapter(simulate?: string | null): PasskeyAdapter {
  return useLive() ? createLiveAdapter() : createMockAdapter(simulate);
}

// In the welcome page / route that constructs PasskeyFlow:
// const adapter = useLive() ? createLiveAdapter() : createMockAdapter(simulate);

/** Small state machine behind /welcome: idle → waiting → success | cancelled | unsupported | error. */
export class PasskeyFlow {
  step = $state<FlowStep>('idle');
  mode = $state<PasskeyMode>('create');
  device = $state<string | undefined>(undefined);
  #adapter: PasskeyAdapter;
  #ctrl: AbortController | undefined;

  constructor(adapter: PasskeyAdapter) { this.#adapter = adapter; }

  async start(mode: PasskeyMode) {
    this.#ctrl?.abort();
    const ctrl = new AbortController();
    this.#ctrl = ctrl;
    this.mode = mode;
    this.step = 'waiting';
    try {
      if (!(await this.#adapter.isSupported())) throw new PasskeyFailure('unsupported');
      const result = await this.#adapter.authenticate(mode, ctrl.signal);
      if (ctrl !== this.#ctrl) return;
      this.device = result.device;
      this.step = 'success';
    } catch (e) {
      if (ctrl !== this.#ctrl) return; // superseded or cancelled by the user
      if (e instanceof PasskeyFailure) this.step = e.kind === 'network' ? 'error' : e.kind;
      else if (e instanceof DOMException && e.name === 'NotAllowedError') this.step = 'cancelled'; // browser prompt dismissed
      else this.step = 'error';
    }
  }

  retry() { return this.start(this.mode); }
  cancel() { this.#ctrl?.abort(); this.#ctrl = undefined; this.step = 'cancelled'; }
  reset() { this.#ctrl?.abort(); this.#ctrl = undefined; this.step = 'idle'; }
}
