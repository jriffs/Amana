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
import { env } from '$env/dynamic/public';
import type { Option } from '@stellar/stellar-sdk/contract';

const RPC = (env.PUBLIC_STELLAR_RPC_URL as string) || 'https://soroban-testnet.stellar.org';
const PASSPHRASE =
  (env.PUBLIC_STELLAR_NETWORK_PASSPHRASE as string) ||
  networks.testnet.networkPassphrase;
const CORE_ID =
  (env.PUBLIC_AMANA_CORE_ID as string) || networks.testnet.contractId;

/** stellar-accounts v0.8.0 + prior builds accepted for connect/sign */
const ACCOUNT_WASM_HASH =
  (env.PUBLIC_ACCOUNT_WASM_HASH as string) ||
  'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1';

const WEBAUTHN_VERIFIER =
  (env.PUBLIC_WEBAUTHN_VERIFIER_ADDRESS as string) ||
  (env.PUBLIC_WEBAUTHN_VERIFIER as string) || // legacy alias
  '';

const RELAYER_URL = (env.PUBLIC_RELAYER_URL as string) || '/api/relayer';

const NATIVE_TOKEN =
  (env.PUBLIC_NATIVE_TOKEN_CONTRACT as string) ||
  'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';

const ACCEPTED_WASM_HASHES = [
  'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1', // v0.8.0
  '203e2970d9fed24fb5fca2e0aeebb3c1e4648b76dd6601567178e6474c9fec6f', // v0.7.3
  '1b5f4534a76322da2ad7c745f6900857a6802b0ca79850c35a03561df997785a'  // older
];

let kitSingleton: SmartAccountKit | null = null;

function assertKitConfig() {
  if (!ACCOUNT_WASM_HASH || ACCOUNT_WASM_HASH.length < 60) {
    throw new Error(
      'PUBLIC_ACCOUNT_WASM_HASH is missing or invalid. Set it in apps/web/.env'
    );
  }
  if (!WEBAUTHN_VERIFIER || !WEBAUTHN_VERIFIER.startsWith('C')) {
    throw new Error(
      'PUBLIC_WEBAUTHN_VERIFIER_ADDRESS is missing or invalid (got: ' +
        JSON.stringify(WEBAUTHN_VERIFIER || '(empty)') +
        '). Must be a C… contract address, not the string "auth".'
    );
  }
}

/** Singleton Smart Account Kit. Safe to call from browser only. */
export function getKit(): SmartAccountKit {
  if (typeof window === 'undefined') {
    throw new Error('SmartAccountKit is browser-only');
  }
  if (!kitSingleton) {
    assertKitConfig();
    kitSingleton = new SmartAccountKit({
      rpcUrl: RPC,
      networkPassphrase: PASSPHRASE,
      accountWasmHash: ACCOUNT_WASM_HASH,
      acceptedWasmHashes: ACCEPTED_WASM_HASHES,
      acceptedBirthWasmHashes: [ACCOUNT_WASM_HASH],
      webauthnVerifierAddress: WEBAUTHN_VERIFIER,
      storage: new IndexedDBStorage(),
      relayerUrl: RELAYER_URL,
      rpName: 'Amana',
      sessionExpiryMs: 7 * 24 * 60 * 60 * 1000
    });
  }
  return kitSingleton;
}

export function getNativeTokenContract(): string {
  return NATIVE_TOKEN;
}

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

/**
 * Create invoice on-chain via Passkey smart account.
 * Uses bindings for correct XDR encoding, kit for auth + fee sponsorship.
 */
export async function createInvoiceOnChain(params: {
  freelancer: string;
  amount: bigint;
  saveBps: number;
  description: string;
  client?: string | null;
}): Promise<{ invoiceId: number; claimSecret: Uint8Array | string; muxedId: number }> {
  const kit = getKit();
  const freelancer = await getFreelancerAddress(); // C… of the Passkey account

  // Named args — matches generated bindings signature exactly
  // client: Option<string> → omit / undefined = None
  const clientArg =
    params.client && params.client.length > 0 ? params.client : undefined;

  const amana = new Client({
    contractId: CORE_ID,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC,
    // Public key / auth is handled by the kit after we assemble
  });

  console.info('[createInvoiceOnChain] building', {
    core: CORE_ID,
    freelancer,
    amount: params.amount.toString(),
    saveBps: params.saveBps,
    description: params.description,
    client: clientArg ?? null
  });

  // 1) Assemble + simulate with correct types (bindings does Option/String/i128)
  const assembled = await amana.create_invoice(
    {
      freelancer,
      amount: params.amount,
      save_bps: params.saveBps,
      description: params.description || 'Invoice',
      client: clientArg // undefined = None
    },
    {
      // Simulation needs a source; kit will replace auth/sign
      fee: "1000000"
    }
  );

  // If simulation already failed at this stage, surface it
  if ((assembled as any).simulation?.error) {
    console.error('[createInvoiceOnChain] assemble sim error', (assembled as any).simulation);
    throw new Error(
      `Simulation failed while building create_invoice: ${JSON.stringify((assembled as any).simulation.error)}`
    );
  }

  // 2) Sign auth entries (passkey) + submit via relayer
  // Prefer signAndSubmit when you already have an AssembledTransaction
  const result = await kit.signAndSubmit(assembled as any);

  const anyResult = result as any;
  if (anyResult && anyResult.success === false) {
    const err = anyResult.error;
    const msg =
      (err && (err.message || err.code || JSON.stringify(err))) ||
      'signAndSubmit failed';
    console.error('[createInvoiceOnChain] submit failed', anyResult);
    throw new Error(String(msg));
  }

  // 3) Return value from simulation / success payload
  // Bindings Result type: often { result: { unwrap() } } or raw CreateInvoiceResult
  let ret: any =
    anyResult?.returnValue ??
    anyResult?.result ??
    (assembled as any).result ??
    null;

  // Unwrap Result<CreateInvoiceResult> if present
  if (ret && typeof ret === 'object') {
    if (typeof ret.unwrap === 'function') {
      try {
        ret = ret.unwrap();
      } catch (e) {
        console.error('[createInvoiceOnChain] Result.unwrap failed', e);
        throw new Error('create_invoice returned Err — check contract state / auth');
      }
    } else if ('ok' in ret) {
      ret = ret.ok;
    } else if ('_ok' in ret) {
      ret = ret._ok;
    }
  }

  console.info('[createInvoiceOnChain] parsed return', ret);

  const invoiceId = Number(ret?.invoice_id ?? ret?.invoiceId);
  const claimSecret = ret?.claim_secret ?? ret?.claimSecret;
  const muxedId = Number(ret?.muxed_id ?? ret?.muxedId ?? invoiceId);

  if (!Number.isFinite(invoiceId) || invoiceId <= 0) {
    throw new Error(
      'Tx may have succeeded but return value could not be parsed. See console raw return.'
    );
  }

  return {
    invoiceId,
    claimSecret: claimSecret ?? new Uint8Array(32),
    muxedId: Number.isFinite(muxedId) && muxedId > 0 ? muxedId : invoiceId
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

export async function claimReleaserOnChain(invoiceId: number | bigint, client: string) {
  const kit = getKit();
  await kit.executeAndSubmit(CORE_ID, 'claim_releaser', [BigInt(invoiceId), client]);
}

/** Silent restore or prompt. Returns C… contract id of the Passkey smart account. */
export async function getFreelancerAddress(opts?: { prompt?: boolean }): Promise<string> {
  const kit = getKit();
  const session = await kit.connectWallet(opts?.prompt ? { prompt: true } : undefined);
  if (!session?.contractId) {
    throw new Error('Passkey smart account not connected');
  }
  return session.contractId;
}