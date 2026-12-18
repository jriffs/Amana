//! Core data types for AmanaCore.
//!
//! These match the locked architecture decisions in PROJECT-OVERVIEW.md
//! and SDLC.md (Phase 0 / Architecture Freeze).

#![allow(dead_code)]

use soroban_sdk::{contracttype, Address, BytesN, String};

/// Lifecycle states of an invoice.
/// Locked: Created → Funded → Released | Cancelled
/// No partial funding in v1. Cancel only allowed while Created.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum InvoiceStatus {
    Created,
    Funded,
    Released,
    Cancelled,
}

/// Primary invoice record.
///
/// - `id` is a monotonic u64 assigned by the contract.
/// - `claim_hash` is the hash of the one-time claim secret (high-entropy).
/// - `save_bps` is the auto-save ratio in basis points (0–10_000).
/// - `muxed_id` is the 64-bit muxed identifier used to form the W-address.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Invoice {
    pub id: u64,
    pub freelancer: Address,
    pub client: Address, // may be set later or left as placeholder for open invoices
    pub amount: i128,    // expected USDC amount (stellar USDC = 7 decimals)
    pub save_bps: u32,   // 0–10_000
    pub status: InvoiceStatus,
    pub claim_hash: BytesN<32>,
    pub muxed_id: u64,
    pub created_at: u64,
    pub funded_at: Option<u64>,
    pub released_at: Option<u64>,
    pub description: String,
}

/// Per-freelancer savings balance held in the yield position.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SavingsBalance {
    pub freelancer: Address,
    pub principal: i128, // original USDC deposited into savings
    pub shares: i128,    // yield adapter share balance (if applicable)
    pub last_updated: u64,
}

/// Snapshot of a yield position for a given invoice or global vault.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct YieldPosition {
    pub adapter_id: u32, // which YieldAdapter is active
    pub principal: i128,
    pub shares: i128,
    pub accrued_estimate: i128, // optional off-chain / view helper
}

/// Result returned by create_invoice so the frontend can
/// build the payment link and show the claim secret once.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CreateInvoiceResult {
    pub invoice_id: u64,
    pub claim_secret: BytesN<32>, // returned only once; never stored in clear
    pub muxed_id: u64,
    // W-address is derived off-chain from contract + muxed_id
}

/// Configuration stored in instance storage.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub usdc: Address,          // Stellar Asset Contract for USDC
    pub yield_adapter: Address, // current YieldAdapter contract (or self for mock)
    pub next_invoice_id: u64,
    pub admin: Address,
    pub paused: bool,
}
