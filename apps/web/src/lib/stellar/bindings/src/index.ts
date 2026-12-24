import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}


export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CDU5UC6OZI22VKJSO7J5OE3P56ICCQO2PTGTZXDWOMZOL2RXD63ERF47",
  }
} as const

/**
 * Storage key for mock yield balances (shares held per logical owner).
 */
export type MockYieldKey = {tag: "Balance", values: readonly [string]};

export const Errors = {
  1: {message:"NotInitialized"},
  2: {message:"AlreadyInitialized"},
  3: {message:"Unauthorized"},
  4: {message:"InvoiceNotFound"},
  5: {message:"InvalidStatus"},
  6: {message:"InvalidAmount"},
  7: {message:"InvalidSaveBps"},
  8: {message:"ClaimSecretUsed"},
  9: {message:"ClaimSecretMismatch"},
  10: {message:"InsufficientBalance"},
  11: {message:"Paused"},
  12: {message:"MuxedCollision"},
  13: {message:"AmountMismatch"},
  14: {message:"AlreadyReleased"}
}


/**
 * Configuration stored in instance storage.
 */
export interface Config {
  admin: string;
  next_invoice_id: u64;
  paused: boolean;
  usdc: string;
  yield_adapter: string;
}


/**
 * Primary invoice record.
 * 
 * - `id` is a monotonic u64 assigned by the contract.
 * - `claim_hash` is the hash of the one-time claim secret (high-entropy).
 * - `save_bps` is the auto-save ratio in basis points (0–10_000).
 * - `muxed_id` is the 64-bit muxed identifier used to form the W-address.
 */
export interface Invoice {
  amount: i128;
  claim_hash: Buffer;
  client: string;
  created_at: u64;
  description: string;
  freelancer: string;
  funded_at: Option<u64>;
  id: u64;
  muxed_id: u64;
  released_at: Option<u64>;
  save_bps: u32;
  status: InvoiceStatus;
}

/**
 * Lifecycle states of an invoice.
 * Locked: Created → Funded → Released | Cancelled
 * No partial funding in v1. Cancel only allowed while Created.
 */
export type InvoiceStatus = {tag: "Created", values: void} | {tag: "Funded", values: void} | {tag: "Released", values: void} | {tag: "Cancelled", values: void};


/**
 * Snapshot of a yield position for a given invoice or global vault.
 */
export interface YieldPosition {
  accrued_estimate: i128;
  adapter_id: u32;
  principal: i128;
  shares: i128;
}


/**
 * Per-freelancer savings balance held in the yield position.
 */
export interface SavingsBalance {
  freelancer: string;
  last_updated: u64;
  principal: i128;
  shares: i128;
}


/**
 * Result returned by create_invoice so the frontend can
 * build the payment link and show the claim secret once.
 */
export interface CreateInvoiceResult {
  claim_secret: Buffer;
  invoice_id: u64;
  muxed_id: u64;
}

/**
 * Storage key namespace.
 */
export type DataKey = {tag: "Config", values: void} | {tag: "Invoice", values: readonly [u64]} | {tag: "ClaimHash", values: readonly [Buffer]} | {tag: "Savings", values: readonly [string]} | {tag: "InvoiceYield", values: readonly [u64]} | {tag: "MuxedToInvoice", values: readonly [u64]} | {tag: "UsedSecret", values: readonly [Buffer]} | {tag: "ReleaserClaimed", values: readonly [u64]};

export interface Client {
  /**
   * Construct and simulate a upgrade transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Upgrade contract WASM. Admin only.
   * Deploy the new WASM first, then pass its hash here.
   */
  upgrade: ({new_wasm_hash}: {new_wasm_hash: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a get_config transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_config: (options?: MethodOptions) => Promise<AssembledTransaction<Config>>

  /**
   * Construct and simulate a initialize transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * One-time setup. Sets USDC SAC address, admin, and initial yield adapter.
   */
  initialize: ({admin, usdc, yield_adapter}: {admin: string, usdc: string, yield_adapter: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a on_deposit transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Called after USDC has been received for a specific muxed deposit.
   * Transitions invoice Created → Funded and supplies principal to yield.
   * 
   * Auth: anyone (relayer / frontend). Must supply exact invoice amount
   * (no partial funding in v1). In production the caller must also ensure
   * real USDC arrived; Phase 2 accounts for the amount and routes to mock yield.
   */
  on_deposit: ({muxed_id, amount}: {muxed_id: u64, amount: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a set_paused transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_paused: ({paused}: {paused: boolean}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a get_invoice transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_invoice: ({invoice_id}: {invoice_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<Invoice>>>

  /**
   * Construct and simulate a get_savings transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_savings: ({freelancer}: {freelancer: string}, options?: MethodOptions) => Promise<AssembledTransaction<Option<SavingsBalance>>>

  /**
   * Construct and simulate a cancel_invoice transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Cancel an invoice that is still in Created state.
   * Auth: freelancer only.
   */
  cancel_invoice: ({invoice_id}: {invoice_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a claim_releaser transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Client Passkey path: authenticate as client, claim releaser role,
   * and immediately release the Funded invoice.
   * 
   * If the invoice was created without a specific client, the caller
   * becomes the client. If a client was set at creation, only that
   * address may claim.
   */
  claim_releaser: ({invoice_id, client}: {invoice_id: u64, client: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a create_invoice transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Create a new invoice.
   * 
   * Auth: freelancer (Passkey Smart Account).
   * `claim_secret` is provided by the client (32 random bytes).
   * Only its SHA-256 hash is stored on-chain; the secret is echoed in the result
   * so tooling that does get a return value still works.
   */
  create_invoice: ({freelancer, amount, save_bps, description, client, claim_secret}: {freelancer: string, amount: i128, save_bps: u32, description: string, client: Option<string>, claim_secret: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<Result<CreateInvoiceResult>>>

  /**
   * Construct and simulate a withdraw_savings transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Withdraw part or all of a freelancer's savings balance.
   * Auth: freelancer. Redeems from mock yield and reduces principal.
   */
  withdraw_savings: ({freelancer, amount}: {freelancer: string, amount: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a get_invoice_yield transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_invoice_yield: ({invoice_id}: {invoice_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Option<YieldPosition>>>

  /**
   * Construct and simulate a set_yield_adapter transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  set_yield_adapter: ({adapter}: {adapter: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a release_with_secret transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Release a Funded invoice using the one-time claim secret.
   * Auth: holder of the secret (typically the client). No require_auth —
   * possession of the secret is the authorization.
   */
  release_with_secret: ({invoice_id, claim_secret}: {invoice_id: u64, claim_secret: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a get_invoice_id_by_muxed transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Resolve muxed_id → invoice_id (useful for deposit routers).
   */
  get_invoice_id_by_muxed: ({muxed_id}: {muxed_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Option<u64>>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAgAAAERTdG9yYWdlIGtleSBmb3IgbW9jayB5aWVsZCBiYWxhbmNlcyAoc2hhcmVzIGhlbGQgcGVyIGxvZ2ljYWwgb3duZXIpLgAAAAAAAAAMTW9ja1lpZWxkS2V5AAAAAQAAAAEAAAAAAAAAB0JhbGFuY2UAAAAAAQAAABM=",
        "AAAAAAAAAFZVcGdyYWRlIGNvbnRyYWN0IFdBU00uIEFkbWluIG9ubHkuCkRlcGxveSB0aGUgbmV3IFdBU00gZmlyc3QsIHRoZW4gcGFzcyBpdHMgaGFzaCBoZXJlLgAAAAAAB3VwZ3JhZGUAAAAAAQAAAAAAAAANbmV3X3dhc21faGFzaAAAAAAAA+4AAAAgAAAAAQAAA+kAAAPtAAAAAAAAAAM=",
        "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAADgAAAAAAAAAOTm90SW5pdGlhbGl6ZWQAAAAAAAEAAAAAAAAAEkFscmVhZHlJbml0aWFsaXplZAAAAAAAAgAAAAAAAAAMVW5hdXRob3JpemVkAAAAAwAAAAAAAAAPSW52b2ljZU5vdEZvdW5kAAAAAAQAAAAAAAAADUludmFsaWRTdGF0dXMAAAAAAAAFAAAAAAAAAA1JbnZhbGlkQW1vdW50AAAAAAAABgAAAAAAAAAOSW52YWxpZFNhdmVCcHMAAAAAAAcAAAAAAAAAD0NsYWltU2VjcmV0VXNlZAAAAAAIAAAAAAAAABNDbGFpbVNlY3JldE1pc21hdGNoAAAAAAkAAAAAAAAAE0luc3VmZmljaWVudEJhbGFuY2UAAAAACgAAAAAAAAAGUGF1c2VkAAAAAAALAAAAAAAAAA5NdXhlZENvbGxpc2lvbgAAAAAADAAAAAAAAAAOQW1vdW50TWlzbWF0Y2gAAAAAAA0AAAAAAAAAD0FscmVhZHlSZWxlYXNlZAAAAAAO",
        "AAAAAAAAAAAAAAAKZ2V0X2NvbmZpZwAAAAAAAAAAAAEAAAfQAAAABkNvbmZpZwAA",
        "AAAAAAAAAEhPbmUtdGltZSBzZXR1cC4gU2V0cyBVU0RDIFNBQyBhZGRyZXNzLCBhZG1pbiwgYW5kIGluaXRpYWwgeWllbGQgYWRhcHRlci4AAAAKaW5pdGlhbGl6ZQAAAAAAAwAAAAAAAAAFYWRtaW4AAAAAAAATAAAAAAAAAAR1c2RjAAAAEwAAAAAAAAANeWllbGRfYWRhcHRlcgAAAAAAABMAAAABAAAD6QAAA+0AAAAAAAAAAw==",
        "AAAAAAAAAWFDYWxsZWQgYWZ0ZXIgVVNEQyBoYXMgYmVlbiByZWNlaXZlZCBmb3IgYSBzcGVjaWZpYyBtdXhlZCBkZXBvc2l0LgpUcmFuc2l0aW9ucyBpbnZvaWNlIENyZWF0ZWQg4oaSIEZ1bmRlZCBhbmQgc3VwcGxpZXMgcHJpbmNpcGFsIHRvIHlpZWxkLgoKQXV0aDogYW55b25lIChyZWxheWVyIC8gZnJvbnRlbmQpLiBNdXN0IHN1cHBseSBleGFjdCBpbnZvaWNlIGFtb3VudAoobm8gcGFydGlhbCBmdW5kaW5nIGluIHYxKS4gSW4gcHJvZHVjdGlvbiB0aGUgY2FsbGVyIG11c3QgYWxzbyBlbnN1cmUKcmVhbCBVU0RDIGFycml2ZWQ7IFBoYXNlIDIgYWNjb3VudHMgZm9yIHRoZSBhbW91bnQgYW5kIHJvdXRlcyB0byBtb2NrIHlpZWxkLgAAAAAAAApvbl9kZXBvc2l0AAAAAAACAAAAAAAAAAhtdXhlZF9pZAAAAAYAAAAAAAAABmFtb3VudAAAAAAACwAAAAEAAAPpAAAD7QAAAAAAAAAD",
        "AAAAAAAAAAAAAAAKc2V0X3BhdXNlZAAAAAAAAQAAAAAAAAAGcGF1c2VkAAAAAAABAAAAAQAAA+kAAAPtAAAAAAAAAAM=",
        "AAAAAAAAAAAAAAALZ2V0X2ludm9pY2UAAAAAAQAAAAAAAAAKaW52b2ljZV9pZAAAAAAABgAAAAEAAAPpAAAH0AAAAAdJbnZvaWNlAAAAAAM=",
        "AAAAAAAAAAAAAAALZ2V0X3NhdmluZ3MAAAAAAQAAAAAAAAAKZnJlZWxhbmNlcgAAAAAAEwAAAAEAAAPoAAAH0AAAAA5TYXZpbmdzQmFsYW5jZQAA",
        "AAAAAAAAAEhDYW5jZWwgYW4gaW52b2ljZSB0aGF0IGlzIHN0aWxsIGluIENyZWF0ZWQgc3RhdGUuCkF1dGg6IGZyZWVsYW5jZXIgb25seS4AAAAOY2FuY2VsX2ludm9pY2UAAAAAAAEAAAAAAAAACmludm9pY2VfaWQAAAAAAAYAAAABAAAD6QAAA+0AAAAAAAAAAw==",
        "AAAAAAAAAQFDbGllbnQgUGFzc2tleSBwYXRoOiBhdXRoZW50aWNhdGUgYXMgY2xpZW50LCBjbGFpbSByZWxlYXNlciByb2xlLAphbmQgaW1tZWRpYXRlbHkgcmVsZWFzZSB0aGUgRnVuZGVkIGludm9pY2UuCgpJZiB0aGUgaW52b2ljZSB3YXMgY3JlYXRlZCB3aXRob3V0IGEgc3BlY2lmaWMgY2xpZW50LCB0aGUgY2FsbGVyCmJlY29tZXMgdGhlIGNsaWVudC4gSWYgYSBjbGllbnQgd2FzIHNldCBhdCBjcmVhdGlvbiwgb25seSB0aGF0CmFkZHJlc3MgbWF5IGNsYWltLgAAAAAAAA5jbGFpbV9yZWxlYXNlcgAAAAAAAgAAAAAAAAAKaW52b2ljZV9pZAAAAAAABgAAAAAAAAAGY2xpZW50AAAAAAATAAAAAQAAA+kAAAPtAAAAAAAAAAM=",
        "AAAAAAAAAP5DcmVhdGUgYSBuZXcgaW52b2ljZS4KCkF1dGg6IGZyZWVsYW5jZXIgKFBhc3NrZXkgU21hcnQgQWNjb3VudCkuCmBjbGFpbV9zZWNyZXRgIGlzIHByb3ZpZGVkIGJ5IHRoZSBjbGllbnQgKDMyIHJhbmRvbSBieXRlcykuCk9ubHkgaXRzIFNIQS0yNTYgaGFzaCBpcyBzdG9yZWQgb24tY2hhaW47IHRoZSBzZWNyZXQgaXMgZWNob2VkIGluIHRoZSByZXN1bHQKc28gdG9vbGluZyB0aGF0IGRvZXMgZ2V0IGEgcmV0dXJuIHZhbHVlIHN0aWxsIHdvcmtzLgAAAAAADmNyZWF0ZV9pbnZvaWNlAAAAAAAGAAAAAAAAAApmcmVlbGFuY2VyAAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAACHNhdmVfYnBzAAAABAAAAAAAAAALZGVzY3JpcHRpb24AAAAAEAAAAAAAAAAGY2xpZW50AAAAAAPoAAAAEwAAAAAAAAAMY2xhaW1fc2VjcmV0AAAD7gAAACAAAAABAAAD6QAAB9AAAAATQ3JlYXRlSW52b2ljZVJlc3VsdAAAAAAD",
        "AAAAAAAAAHhXaXRoZHJhdyBwYXJ0IG9yIGFsbCBvZiBhIGZyZWVsYW5jZXIncyBzYXZpbmdzIGJhbGFuY2UuCkF1dGg6IGZyZWVsYW5jZXIuIFJlZGVlbXMgZnJvbSBtb2NrIHlpZWxkIGFuZCByZWR1Y2VzIHByaW5jaXBhbC4AAAAQd2l0aGRyYXdfc2F2aW5ncwAAAAIAAAAAAAAACmZyZWVsYW5jZXIAAAAAABMAAAAAAAAABmFtb3VudAAAAAAACwAAAAEAAAPpAAAD7QAAAAAAAAAD",
        "AAAAAAAAAAAAAAARZ2V0X2ludm9pY2VfeWllbGQAAAAAAAABAAAAAAAAAAppbnZvaWNlX2lkAAAAAAAGAAAAAQAAA+gAAAfQAAAADVlpZWxkUG9zaXRpb24AAAA=",
        "AAAAAAAAAAAAAAARc2V0X3lpZWxkX2FkYXB0ZXIAAAAAAAABAAAAAAAAAAdhZGFwdGVyAAAAABMAAAABAAAD6QAAA+0AAAAAAAAAAw==",
        "AAAAAAAAAK9SZWxlYXNlIGEgRnVuZGVkIGludm9pY2UgdXNpbmcgdGhlIG9uZS10aW1lIGNsYWltIHNlY3JldC4KQXV0aDogaG9sZGVyIG9mIHRoZSBzZWNyZXQgKHR5cGljYWxseSB0aGUgY2xpZW50KS4gTm8gcmVxdWlyZV9hdXRoIOKAlApwb3NzZXNzaW9uIG9mIHRoZSBzZWNyZXQgaXMgdGhlIGF1dGhvcml6YXRpb24uAAAAABNyZWxlYXNlX3dpdGhfc2VjcmV0AAAAAAIAAAAAAAAACmludm9pY2VfaWQAAAAAAAYAAAAAAAAADGNsYWltX3NlY3JldAAAA+4AAAAgAAAAAQAAA+kAAAPtAAAAAAAAAAM=",
        "AAAAAAAAAD1SZXNvbHZlIG11eGVkX2lkIOKGkiBpbnZvaWNlX2lkICh1c2VmdWwgZm9yIGRlcG9zaXQgcm91dGVycykuAAAAAAAAF2dldF9pbnZvaWNlX2lkX2J5X211eGVkAAAAAAEAAAAAAAAACG11eGVkX2lkAAAABgAAAAEAAAPoAAAABg==",
        "AAAAAQAAAClDb25maWd1cmF0aW9uIHN0b3JlZCBpbiBpbnN0YW5jZSBzdG9yYWdlLgAAAAAAAAAAAAAGQ29uZmlnAAAAAAAFAAAAAAAAAAVhZG1pbgAAAAAAABMAAAAAAAAAD25leHRfaW52b2ljZV9pZAAAAAAGAAAAAAAAAAZwYXVzZWQAAAAAAAEAAAAAAAAABHVzZGMAAAATAAAAAAAAAA15aWVsZF9hZGFwdGVyAAAAAAAAEw==",
        "AAAAAQAAAR5QcmltYXJ5IGludm9pY2UgcmVjb3JkLgoKLSBgaWRgIGlzIGEgbW9ub3RvbmljIHU2NCBhc3NpZ25lZCBieSB0aGUgY29udHJhY3QuCi0gYGNsYWltX2hhc2hgIGlzIHRoZSBoYXNoIG9mIHRoZSBvbmUtdGltZSBjbGFpbSBzZWNyZXQgKGhpZ2gtZW50cm9weSkuCi0gYHNhdmVfYnBzYCBpcyB0aGUgYXV0by1zYXZlIHJhdGlvIGluIGJhc2lzIHBvaW50cyAoMOKAkzEwXzAwMCkuCi0gYG11eGVkX2lkYCBpcyB0aGUgNjQtYml0IG11eGVkIGlkZW50aWZpZXIgdXNlZCB0byBmb3JtIHRoZSBXLWFkZHJlc3MuAAAAAAAAAAAAB0ludm9pY2UAAAAADAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAApjbGFpbV9oYXNoAAAAAAPuAAAAIAAAAAAAAAAGY2xpZW50AAAAAAATAAAAAAAAAApjcmVhdGVkX2F0AAAAAAAGAAAAAAAAAAtkZXNjcmlwdGlvbgAAAAAQAAAAAAAAAApmcmVlbGFuY2VyAAAAAAATAAAAAAAAAAlmdW5kZWRfYXQAAAAAAAPoAAAABgAAAAAAAAACaWQAAAAAAAYAAAAAAAAACG11eGVkX2lkAAAABgAAAAAAAAALcmVsZWFzZWRfYXQAAAAD6AAAAAYAAAAAAAAACHNhdmVfYnBzAAAABAAAAAAAAAAGc3RhdHVzAAAAAAfQAAAADUludm9pY2VTdGF0dXMAAAA=",
        "AAAAAgAAAJBMaWZlY3ljbGUgc3RhdGVzIG9mIGFuIGludm9pY2UuCkxvY2tlZDogQ3JlYXRlZCDihpIgRnVuZGVkIOKGkiBSZWxlYXNlZCB8IENhbmNlbGxlZApObyBwYXJ0aWFsIGZ1bmRpbmcgaW4gdjEuIENhbmNlbCBvbmx5IGFsbG93ZWQgd2hpbGUgQ3JlYXRlZC4AAAAAAAAADUludm9pY2VTdGF0dXMAAAAAAAAEAAAAAAAAAAAAAAAHQ3JlYXRlZAAAAAAAAAAAAAAAAAZGdW5kZWQAAAAAAAAAAAAAAAAACFJlbGVhc2VkAAAAAAAAAAAAAAAJQ2FuY2VsbGVkAAAA",
        "AAAAAQAAAEFTbmFwc2hvdCBvZiBhIHlpZWxkIHBvc2l0aW9uIGZvciBhIGdpdmVuIGludm9pY2Ugb3IgZ2xvYmFsIHZhdWx0LgAAAAAAAAAAAAANWWllbGRQb3NpdGlvbgAAAAAAAAQAAAAAAAAAEGFjY3J1ZWRfZXN0aW1hdGUAAAALAAAAAAAAAAphZGFwdGVyX2lkAAAAAAAEAAAAAAAAAAlwcmluY2lwYWwAAAAAAAALAAAAAAAAAAZzaGFyZXMAAAAAAAs=",
        "AAAAAQAAADpQZXItZnJlZWxhbmNlciBzYXZpbmdzIGJhbGFuY2UgaGVsZCBpbiB0aGUgeWllbGQgcG9zaXRpb24uAAAAAAAAAAAADlNhdmluZ3NCYWxhbmNlAAAAAAAEAAAAAAAAAApmcmVlbGFuY2VyAAAAAAATAAAAAAAAAAxsYXN0X3VwZGF0ZWQAAAAGAAAAAAAAAAlwcmluY2lwYWwAAAAAAAALAAAAAAAAAAZzaGFyZXMAAAAAAAs=",
        "AAAAAQAAAGxSZXN1bHQgcmV0dXJuZWQgYnkgY3JlYXRlX2ludm9pY2Ugc28gdGhlIGZyb250ZW5kIGNhbgpidWlsZCB0aGUgcGF5bWVudCBsaW5rIGFuZCBzaG93IHRoZSBjbGFpbSBzZWNyZXQgb25jZS4AAAAAAAAAE0NyZWF0ZUludm9pY2VSZXN1bHQAAAAAAwAAAAAAAAAMY2xhaW1fc2VjcmV0AAAD7gAAACAAAAAAAAAACmludm9pY2VfaWQAAAAAAAYAAAAAAAAACG11eGVkX2lkAAAABg==",
        "AAAAAgAAABZTdG9yYWdlIGtleSBuYW1lc3BhY2UuAAAAAAAAAAAAB0RhdGFLZXkAAAAACAAAAAAAAAAXSW5zdGFuY2U6IGdsb2JhbCBDb25maWcAAAAABkNvbmZpZwAAAAAAAQAAABlQZXJzaXN0ZW50OiBJbnZvaWNlIGJ5IGlkAAAAAAAAB0ludm9pY2UAAAAAAQAAAAYAAAABAAAARVBlcnNpc3RlbnQ6IGNsYWltX2hhc2gg4oaSIGludm9pY2VfaWQgKHRvIHByZXZlbnQgcmV1c2UgLyBmb3IgbG9va3VwKQAAAAAAAAlDbGFpbUhhc2gAAAAAAAABAAAD7gAAACAAAAABAAAAJlBlcnNpc3RlbnQ6IGZyZWVsYW5jZXIgc2F2aW5ncyBiYWxhbmNlAAAAAAAHU2F2aW5ncwAAAAABAAAAEwAAAAEAAAA8UGVyc2lzdGVudDogeWllbGQgcG9zaXRpb24gdGllZCB0byBhbiBpbnZvaWNlICh3aGlsZSBGdW5kZWQpAAAADEludm9pY2VZaWVsZAAAAAEAAAAGAAAAAQAAADxQZXJzaXN0ZW50OiBtdXhlZF9pZCDihpIgaW52b2ljZV9pZCAoZGVwb3NpdCByb3V0aW5nIGhlbHBlcikAAAAOTXV4ZWRUb0ludm9pY2UAAAAAAAEAAAAGAAAAAQAAADlQZXJzaXN0ZW50OiB1c2VkIHNlY3JldHMgKHRvIG1hcmsgY2xhaW0gc2VjcmV0cyBhcyBzcGVudCkAAAAAAAAKVXNlZFNlY3JldAAAAAAAAQAAA+4AAAAgAAAAAQAAAD1QZXJzaXN0ZW50OiBpbnZvaWNlIGlkIHdob3NlIGNsaWVudCBoYXMgY2xhaW1lZCByZWxlYXNlciByb2xlAAAAAAAAD1JlbGVhc2VyQ2xhaW1lZAAAAAABAAAABg==" ]),
      options
    )
  }
  public readonly fromJSON = {
    upgrade: this.txFromJSON<Result<void>>,
        get_config: this.txFromJSON<Config>,
        initialize: this.txFromJSON<Result<void>>,
        on_deposit: this.txFromJSON<Result<void>>,
        set_paused: this.txFromJSON<Result<void>>,
        get_invoice: this.txFromJSON<Result<Invoice>>,
        get_savings: this.txFromJSON<Option<SavingsBalance>>,
        cancel_invoice: this.txFromJSON<Result<void>>,
        claim_releaser: this.txFromJSON<Result<void>>,
        create_invoice: this.txFromJSON<Result<CreateInvoiceResult>>,
        withdraw_savings: this.txFromJSON<Result<void>>,
        get_invoice_yield: this.txFromJSON<Option<YieldPosition>>,
        set_yield_adapter: this.txFromJSON<Result<void>>,
        release_with_secret: this.txFromJSON<Result<void>>,
        get_invoice_id_by_muxed: this.txFromJSON<Option<u64>>
  }
}