import {
  Keypair,
  TransactionBuilder,
  Networks,
  rpc as StellarRpc,
  Contract,
  nativeToScVal,
  BASE_FEE,
  Account
} from '@stellar/stellar-sdk';
import { config } from '../config.js';
import { logger } from '../logger.js';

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

  // Simulate + prepare
  tx = await server.prepareTransaction(tx);
  tx.sign(kp);

  const send = await server.sendTransaction(tx);
  if (send.status === 'ERROR') {
    logger.error({ send }, 'on_deposit send error');
    throw new Error(send.errorResult?.toString() || 'send failed');
  }

  // Wait for success
  const hash = send.hash;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const st = await server.getTransaction(hash);
    if (st.status === 'SUCCESS') return hash;
    if (st.status === 'FAILED') throw new Error('on_deposit tx failed');
  }
  throw new Error('on_deposit timeout');
}