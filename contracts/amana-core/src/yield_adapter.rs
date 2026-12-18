//! YieldAdapter abstraction.
//!
//! Locked decision: primary = DeFindex USDC vault, fallback = Blend.
//! Phase 2 ships with an in-contract MockYieldAdapter that tracks
//! share balances in persistent storage (1:1 with USDC). Real
//! adapters live in the `yield-adapters` crate and are swapped in later.

use soroban_sdk::{contracttype, Address, Env};

/// Minimal interface every yield backend must implement.
pub trait YieldAdapter {
    /// Supply `amount` of USDC; returns shares received.
    fn supply(env: &Env, from: &Address, amount: i128) -> i128;

    /// Redeem `shares`; returns USDC amount returned to `to`.
    fn redeem(env: &Env, to: &Address, shares: i128) -> i128;

    /// Current underlying balance (or estimated) for the position owner.
    fn balance(env: &Env, owner: &Address) -> i128;
}

/// Storage key for mock yield balances (shares held per logical owner).
#[contracttype]
#[derive(Clone)]
pub enum MockYieldKey {
    Balance(Address),
}

/// Simple mock that holds virtual USDC shares inside contract storage.
/// 1 share = 1 USDC (7 decimals). No real token movement — accounting only.
/// Suitable for unit tests and early testnet demos.
pub struct MockYieldAdapter;

impl YieldAdapter for MockYieldAdapter {
    fn supply(env: &Env, from: &Address, amount: i128) -> i128 {
        if amount <= 0 {
            return 0;
        }
        let key = MockYieldKey::Balance(from.clone());
        let current: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        let new_bal = current + amount;
        env.storage().persistent().set(&key, &new_bal);
        amount // 1:1 shares
    }

    fn redeem(env: &Env, to: &Address, shares: i128) -> i128 {
        if shares <= 0 {
            return 0;
        }
        let key = MockYieldKey::Balance(to.clone());
        let current: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        let redeem_amount = if shares > current { current } else { shares };
        let new_bal = current - redeem_amount;
        if new_bal == 0 {
            env.storage().persistent().remove(&key);
        } else {
            env.storage().persistent().set(&key, &new_bal);
        }
        redeem_amount
    }

    fn balance(env: &Env, owner: &Address) -> i128 {
        let key = MockYieldKey::Balance(owner.clone());
        env.storage().persistent().get(&key).unwrap_or(0)
    }
}
