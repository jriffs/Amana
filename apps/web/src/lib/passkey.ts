/**
 * Smart Account Kit singleton + wallet lifecycle helpers.
 *
 * All freelancer-facing mutations go through this kit so auth is
 * Passkey-based and submission is fee-sponsored via the relayer proxy.
 */

import { browser } from '$app/environment';
import { SmartAccountKit, IndexedDBStorage } from 'smart-account-kit';
import { config, acceptedWasmHashes } from './config';

let kit: SmartAccountKit | null = null;

export function getKit(): SmartAccountKit {
  if (!browser) {
    throw new Error('SmartAccountKit is browser-only');
  }
  if (!kit) {
    kit = new SmartAccountKit({
      rpcUrl: config.rpcUrl,
      networkPassphrase: config.networkPassphrase,
      accountWasmHash: config.accountWasmHash,
      acceptedWasmHashes,
      acceptedBirthWasmHashes: [config.accountWasmHash],
      webauthnVerifierAddress: config.webauthnVerifierAddress,
      // Same-origin proxy — server injects the real Channels API key
      relayerUrl: config.relayerProxyUrl,
      storage: new IndexedDBStorage(),
      rpName: config.rpName,
      sessionExpiryMs: 7 * 24 * 60 * 60 * 1000
    });
  }
  return kit;
}

export type WalletSession = {
  contractId: string;
  credentialId?: string;
};

/** Silent restore from IndexedDB session (no biometric prompt). */
export async function tryRestoreSession(): Promise<WalletSession | null> {
  const k = getKit();
  const result = await k.connectWallet();
  if (!result) return null;
  return {
    contractId: result.contractId,
    credentialId: (result as { credentialId?: string }).credentialId
  };
}

/** Create a new Passkey smart account and deploy it (gasless via relayer). */
export async function createPasskeyWallet(userLabel = 'freelancer'): Promise<WalletSession> {
  const k = getKit();
  const result = await k.createWallet(config.appName, userLabel, {
    autoSubmit: true,
    autoFund: true,
    nativeTokenContract: config.nativeTokenContract
  });
  return {
    contractId: result.contractId,
    credentialId: result.credentialId
  };
}

/** Explicit connect — prompts biometric / passkey picker. */
export async function connectPasskeyWallet(): Promise<WalletSession> {
  const k = getKit();
  const result = await k.connectWallet({ prompt: true });
  if (!result) {
    throw new Error('Passkey connection cancelled or failed');
  }
  return {
    contractId: result.contractId,
    credentialId: (result as { credentialId?: string }).credentialId
  };
}

export function disconnectWallet(): void {
  // Kit session is storage-backed; clear by reloading or future kit.disconnect()
  if (browser) {
    // Soft clear — next load will not restore if we wipe storage key
    // IndexedDBStorage uses a fixed DB; full logout can be refined later.
  }
  kit = null;
}

export function shortAddress(id: string, chars = 4): string {
  if (!id || id.length < chars * 2 + 2) return id;
  return `${id.slice(0, chars + 1)}…${id.slice(-chars)}`;
}
