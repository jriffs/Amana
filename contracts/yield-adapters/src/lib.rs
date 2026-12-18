//! Yield adapter implementations for Amana.
//!
//! Phase 1: trait definition + mock only.
//! Phase 2+: DeFindex and Blend concrete adapters.

#![no_std]

use soroban_sdk::{contractclient, Address, Env};

/// Contract client interface that external yield adapters must satisfy.
/// AmanaCore will call these methods on the configured adapter address.
#[contractclient(name = "YieldAdapterClient")]
pub trait YieldAdapterTrait {
    /// Supply USDC from `from` into the vault; return shares minted.
    fn supply(env: Env, from: Address, amount: i128) -> i128;

    /// Redeem `shares` and send underlying USDC to `to`.
    fn redeem(env: Env, to: Address, shares: i128) -> i128;

    /// Current underlying value (or share balance * price) for `owner`.
    fn balance(env: Env, owner: Address) -> i128;
}

// Future modules (Phase 2+):
// mod mock;
// mod defindex;
// mod blend;
