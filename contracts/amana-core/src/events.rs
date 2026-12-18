//! Events emitted by AmanaCore for every meaningful state transition.
//!
//! Indexers and the frontend rely on these for dashboard updates and
//! deposit confirmation.
//!
//! Uses classic `env.events().publish` for broad SDK compatibility.
//! When targeting soroban-sdk ≥ 28 the `#[contractevent]` style can be adopted.

use soroban_sdk::{symbol_short, Address, BytesN, Env, Symbol};

pub fn publish_invoice_created(
    env: &Env,
    invoice_id: u64,
    freelancer: &Address,
    amount: i128,
    save_bps: u32,
    muxed_id: u64,
    claim_hash: &BytesN<32>,
) {
    let topics = (symbol_short!("inv_crt"), invoice_id);
    env.events().publish(
        topics,
        (
            freelancer.clone(),
            amount,
            save_bps,
            muxed_id,
            claim_hash.clone(),
        ),
    );
}

pub fn publish_invoice_funded(
    env: &Env,
    invoice_id: u64,
    amount: i128,
    muxed_id: u64,
    funded_at: u64,
) {
    let topics = (symbol_short!("inv_fnd"), invoice_id);
    env.events().publish(topics, (amount, muxed_id, funded_at));
}

pub fn publish_invoice_released(
    env: &Env,
    invoice_id: u64,
    freelancer: &Address,
    liquid_amount: i128,
    savings_amount: i128,
    released_at: u64,
) {
    let topics = (symbol_short!("inv_rel"), invoice_id);
    env.events().publish(
        topics,
        (
            freelancer.clone(),
            liquid_amount,
            savings_amount,
            released_at,
        ),
    );
}

pub fn publish_invoice_cancelled(env: &Env, invoice_id: u64, cancelled_by: &Address) {
    let topics = (symbol_short!("inv_cnl"), invoice_id);
    env.events().publish(topics, cancelled_by.clone());
}

pub fn publish_savings_withdrawn(
    env: &Env,
    freelancer: &Address,
    amount: i128,
    remaining_principal: i128,
) {
    let topics = (symbol_short!("sav_wth"), freelancer.clone());
    env.events()
        .publish(topics, (amount, remaining_principal));
}

pub fn publish_yield_action(
    env: &Env,
    invoice_id: u64,
    action: Symbol,
    amount: i128,
    shares: i128,
) {
    let topics = (symbol_short!("yld_act"), invoice_id);
    env.events().publish(topics, (action, amount, shares));
}
