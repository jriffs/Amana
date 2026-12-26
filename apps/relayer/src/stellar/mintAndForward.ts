import {
  Keypair,
  TransactionBuilder,
  rpc as StellarRpc,
  Contract,
  nativeToScVal,
  BASE_FEE,
  xdr,
} from '@stellar/stellar-sdk';
import { config } from '../config.js';
import { logger } from '../logger.js';

function hexToBytes(hex: string): Buffer {
  const h = hex.startsWith('0x') ? hex.slice(2) : hex;
  return Buffer.from(h, 'hex');
}

/**
 * CctpForwarder.mint_and_forward(message: Bytes, attestation: Bytes)
 * Mints USDC to forwarder and transfers to forwardRecipient (AmanaCore) from hook data.
 */
export async function callMintAndForward(
  messageHex: string,
  attestationHex: string
): Promise<string> {
  const secret = config.RELAYER_SECRET_KEY;
  if (!secret) throw new Error('RELAYER_SECRET_KEY not set');

  const kp = Keypair.fromSecret(secret);
  const server = new StellarRpc.Server(config.STELLAR_RPC_URL, { allowHttp: true });
  const account = await server.getAccount(kp.publicKey());

  const contract = new Contract(config.CCTP_FORWARDER_ID);
  const messageBytes = hexToBytes(messageHex);
  const attestationBytes = hexToBytes(attestationHex);

  const op = contract.call(
    'mint_and_forward',
    nativeToScVal(messageBytes, { type: 'bytes' }),
    nativeToScVal(attestationBytes, { type: 'bytes' })
  );

  let tx = new TransactionBuilder(account, {
    fee: String(Number(BASE_FEE) * 20), // mint+forward is heavy
    networkPassphrase: config.STELLAR_NETWORK_PASSPHRASE,
  })
    .addOperation(op)
    .setTimeout(180)
    .build();

  try {
    tx = await server.prepareTransaction(tx);
  } catch (e: any) {
    const msg = String(e?.message || e);
    // already used nonce / already minted → treat as success path upstream
    if (/already|used|nonce/i.test(msg)) {
      throw new Error(`forward_already_done: ${msg}`);
    }
    throw new Error(msg);
  }

  tx.sign(kp);

  const send = await server.sendTransaction(tx);
  if (send.status === 'ERROR') {
    const detail = send.errorResult?.toString() || 'send failed';
    logger.error({ send, detail }, 'mint_and_forward send error');
    throw new Error(detail);
  }

  const hash = send.hash;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const st = await server.getTransaction(hash);
    if (st.status === 'SUCCESS') return hash;
    if (st.status === 'FAILED') {
      throw new Error('mint_and_forward tx failed on-chain');
    }
  }
  throw new Error('mint_and_forward timeout');
}