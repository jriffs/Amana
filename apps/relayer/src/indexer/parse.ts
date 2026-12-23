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

function topicSymbol(topic0: unknown): string | null {
  return asSymbol(topic0);
}

function unwrapVec(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (Array.isArray(o.vec)) return o.vec;
    // single value events
    return [value];
  }
  return [value];
}

/**
 * Parse one getEvents row into a domain event, or null if unknown/unparseable.
 */
export function parseRpcEvent(ev: RpcEvent): ParsedEvent | null {
  if (!ev.topic?.length) return null;
  const sym = topicSymbol(ev.topic[0]);
  if (!sym) return null;

  const ledger = ev.ledger;
  const txHash = ev.txHash ?? null;
  const vals = unwrapVec(ev.value);

  try {
    switch (sym) {
      case 'inv_crt': {
        const invoiceId = asU64(ev.topic[1]);
        if (invoiceId == null) return null;
        const freelancer = asAddress(vals[0]);
        const amount = asI128(vals[1]);
        const saveBps = asU32(vals[2]);
        const muxedId = asU64(vals[3]);
        const claimHash = asBytes32Hex(vals[4]);
        if (!freelancer || amount == null || saveBps == null || muxedId == null) return null;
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
        const invoiceId = asU64(ev.topic[1]);
        const amount = asI128(vals[0]);
        const muxedId = asU64(vals[1]);
        const fundedAtTs = asU64(vals[2]);
        if (invoiceId == null || amount == null || muxedId == null || fundedAtTs == null)
          return null;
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
        const invoiceId = asU64(ev.topic[1]);
        const freelancer = asAddress(vals[0]);
        const liquid = asI128(vals[1]);
        const savings = asI128(vals[2]);
        const releasedAtTs = asU64(vals[3]);
        if (
          invoiceId == null ||
          !freelancer ||
          liquid == null ||
          savings == null ||
          releasedAtTs == null
        )
          return null;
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
        const invoiceId = asU64(ev.topic[1]);
        const cancelledBy = asAddress(vals[0]) ?? asAddress(ev.value);
        if (invoiceId == null || !cancelledBy) return null;
        return {
          kind: 'inv_cnl',
          invoiceId,
          cancelledBy,
          ledger,
          txHash,
        };
      }
      case 'sav_wth': {
        const freelancer = asAddress(ev.topic[1]) ?? asAddress(vals[0]);
        // if topic carried address, value is (amount, remaining)
        const amount = asI128(vals[0]);
        const remaining = asI128(vals[1]);
        if (!freelancer || amount == null || remaining == null) return null;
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
        const invoiceId = asU64(ev.topic[1]);
        const action = asSymbol(vals[0]) ?? String(vals[0] ?? '');
        const amount = asI128(vals[1]);
        const shares = asI128(vals[2]);
        if (invoiceId == null || amount == null || shares == null) return null;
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
        return null;
    }
  } catch {
    return null;
  }
}