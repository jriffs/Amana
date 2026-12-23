import { sampleUser } from '$lib/fixtures/sample';
import { getKit, getNativeTokenContract } from '$lib/stellar/amanaClient';
import { useLive } from '$lib/stellar/liveFlag';

export type PasskeyMode = 'create' | 'signin';
export type FlowStep = 'idle' | 'waiting' | 'success' | 'cancelled' | 'unsupported' | 'error';
export type FailureKind = 'cancelled' | 'unsupported' | 'network';

export class PasskeyFailure extends Error {
  constructor(public kind: FailureKind, message?: string) {
    super(message ?? kind);
  }
}

/** Everything the screen needs from the Passkey layer. */
export interface PasskeyAdapter {
  isSupported(): Promise<boolean>;
  authenticate(mode: PasskeyMode, signal: AbortSignal): Promise<{ device?: string }>;
}

/** Real browser capability check. */
export async function platformSupportsPasskeys(): Promise<boolean> {
  if (typeof window === 'undefined' || !('PublicKeyCredential' in window)) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Dev-only mock for ?simulate=cancel|network|unsupported */
export function createMockAdapter(simulate?: string | null): PasskeyAdapter {
  return {
    async isSupported() {
      return simulate !== 'unsupported';
    },
    authenticate(_mode, signal) {
      return new Promise((resolve, reject) => {
        const t = setTimeout(() => {
          if (simulate === 'cancel') reject(new PasskeyFailure('cancelled'));
          else if (simulate === 'network') reject(new PasskeyFailure('network', 'Simulated network failure'));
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
  return {
    async isSupported() {
      return platformSupportsPasskeys();
    },
    async authenticate(mode, _signal) {
      const kit = getKit();

      if (mode === 'create') {
        const result = await kit.createWallet('Amana', 'freelancer', {
          autoSubmit: true,
          autoFund: true,
          nativeTokenContract: getNativeTokenContract()
        });
        if (!result?.contractId) {
          throw new PasskeyFailure('network', 'createWallet returned no contractId');
        }
        console.info('[Passkey] created', result.contractId);
        return { device: 'Passkey · Smart Account' };
      }

      // sign-in: silent restore, then explicit prompt
      let session = await kit.connectWallet();
      if (!session) {
        session = await kit.connectWallet({ prompt: true });
      }
      if (!session?.contractId) {
        throw new PasskeyFailure(
          'network',
          'No Passkey smart account found for this browser. Create an account first, or use the same device/passkey you registered with.'
        );
      }
      console.info('[Passkey] connected', session.contractId);
      return { device: 'Passkey · Smart Account' };
    }
  };
}

export function createPasskeyAdapter(simulate?: string | null): PasskeyAdapter {
  return useLive() ? createLiveAdapter() : createMockAdapter(simulate);
}

/** State machine: idle → waiting → success | cancelled | unsupported | error */
export class PasskeyFlow {
  step = $state<FlowStep>('idle');
  mode = $state<PasskeyMode>('create');
  device = $state<string | undefined>(undefined);
  /** Last error message for the error screen / console */
  lastError = $state<string | undefined>(undefined);
  #adapter: PasskeyAdapter;
  #ctrl: AbortController | undefined;

  constructor(adapter: PasskeyAdapter) {
    this.#adapter = adapter;
  }

  async start(mode: PasskeyMode) {
    this.#ctrl?.abort();
    const ctrl = new AbortController();
    this.#ctrl = ctrl;
    this.mode = mode;
    this.step = 'waiting';
    this.lastError = undefined;

    try {
      if (!(await this.#adapter.isSupported())) {
        throw new PasskeyFailure('unsupported');
      }
      const result = await this.#adapter.authenticate(mode, ctrl.signal);
      if (ctrl !== this.#ctrl) return;
      this.device = result.device;
      this.step = 'success';
    } catch (e) {
      if (ctrl !== this.#ctrl) return;

      // Always log the real error — this is what you were missing
      console.error('[PasskeyFlow]', e);

      if (e instanceof PasskeyFailure) {
        this.lastError = e.message;
        this.step = e.kind === 'network' ? 'error' : e.kind;
      } else if (e instanceof DOMException && e.name === 'NotAllowedError') {
        this.step = 'cancelled';
      } else if (e instanceof DOMException && e.name === 'AbortError') {
        this.step = 'cancelled';
      } else {
        this.lastError = e instanceof Error ? e.message : String(e);
        this.step = 'error';
      }
    }
  }

  retry() {
    return this.start(this.mode);
  }
  cancel() {
    this.#ctrl?.abort();
    this.#ctrl = undefined;
    this.step = 'cancelled';
  }
  reset() {
    this.#ctrl?.abort();
    this.#ctrl = undefined;
    this.step = 'idle';
    this.lastError = undefined;
  }
}