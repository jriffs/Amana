import { StrKey } from '@stellar/stellar-sdk';
import {
  buildPaymentIntent,
  type EvmSourceChain,
  STELLAR_CCTP_FORWARDER_TESTNET,
  ERC20_APPROVE_ABI,
  DEPOSIT_FOR_BURN_WITH_HOOK_ABI
} from '@amana/cctp-helpers';
import {
  createWalletClient,
  createPublicClient,
  custom,
  http,
  type Hex,
  type Address,
  formatEther
} from 'viem';
import { baseSepolia } from 'viem/chains';
import { env } from '$env/dynamic/public';

const CORE_ID = env.PUBLIC_AMANA_CORE_ID as string;
const FORWARDER =
  (env.PUBLIC_CCTP_FORWARDER as string) || STELLAR_CCTP_FORWARDER_TESTNET;

/** Prefer a reliable public RPC; fall back to chain default */
const BASE_SEPOLIA_RPC =
  (env.PUBLIC_BASE_SEPOLIA_RPC as string) || 'https://sepolia.base.org';

function forwarderRaw32(): Uint8Array {
  return StrKey.decodeContract(FORWARDER);
}

export function buildIntent(opts: {
  amountStellar7: bigint;
  chain?: EvmSourceChain;
}) {
  if (!CORE_ID || !CORE_ID.startsWith('C')) {
    throw new Error(
      'PUBLIC_AMANA_CORE_ID is missing or invalid. Set it in apps/web/.env'
    );
  }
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
    throw new Error('No EVM wallet found. Install MetaMask and switch to Base Sepolia.');
  }

  const intent = buildIntent(opts);
  const ethereum = (window as any).ethereum;

  const wallet = createWalletClient({
    chain: baseSepolia,
    transport: custom(ethereum)
  });
  const publicClient = createPublicClient({
    chain: baseSepolia,
    transport: http(BASE_SEPOLIA_RPC)
  });

  const [account] = await wallet.requestAddresses();

  // Ensure Base Sepolia
  try {
    await wallet.switchChain({ id: baseSepolia.id });
  } catch {
    try {
      await ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: '0x14a34',
            chainName: 'Base Sepolia',
            nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
            rpcUrls: [BASE_SEPOLIA_RPC],
            blockExplorerUrls: ['https://sepolia.basescan.org']
          }
        ]
      });
      await wallet.switchChain({ id: baseSepolia.id });
    } catch (e) {
      throw new Error(
        'Could not switch to Base Sepolia. Add the network in MetaMask and try again.'
      );
    }
  }

  // Pre-flight: need ETH for gas
  const ethBal = await publicClient.getBalance({ address: account });
  if (ethBal < 100_000_000_000_000n) {
    // < 0.0001 ETH
    throw new Error(
      `Wallet ${account} has only ${formatEther(ethBal)} ETH on Base Sepolia. ` +
        'Get free test ETH from https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet or https://faucet.quicknode.com/base/sepolia'
    );
  }

  // 1) approve TokenMessenger to spend USDC
  let approveHash: Hex;
  try {
    approveHash = await wallet.writeContract({
      account,
      address: intent.usdc as Address,
      abi: ERC20_APPROVE_ABI,
      functionName: 'approve',
      args: [intent.tokenMessenger as Address, intent.amount6],
      chain: baseSepolia
    });
  } catch (e: any) {
    const msg = e?.shortMessage || e?.message || String(e);
    throw new Error(
      `USDC approve failed: ${msg}. ` +
        'Confirm you are on Base Sepolia and have a little ETH for gas.'
    );
  }
  await publicClient.waitForTransactionReceipt({ hash: approveHash });

  // 2) depositForBurnWithHook
  let burnHash: Hex;
  try {
    // Prefer writeContract if ABI is available; otherwise fall back to raw data
    burnHash = await wallet.sendTransaction({
      account,
      to: intent.tokenMessenger as Address,
      data: intent.burnData,
      chain: baseSepolia,
      value: 0n
    });
  } catch (e: any) {
    const msg = e?.shortMessage || e?.message || String(e);
    throw new Error(
      `CCTP burn failed: ${msg}. ` +
        'Ensure the wallet holds enough USDC on Base Sepolia (Circle faucet).'
    );
  }
  await publicClient.waitForTransactionReceipt({ hash: burnHash });

  return { approveTx: approveHash, burnTx: burnHash, intent };
}