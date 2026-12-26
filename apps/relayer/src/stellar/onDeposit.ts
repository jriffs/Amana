import {
  Keypair,
  TransactionBuilder,
  Networks,
  rpc as StellarRpc,
  Contract,
  nativeToScVal,
  scValToNative,
  BASE_FEE
} from '@stellar/stellar-sdk';
import { config } from '../config.js';
import { logger } from '../logger.js';

/** Map contract error codes → readable names */
const CONTRACT_ERRORS: Record<number, string> = {
  1: 'NotInitialized',
  2: 'AlreadyInitialized',
  3: 'Unauthorized',
  4: 'InvoiceNotFound',
  5: 'InvalidStatus',
  6: 'InvalidAmount',
  7: 'InvalidSaveBps',
  8: 'ClaimSecretUsed',
  9: 'ClaimSecretMismatch',
  10: 'InsufficientBalance', // USDC not yet on AmanaCore
  11: 'Paused',
  12: 'MuxedCollision',
  13: 'AmountMismatch',
  14: 'AlreadyReleased'
};

function explainContractError(msg: string): string {
  const m = msg.match(/Error\(Contract,\s*#(\d+)\)/);
  if (!m) return msg;
  const code = Number(m[1]);
  const name = CONTRACT_ERRORS[code] ?? `Unknown(${code})`;
  return `${msg} → ${name}`;
}

/** Resolve muxed_id → invoice.amount (7-dec units) via get_invoice_id_by_muxed + get_invoice */
export async function getInvoiceAmountByMuxed(muxedId: bigint): Promise<bigint | null> {
  const server = new StellarRpc.Server(config.STELLAR_RPC_URL, { allowHttp: true });
  const contract = new Contract(config.AMANA_CORE_ID);

  // get_invoice_id_by_muxed(u64) -> Option<u64>
  const idTx = new TransactionBuilder(
    new (await import('@stellar/stellar-sdk')).Account(
      // ephemeral account for simulation only — use a funded key's account snapshot
      Keypair.fromSecret(config.RELAYER_SECRET_KEY!).publicKey(),
      '0'
    ),
    { fee: BASE_FEE, networkPassphrase: config.STELLAR_NETWORK_PASSPHRASE }
  );
  // Simpler: use server.simulateTransaction with a built op

  const source = await server.getAccount(
    Keypair.fromSecret(config.RELAYER_SECRET_KEY!).publicKey()
  );

  let tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: config.STELLAR_NETWORK_PASSPHRASE
  })
    .addOperation(
      contract.call('get_invoice_id_by_muxed', nativeToScVal(muxedId, { type: 'u64' }))
    )
    .setTimeout(30)
    .build();

  const sim1 = await server.simulateTransaction(tx);
  if (StellarRpc.Api.isSimulationError(sim1) || !('result' in sim1) || !sim1.result) {
    return null;
  }
  const invoiceIdRaw = scValToNative(sim1.result.retval);
  if (invoiceIdRaw == null) return null;
  const invoiceId = BigInt(invoiceIdRaw);

  tx = new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: config.STELLAR_NETWORK_PASSPHRASE
  })
    .addOperation(contract.call('get_invoice', nativeToScVal(invoiceId, { type: 'u64' })))
    .setTimeout(30)
    .build();

  const sim2 = await server.simulateTransaction(tx);
  if (StellarRpc.Api.isSimulationError(sim2) || !('result' in sim2) || !sim2.result) {
    return null;
  }
  const inv = scValToNative(sim2.result.retval) as { amount?: string | number | bigint };
  if (inv?.amount == null) return null;
  return BigInt(inv.amount);
}

export async function callOnDeposit(muxedId: bigint, amount7: bigint): Promise<string> {
  const secret = config.RELAYER_SECRET_KEY;
  if (!secret) throw new Error('RELAYER_SECRET_KEY not set');

  const kp = Keypair.fromSecret(secret);
  const server = new StellarRpc.Server(config.STELLAR_RPC_URL, { allowHttp: true });
  const account = await server.getAccount(kp.publicKey());

  const contract = new Contract(config.AMANA_CORE_ID);
  const op = contract.call(
    'on_deposit',
    nativeToScVal(muxedId, { type: 'u64' }),
    nativeToScVal(amount7, { type: 'i128' })
  );

  let tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: config.STELLAR_NETWORK_PASSPHRASE
  })
    .addOperation(op)
    .setTimeout(180)
    .build();

  try {
    tx = await server.prepareTransaction(tx);
  } catch (e: any) {
    const msg = explainContractError(String(e?.message || e));
    // InsufficientBalance (#10): USDC not on core yet — leave pending for retry
    if (msg.includes('#10') || msg.includes('InsufficientBalance')) {
      throw new Error(`pending_funds: ${msg}`);
    }
    throw new Error(msg);
  }

  tx.sign(kp);

  const send = await server.sendTransaction(tx);
  if (send.status === 'ERROR') {
    const detail = explainContractError(send.errorResult?.toString() || 'send failed');
    logger.error({ send, detail }, 'on_deposit send error');
    throw new Error(detail);
  }

  const hash = send.hash;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const st = await server.getTransaction(hash);
    if (st.status === 'SUCCESS') return hash;
    if (st.status === 'FAILED') {
      throw new Error(explainContractError('on_deposit tx failed'));
    }
  }
  throw new Error('on_deposit timeout');
}