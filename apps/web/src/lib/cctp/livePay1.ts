import { StrKey } from '@stellar/stellar-sdk';
import {
  buildPaymentIntent,
  type EvmSourceChain,
  STELLAR_CCTP_FORWARDER_TESTNET
} from '@amana/cctp-helpers';
import {
  createWalletClient,
  createPublicClient,
  custom,
  http,
  type Hex,
  type Address
} from 'viem';
import { baseSepolia } from 'viem/chains';
import { env } from '$env/dynamic/public';

const CORE_ID = env.PUBLIC_AMANA_CORE_ID as string;
const FORWARDER =
  (env.PUBLIC_CCTP_FORWARDER as string) || STELLAR_CCTP_FORWARDER_TESTNET;

function forwarderRaw32(): Uint8Array {
  return StrKey.decodeContract(FORWARDER);
}

export function buildIntent(opts: {
  amountStellar7: bigint;
  chain?: EvmSourceChain;
}) {
  return buildPaymentIntent({
    chain: opts.chain ?? 'base',
    amountStellar7: opts.amountStellar7,
    amanaCoreId: CORE_ID,
    forwarderRaw32: forwarderRaw32()
  });
}

/** Submit approve + depositForBurnWithHook via injected wallet (MetaMask, etc.) */
export async function submitCctpBurn(opts: {
  amountStellar7: bigint;
  chain?: EvmSourceChain;
}): Promise<{ approveTx: Hex; burnTx: Hex; intent: ReturnType<typeof buildIntent> }> {
  if (typeof window === 'undefined' || !(window as any).ethereum) {
    throw new Error('No EVM wallet found. Install MetaMask (Base Sepolia).');
  }

  const intent = buildIntent(opts);
  const ethereum = (window as any).ethereum;

  const wallet = createWalletClient({
    chain: baseSepolia,
    transport: custom(ethereum)
  });
  const publicClient = createPublicClient({
    chain: baseSepolia,
    transport: http()
  });

  const [account] = await wallet.requestAddresses();
  await wallet.switchChain({ id: baseSepolia.id }).catch(async () => {
    // add chain if missing — optional
  });

  // 1) approve
  const approveHash = await wallet.sendTransaction({
    account,
    to: intent.usdc as Address,
    data: intent.approveData,
    chain: baseSepolia
  });
  await publicClient.waitForTransactionReceipt({ hash: approveHash });

  // 2) burn with hook
  const burnHash = await wallet.sendTransaction({
    account,
    to: intent.tokenMessenger as Address,
    data: intent.burnData,
    chain: baseSepolia
  });
  await publicClient.waitForTransactionReceipt({ hash: burnHash });

  return { approveTx: approveHash, burnTx: burnHash, intent };
}