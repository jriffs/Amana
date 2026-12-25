import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
  Keypair,
  TransactionBuilder,
  Networks,
  rpc as StellarRpc,
  Operation,
  Asset,
  BASE_FEE
} from '@stellar/stellar-sdk';
import { env as priv } from '$env/dynamic/private';
import { env as pub } from '$env/dynamic/public';

export const POST: RequestHandler = async ({ request }) => {
  const body = await request.json();
  const muxedId = BigInt(body.muxedId);
  const amount7 = BigInt(body.amount7);
  const skipTransfer = Boolean(body.skipTransfer); // true only when CCTP already minted

  const secret = priv.RELAYER_SECRET_KEY;
  if (!secret) throw error(500, 'RELAYER_SECRET_KEY not set');

  const kp = Keypair.fromSecret(secret);
  const rpcUrl = pub.PUBLIC_STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org';
  const coreId = pub.PUBLIC_AMANA_CORE_ID!;
  const usdcSac = pub.PUBLIC_USDC_SAC!;
  const server = new StellarRpc.Server(rpcUrl);
  const network = Networks.TESTNET;

  // 1) Optional: move USDC from relayer → AmanaCore (simulate / force-fund)
  if (!skipTransfer) {
    const account = await server.getAccount(kp.publicKey());
    // Classic SAC payment via contract invoke is preferred; simplest path for demo:
    // use bindings Client transfer if available. Fallback: Contract.call via bindings below.
    // We'll do transfer inside the same bindings client pattern.
  }

  const { Client } = await import('bindings');
  const client = new Client({
    contractId: coreId,
    networkPassphrase: network,
    rpcUrl,
    publicKey: kp.publicKey(),
    signTransaction: async (xdrTx: string) => {
      const tx = TransactionBuilder.fromXDR(xdrTx, network);
      tx.sign(kp);
      return { signedTxXdr: tx.toXDR() };
    }
  });

  // If your bindings export a USDC client, transfer first.
  // Otherwise use a second Client against PUBLIC_USDC_SAC:
  if (!skipTransfer) {
    const { Client: TokenClient } = await import('bindings');
    // Prefer a thin token client — if bindings only wrap AmanaCore, use stellar-sdk Contract:
    const token = new (await import('@stellar/stellar-sdk')).Contract(usdcSac);
    // Practical approach used in many Soroban demos: call token.transfer via assembled tx.
    // Minimal reliable path for hackathon:
    const tokenClient = new Client({
      contractId: usdcSac,
      networkPassphrase: network,
      rpcUrl,
      publicKey: kp.publicKey(),
      signTransaction: async (xdrTx: string) => {
        const tx = TransactionBuilder.fromXDR(xdrTx, network);
        tx.sign(kp);
        return { signedTxXdr: tx.toXDR() };
      }
    });
    // Generated token bindings often expose transfer({ from, to, amount })
    // If your USDC SAC bindings aren't generated, generate them once:
    //   stellar contract bindings typescript --network testnet --id $USDC_SAC --output-dir ...
    try {
      // @ts-expect-error if method name differs
      const xfer = await tokenClient.transfer({
        from: kp.publicKey(),
        to: coreId,
        amount: amount7
      });
      await xfer.signAndSend();
    } catch (e) {
      // If token client methods differ, fall through — claimer/CCTP path uses skipTransfer
      console.error('USDC transfer to core failed', e);
      throw error(500, 'USDC transfer to AmanaCore failed — fund RELAYER_SECRET_KEY with testnet USDC');
    }
  }

  const tx = await client.on_deposit({ muxed_id: muxedId, amount: amount7 });
  const sent = await tx.signAndSend();
  return json({ ok: true, result: sent });
};