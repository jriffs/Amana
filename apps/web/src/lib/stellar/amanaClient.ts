import {
  Contract,
  Address,
  nativeToScVal,
  scValToNative,
  xdr,
  rpc,
  TransactionBuilder,
  Networks,
  BASE_FEE,
  Operation
} from '@stellar/stellar-sdk';
import { SmartAccountKit, IndexedDBStorage } from 'smart-account-kit';

const RPC = import.meta.env.PUBLIC_STELLAR_RPC_URL;
const PASSPHRASE = import.meta.env.PUBLIC_STELLAR_NETWORK_PASSPHRASE;
const CORE_ID = import.meta.env.PUBLIC_AMANA_CORE_ID as string;

export const server = new rpc.Server(RPC, { allowHttp: RPC.startsWith('http://') });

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

/** Read-only helper: call a view method and decode result */
export async function callView<T>(fn: string, args: xdr.ScVal[] = []): Promise<T> {
  const contract = new Contract(CORE_ID);
  const account = await server.getAccount('GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF'); // dummy for sim
  // Prefer simulateTransaction for pure views
  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: PASSPHRASE
  })
    .addOperation(contract.call(fn, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim) || !rpc.Api.isSimulationSuccess(sim)) {
    throw new Error(`View ${fn} failed: ${JSON.stringify(sim)}`);
  }
  const retval = sim.result?.retval;
  if (!retval) throw new Error(`No retval for ${fn}`);
  return scValToNative(retval) as T;
}

// ---------- Views ----------

export async function getConfig() {
  return callView<{
    usdc: string;
    yield_adapter: string;
    next_invoice_id: bigint | number;
    admin: string;
    paused: boolean;
  }>('get_config');
}

export async function getInvoice(id: number | bigint) {
  return callView<any>('get_invoice', [nativeToScVal(id, { type: 'u64' })]);
}

export async function getSavings(freelancer: string) {
  return callView<any | null>('get_savings', [nativeToScVal(freelancer, { type: 'address' })]);
}

export async function getInvoiceIdByMuxed(muxedId: number | bigint) {
  return callView<number | bigint | null>('get_invoice_id_by_muxed', [
    nativeToScVal(muxedId, { type: 'u64' })
  ]);
}

// ---------- Writes via Smart Account Kit ----------

/** create_invoice → returns { invoice_id, claim_secret, muxed_id } */
export async function createInvoiceOnChain(params: {
  freelancer: string; // smart account contract ID (C...)
  amount: bigint;     // 7-decimal stroops-style (e.g. 10_0000000n = 10 USDC)
  saveBps: number;    // 0–10000
  description: string;
  client?: string | null;
}) {
  const kit = getKit();
  // Ensure session restored / connected
  const restored = await kit.restoreSession?.();
  if (!restored && !kit.getAddress?.()) {
    throw new Error('Passkey smart account not connected');
  }

  const args = [
    nativeToScVal(params.freelancer, { type: 'address' }),
    nativeToScVal(params.amount, { type: 'i128' }),
    nativeToScVal(params.saveBps, { type: 'u32' }),
    nativeToScVal(params.description, { type: 'string' }),
    params.client
      ? nativeToScVal(params.client, { type: 'address' }) // Some(Address)
      : nativeToScVal(null) // None — adjust to match your binding style if needed
  ];

  // Kit builds + signs (Passkey) + submits (relayer if configured)
  const result = await kit.executeAndSubmit(CORE_ID, 'create_invoice', args, {
    // autoSubmit: true is typical
  });

  // Parse return value from result (kit returns simulation / events / returnValue)
  // Shape depends on kit version; adjust decoding if needed:
  const ret = result.returnValue ?? result.result ?? result;
  const native = typeof ret === 'object' && ret._value !== undefined
    ? scValToNative(ret)
    : ret;

  return {
    invoiceId: Number(native.invoice_id ?? native[0]),
    claimSecret: native.claim_secret ?? native[1], // BytesN<32> → Uint8Array or hex
    muxedId: Number(native.muxed_id ?? native[2])
  };
}

export async function cancelInvoiceOnChain(invoiceId: number | bigint) {
  const kit = getKit();
  await kit.executeAndSubmit(CORE_ID, 'cancel_invoice', [
    nativeToScVal(invoiceId, { type: 'u64' })
  ]);
}

export async function withdrawSavingsOnChain(freelancer: string, amount: bigint) {
  const kit = getKit();
  await kit.executeAndSubmit(CORE_ID, 'withdraw_savings', [
    nativeToScVal(freelancer, { type: 'address' }),
    nativeToScVal(amount, { type: 'i128' })
  ]);
}

/** Release with one-time secret (no Passkey auth required on contract) */
export async function releaseWithSecretOnChain(invoiceId: number | bigint, claimSecret: Uint8Array | string) {
  // Can be submitted by any account / relayer; for demo use kit or a simple key
  const kit = getKit();
  const secretScVal =
    typeof claimSecret === 'string'
      ? nativeToScVal(Buffer.from(claimSecret.replace(/^0x/, ''), 'hex'), { type: 'bytes' })
      : nativeToScVal(Buffer.from(claimSecret), { type: 'bytes' });

  await kit.executeAndSubmit(CORE_ID, 'release_with_secret', [
    nativeToScVal(invoiceId, { type: 'u64' }),
    secretScVal
  ]);
}