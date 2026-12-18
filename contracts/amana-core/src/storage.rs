//! Storage keys and access helpers for AmanaCore.
//!
//! Design goals:
//! - Clear, auditable key spaces
//! - Efficient single-key lookups for hot paths (get_invoice, get_savings)
//! - Instance storage for config; persistent for invoices & balances

use soroban_sdk::{contracttype, Address, Env};

use crate::types::{Config, Invoice, SavingsBalance, YieldPosition};

/// Storage key namespace.
#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    /// Instance: global Config
    Config,
    /// Persistent: Invoice by id
    Invoice(u64),
    /// Persistent: claim_hash → invoice_id (to prevent reuse / for lookup)
    ClaimHash(soroban_sdk::BytesN<32>),
    /// Persistent: freelancer savings balance
    Savings(Address),
    /// Persistent: yield position tied to an invoice (while Funded)
    InvoiceYield(u64),
    /// Persistent: muxed_id → invoice_id (deposit routing helper)
    MuxedToInvoice(u64),
    /// Persistent: used secrets (to mark claim secrets as spent)
    UsedSecret(soroban_sdk::BytesN<32>),
    /// Persistent: invoice id whose client has claimed releaser role
    ReleaserClaimed(u64),
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

pub fn get_config(env: &Env) -> Config {
    env.storage()
        .instance()
        .get(&DataKey::Config)
        .expect("Config not initialized")
}

pub fn set_config(env: &Env, config: &Config) {
    env.storage().instance().set(&DataKey::Config, config);
}

// ---------------------------------------------------------------------------
// Invoice
// ---------------------------------------------------------------------------

pub fn get_invoice(env: &Env, id: u64) -> Option<Invoice> {
    env.storage().persistent().get(&DataKey::Invoice(id))
}

pub fn set_invoice(env: &Env, invoice: &Invoice) {
    env.storage()
        .persistent()
        .set(&DataKey::Invoice(invoice.id), invoice);
}

pub fn remove_invoice(env: &Env, id: u64) {
    env.storage().persistent().remove(&DataKey::Invoice(id));
}

// ---------------------------------------------------------------------------
// Claim hash index
// ---------------------------------------------------------------------------

pub fn get_invoice_id_by_claim_hash(env: &Env, hash: &soroban_sdk::BytesN<32>) -> Option<u64> {
    env.storage()
        .persistent()
        .get(&DataKey::ClaimHash(hash.clone()))
}

pub fn set_claim_hash(env: &Env, hash: &soroban_sdk::BytesN<32>, invoice_id: u64) {
    env.storage()
        .persistent()
        .set(&DataKey::ClaimHash(hash.clone()), &invoice_id);
}

// ---------------------------------------------------------------------------
// Muxed routing
// ---------------------------------------------------------------------------

pub fn get_invoice_id_by_muxed(env: &Env, muxed_id: u64) -> Option<u64> {
    env.storage()
        .persistent()
        .get(&DataKey::MuxedToInvoice(muxed_id))
}

pub fn set_muxed_mapping(env: &Env, muxed_id: u64, invoice_id: u64) {
    env.storage()
        .persistent()
        .set(&DataKey::MuxedToInvoice(muxed_id), &invoice_id);
}

// ---------------------------------------------------------------------------
// Savings
// ---------------------------------------------------------------------------

pub fn get_savings(env: &Env, freelancer: &Address) -> Option<SavingsBalance> {
    env.storage()
        .persistent()
        .get(&DataKey::Savings(freelancer.clone()))
}

pub fn set_savings(env: &Env, balance: &SavingsBalance) {
    env.storage()
        .persistent()
        .set(&DataKey::Savings(balance.freelancer.clone()), balance);
}

// ---------------------------------------------------------------------------
// Invoice yield position
// ---------------------------------------------------------------------------

pub fn get_invoice_yield(env: &Env, invoice_id: u64) -> Option<YieldPosition> {
    env.storage()
        .persistent()
        .get(&DataKey::InvoiceYield(invoice_id))
}

pub fn set_invoice_yield(env: &Env, invoice_id: u64, pos: &YieldPosition) {
    env.storage()
        .persistent()
        .set(&DataKey::InvoiceYield(invoice_id), pos);
}

pub fn remove_invoice_yield(env: &Env, invoice_id: u64) {
    env.storage()
        .persistent()
        .remove(&DataKey::InvoiceYield(invoice_id));
}

// ---------------------------------------------------------------------------
// Used secrets (one-time claim)
// ---------------------------------------------------------------------------

pub fn is_secret_used(env: &Env, secret: &soroban_sdk::BytesN<32>) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::UsedSecret(secret.clone()))
}

pub fn mark_secret_used(env: &Env, secret: &soroban_sdk::BytesN<32>) {
    env.storage()
        .persistent()
        .set(&DataKey::UsedSecret(secret.clone()), &true);
}

// ---------------------------------------------------------------------------
// Releaser claim
// ---------------------------------------------------------------------------

pub fn is_releaser_claimed(env: &Env, invoice_id: u64) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::ReleaserClaimed(invoice_id))
}

pub fn set_releaser_claimed(env: &Env, invoice_id: u64, client: &Address) {
    env.storage()
        .persistent()
        .set(&DataKey::ReleaserClaimed(invoice_id), client);
}

pub fn get_claimed_releaser(env: &Env, invoice_id: u64) -> Option<Address> {
    env.storage()
        .persistent()
        .get(&DataKey::ReleaserClaimed(invoice_id))
}
