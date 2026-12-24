import {
  asAddress,
  asBytes32Hex,
  asI128,
  asSymbol,
  asU32,
  asU64,
  fromContractAmount,
  unixToDate,
} from './decode.js';

export type ParsedEvent =
  | {
      kind: 'inv_crt';
      invoiceId: bigint;
      freelancer: string;
      amount: string;
      saveBps: number;
      muxedId: bigint;
      claimHash: string | null;
      ledger: number;
      txHash: string | null;
      createdAt: Date | null;
    }
  | {
      kind: 'inv_fnd';
      invoiceId: bigint;
      amount: string;
      muxedId: bigint;
      fundedAt: Date;
      ledger: number;
      txHash: string | null;
    }
  | {
      kind: 'inv_rel';
      invoiceId: bigint;
      freelancer: string;
      liquidAmount: string;
      savingsAmount: string;
      releasedAt: Date;
      ledger: number;
      txHash: string | null;
    }
  | {
      kind: 'inv_cnl';
      invoiceId: bigint;
      cancelledBy: string;
      ledger: number;
      txHash: string | null;
    }
  | {
      kind: 'sav_wth';
      freelancer: string;
      amount: string;
      remainingPrincipal: string;
      ledger: number;
      txHash: string | null;
    }
  | {
      kind: 'yld_act';
      invoiceId: bigint;
      action: string;
      amount: string;
      shares: string;
      ledger: number;
      txHash: string | null;
    };

type RpcEvent = {
  type?: string;
  ledger: number;
  ledgerClosedAt?: string;
  contractId?: string;
  id?: string;
  pagingToken?: string;
  topic: unknown[];
  value: unknown;
  txHash?: string;
  inSuccessfulContractCall?: boolean;
};

/** Turn ScVal / class instances into the plain JSON shape RPC logs show */
function plain<T = unknown>(v: unknown): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function unwrapVec(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (Array.isArray(o.vec)) return o.vec;
    return [value];
  }
  return value == null ? [] : [value];
}

export function parseRpcEvent(ev: RpcEvent): ParsedEvent | null {
  if (!ev.topic?.length) return null;

  // IMPORTANT: normalize before decoding
  const topic = plain<unknown[]>(ev.topic);
  const value = plain(ev.value);
  const vals = unwrapVec(value);

  const sym = asSymbol(topic[0]);
  if (!sym) {
    console.error('[parseRpcEvent] no symbol', topic[0]);
    return null;
  }

  const ledger = ev.ledger;
  const txHash = ev.txHash ?? null;

  try {
    switch (sym) {
      case 'inv_crt': {
        const invoiceId = asU64(topic[1]);
        const freelancer = asAddress(vals[0]);
        const amount = asI128(vals[1]);
        const saveBps = asU32(vals[2]);
        const muxedId = asU64(vals[3]);
        const claimHash = asBytes32Hex(vals[4]);

        if (invoiceId == null || !freelancer || amount == null || saveBps == null || muxedId == null) {
          console.error('[parseRpcEvent] inv_crt miss', {
            invoiceId: invoiceId?.toString(),
            freelancer,
            amount: amount?.toString(),
            saveBps,
            muxedId: muxedId?.toString(),
            vals,
          });
          return null;
        }

        return {
          kind: 'inv_crt',
          invoiceId,
          freelancer,
          amount: fromContractAmount(amount),
          saveBps,
          muxedId,
          claimHash,
          ledger,
          txHash,
          createdAt: ev.ledgerClosedAt ? new Date(ev.ledgerClosedAt) : null,
        };
      }

      case 'inv_fnd': {
        const invoiceId = asU64(topic[1]);
        const amount = asI128(vals[0]);
        const muxedId = asU64(vals[1]);
        const fundedAtTs = asU64(vals[2]);
        if (invoiceId == null || amount == null || muxedId == null || fundedAtTs == null) {
          console.error('[parseRpcEvent] inv_fnd miss', { invoiceId, amount, muxedId, fundedAtTs, vals });
          return null;
        }
        return {
          kind: 'inv_fnd',
          invoiceId,
          amount: fromContractAmount(amount),
          muxedId,
          fundedAt: unixToDate(fundedAtTs),
          ledger,
          txHash,
        };
      }

      case 'inv_rel': {
        const invoiceId = asU64(topic[1]);
        const freelancer = asAddress(vals[0]);
        const liquid = asI128(vals[1]);
        const savings = asI128(vals[2]);
        const releasedAtTs = asU64(vals[3]);
        if (invoiceId == null || !freelancer || liquid == null || savings == null || releasedAtTs == null) {
          console.error('[parseRpcEvent] inv_rel miss', { invoiceId, freelancer, liquid, savings, releasedAtTs, vals });
          return null;
        }
        return {
          kind: 'inv_rel',
          invoiceId,
          freelancer,
          liquidAmount: fromContractAmount(liquid),
          savingsAmount: fromContractAmount(savings),
          releasedAt: unixToDate(releasedAtTs),
          ledger,
          txHash,
        };
      }

      case 'inv_cnl': {
        const invoiceId = asU64(topic[1]);
        const cancelledBy = asAddress(vals[0]) ?? asAddress(value);
        if (invoiceId == null || !cancelledBy) {
          console.error('[parseRpcEvent] inv_cnl miss', { invoiceId, cancelledBy, vals });
          return null;
        }
        return { kind: 'inv_cnl', invoiceId, cancelledBy, ledger, txHash };
      }

      case 'sav_wth': {
        const freelancer = asAddress(topic[1]) ?? asAddress(vals[0]);
        const amount = asI128(vals[0]);
        const remaining = asI128(vals[1]);
        if (!freelancer || amount == null || remaining == null) {
          console.error('[parseRpcEvent] sav_wth miss', { freelancer, amount, remaining, vals });
          return null;
        }
        return {
          kind: 'sav_wth',
          freelancer,
          amount: fromContractAmount(amount),
          remainingPrincipal: fromContractAmount(remaining),
          ledger,
          txHash,
        };
      }

      case 'yld_act': {
        const invoiceId = asU64(topic[1]);
        const action = asSymbol(vals[0]) ?? String(vals[0] ?? '');
        const amount = asI128(vals[1]);
        const shares = asI128(vals[2]);
        if (invoiceId == null || amount == null || shares == null) {
          console.error('[parseRpcEvent] yld_act miss', { invoiceId, action, amount, shares, vals });
          return null;
        }
        return {
          kind: 'yld_act',
          invoiceId,
          action,
          amount: fromContractAmount(amount),
          shares: shares.toString(),
          ledger,
          txHash,
        };
      }

      default:
        console.error('[parseRpcEvent] unknown symbol', sym);
        return null;
    }
  } catch (err) {
    console.error('[parseRpcEvent] threw', err);
    return null;
  }
}