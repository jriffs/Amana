import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { Keypair, TransactionBuilder, Operation, Networks, rpc as StellarRpc, nativeToScVal, Address, Contract, xdr } from '@stellar/stellar-sdk';
import { env as priv } from '$env/dynamic/private';
import { env as pub } from '$env/dynamic/public';

export const POST: RequestHandler = async ({ request }) => {
  const body = await request.json();
  const muxedId = BigInt(body.muxedId);
  const amount7 = BigInt(body.amount7);

  const secret = priv.RELAYER_SECRET_KEY;
  if (!secret) throw error(500, 'RELAYER_SECRET_KEY not set');

  const kp = Keypair.fromSecret(secret);
  const rpcUrl = pub.PUBLIC_STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org';
  const coreId = pub.PUBLIC_AMANA_CORE_ID!;
  const server = new StellarRpc.Server(rpcUrl);

  // Prefer generated bindings Client + sign with kp; sketch:
  // Use stellar contract invoke pattern via JS:
  // Build invokeHostFunction for on_deposit — or use bindings Client with signTransaction.

  // Minimal approach: shell out is not available in browser server easily.
  // Use Contract client from bindings with custom signTransaction:

  const { Client } = await import('bindings');
  const client = new Client({
    contractId: coreId,
    networkPassphrase: Networks.TESTNET,
    rpcUrl,
    publicKey: kp.publicKey(),
    signTransaction: async (xdrTx: string) => {
      const tx = TransactionBuilder.fromXDR(xdrTx, Networks.TESTNET);
      tx.sign(kp);
      return { signedTxXdr: tx.toXDR() };
    }
  });

  const tx = await client.on_deposit({ muxed_id: muxedId, amount: amount7 });
  const sent = await tx.signAndSend();
  return json({ ok: true, result: sent });
};