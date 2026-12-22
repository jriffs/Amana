import { Buffer } from 'buffer';
import { SmartAccountKit, IndexedDBStorage } from 'smart-account-kit';
import {
  Client,
  networks,
  type Config,
  type Invoice,
  type SavingsBalance,
  type CreateInvoiceResult
} from 'bindings';
// Option is from the SDK, not re-exported by bindings:
import type { Option } from '@stellar/stellar-sdk/contract';

const RPC = import.meta.env.PUBLIC_STELLAR_RPC_URL as string;
const PASSPHRASE =
  (import.meta.env.PUBLIC_STELLAR_NETWORK_PASSPHRASE as string) ||
  networks.testnet.networkPassphrase;
const CORE_ID =
  (import.meta.env.PUBLIC_AMANA_CORE_ID as string) || networks.testnet.contractId;

export function getKit() {
  return new SmartAccountKit({
    rpcUrl: RPC,
    networkPassphrase: PASSPHRASE,
    accountWasmHash: import.meta.env.PUBLIC_ACCOUNT_WASM_HASH,
    webauthnVerifierAddress: import.meta.env.PUBLIC_WEBAUTHN_VERIFIER,
    storage: new IndexedDBStorage(),
    relayerUrl: import.meta.env.PUBLIC_RELAYER_URL || undefined
  });
}

/* export async function getFreelancerAddress(opts?: { prompt?: boolean }): Promise<string> {
  const kit = getKit();
  const session = await kit.connectWallet(opts?.prompt ? { prompt: true } : undefined);
  if (!session?.contractId) throw new Error('Passkey smart account not connected');
  return session.contractId;
} */

function viewClient() {
  return new Client({
    contractId: CORE_ID,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC
  });
}

function unwrapResult<T>(r: unknown): T {
  if (r && typeof r === 'object') {
    const o = r as Record<string, unknown>;
    if (typeof o.unwrap === 'function') return (o.unwrap as () => T)();
    if ('ok' in o) return o.ok as T;
    if ('_ok' in o) return o._ok as T;
  }
  return r as T;
}

function unwrapOption<T>(r: unknown): T | null {
  if (r == null) return null;
  if (typeof r === 'object' && r !== null && 'tag' in r) {
    const o = r as { tag: string; values?: readonly [T] };
    return o.tag === 'Some' && o.values ? o.values[0] : null;
  }
  return r as T;
}

// ---------- Views ----------

export async function getConfig(): Promise<Config> {
  const tx = await viewClient().get_config();
  return tx.result as Config;
}

export async function getInvoice(id: number | bigint): Promise<Invoice> {
  const tx = await viewClient().get_invoice({ invoice_id: BigInt(id) });
  return unwrapResult<Invoice>(tx.result);
}

export async function getSavings(freelancer: string): Promise<SavingsBalance | null> {
  const tx = await viewClient().get_savings({ freelancer });
  return unwrapOption<SavingsBalance>(tx.result);
}

export async function getInvoiceIdByMuxed(muxedId: number | bigint): Promise<bigint | null> {
  const tx = await viewClient().get_invoice_id_by_muxed({ muxed_id: BigInt(muxedId) });
  return unwrapOption<bigint>(tx.result);
}

// ---------- Writes ----------

export async function createInvoiceOnChain(params: {
  freelancer: string;
  amount: bigint;
  saveBps: number;
  description: string;
  client?: string | null;
}): Promise<{ invoiceId: number; claimSecret: Uint8Array | string; muxedId: number }> {
  const kit = getKit();
  await getFreelancerAddress(); // ensure session

  const clientOpt: Option<string> = params.client ?? undefined; // None

  const result = await kit.executeAndSubmit(CORE_ID, 'create_invoice', [
    params.freelancer,
    params.amount,
    params.saveBps,
    params.description,
    clientOpt
  ]);

  const ret = (result as any).returnValue ?? (result as any).result ?? result;
  const native = ret as CreateInvoiceResult | any;

  return {
    invoiceId: Number(native.invoice_id ?? native.invoiceId ?? native[0]),
    claimSecret: native.claim_secret ?? native.claimSecret ?? native[1],
    muxedId: Number(native.muxed_id ?? native.muxedId ?? native[2])
  };
}

export async function cancelInvoiceOnChain(invoiceId: number | bigint) {
  const kit = getKit();
  await getFreelancerAddress();
  await kit.executeAndSubmit(CORE_ID, 'cancel_invoice', [BigInt(invoiceId)]);
}

export async function withdrawSavingsOnChain(freelancer: string, amount: bigint) {
  const kit = getKit();
  await getFreelancerAddress();
  await kit.executeAndSubmit(CORE_ID, 'withdraw_savings', [freelancer, amount]);
}

export async function releaseWithSecretOnChain(
  invoiceId: number | bigint,
  claimSecret: Uint8Array | string
) {
  const kit = getKit();
  const secretBuf =
    typeof claimSecret === 'string'
      ? Buffer.from(claimSecret.replace(/^0x/, ''), 'hex')
      : Buffer.from(claimSecret);

  await kit.executeAndSubmit(CORE_ID, 'release_with_secret', [
    BigInt(invoiceId),
    secretBuf
  ]);
}

export async function claimReleaserOnChain(
  invoiceId: number | bigint,
  client: string
) {
  const kit = getKit();
  // Client must be the Passkey smart account that is claiming releaser role
  await kit.executeAndSubmit(CORE_ID, 'claim_releaser', [
    BigInt(invoiceId),
    client
  ]);
}

/** Silent restore or prompt. Returns C... contract id of the Passkey smart account. */
export async function getFreelancerAddress(opts?: { prompt?: boolean }): Promise<string> {
  const kit = getKit();
  const session = await kit.connectWallet(opts?.prompt ? { prompt: true } : undefined);
  if (!session?.contractId) {
    throw new Error('Passkey smart account not connected');
  }
  return session.contractId;
}