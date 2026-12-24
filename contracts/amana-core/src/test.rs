//! Phase 2 unit tests — full happy-path lifecycle + auth / error cases.
//!
//! Run with: cargo test -p amana-core
//! (Requires a toolchain that can resolve soroban-sdk.)

#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{Client as TokenClient, StellarAssetClient},
    Address, Env, String,
};
use soroban_sdk::BytesN;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

fn setup_owned() -> (Env, Address, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let usdc = Address::generate(&env);
    let adapter = Address::generate(&env);

    let contract_id = env.register_contract(None, AmanaCore);
    let client = AmanaCoreClient::new(&env, &contract_id);
    client.initialize(&admin, &usdc, &adapter);

    (env, admin, usdc, contract_id)
}

/// Registers AmanaCore + a Stellar Asset (USDC) and returns
/// (env, admin, usdc_address, contract_id, token_admin).
fn setup_with_token() -> (Env, Address, Address, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let token_admin = Address::generate(&env);

    // Register a Stellar Asset Contract (acts as USDC)
    let usdc = env.register_stellar_asset_contract_v2(token_admin.clone());
    let usdc_address = usdc.address();

    let adapter = Address::generate(&env); // still mock adapter address
    let contract_id = env.register_contract(None, AmanaCore);
    let client = AmanaCoreClient::new(&env, &contract_id);
    client.initialize(&admin, &usdc_address, &adapter);

    (env, admin, usdc_address, contract_id, token_admin)
}

/// Mint `amount` of the test USDC to `to`.
fn mint_usdc(env: &Env, usdc: &Address, token_admin: &Address, to: &Address, amount: i128) {
    let sac = StellarAssetClient::new(env, usdc);
    sac.mint(to, &amount);
}

fn sample_secret(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[7u8; 32]) // fixed for tests; or randomize
}

// ---------------------------------------------------------------------------
// Phase 1 smoke tests (still valid)
// ---------------------------------------------------------------------------

#[test]
fn test_initialize() {
    let (env, admin, usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);

    let config = client.get_config();
    assert_eq!(config.admin, admin);
    assert_eq!(config.usdc, usdc);
    assert_eq!(config.next_invoice_id, 1);
    assert!(!config.paused);
}

#[test]
fn test_initialize_twice_fails() {
    let (env, admin, usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let adapter = Address::generate(&env);

    let result = client.try_initialize(&admin, &usdc, &adapter);
    assert!(result.is_err());
}

#[test]
fn test_get_invoice_not_found() {
    let (env, _admin, _usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);
    assert!(client.try_get_invoice(&999).is_err());
}

#[test]
fn test_set_paused() {
    let (env, _admin, _usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);

    client.set_paused(&true);
    assert!(client.get_config().paused);
    client.set_paused(&false);
    assert!(!client.get_config().paused);
}

// ---------------------------------------------------------------------------
// create_invoice
// ---------------------------------------------------------------------------

#[test]
fn test_create_invoice_happy() {
    let (env, _admin, _usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let secret = sample_secret(&env);
    let result = client.create_invoice(
        &freelancer,
        &1_000_000_0, // 1 USDC (7 decimals)
        &2_000,       // 20% save
        &String::from_str(&env, "Logo design"),
        &None,
        &secret
    );

    assert_eq!(result.invoice_id, 1);
    assert_eq!(result.muxed_id, 1);
    // secret is 32 bytes of randomness
    assert_eq!(result.claim_secret.to_array().len(), 32);

    let inv = client.get_invoice(&1);
    assert_eq!(inv.status, InvoiceStatus::Created);
    assert_eq!(inv.amount, 1_000_000_0);
    assert_eq!(inv.save_bps, 2_000);
    assert_eq!(inv.freelancer, freelancer);
    assert_eq!(inv.muxed_id, 1);

    // next id advanced
    assert_eq!(client.get_config().next_invoice_id, 2);

    // muxed mapping works
    assert_eq!(client.get_invoice_id_by_muxed(&1), Some(1));
}

#[test]
fn test_create_invoice_rejects_zero_amount() {
    let (env, _admin, _usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let secret = sample_secret(&env);
    let result = client.try_create_invoice(
        &freelancer,
        &0,
        &0,
        &String::from_str(&env, "x"),
        &None,
        &secret
    );
    assert!(result.is_err());
}

#[test]
fn test_create_invoice_rejects_bad_bps() {
    let (env, _admin, _usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let secret = sample_secret(&env);
    let result = client.try_create_invoice(
        &freelancer,
        &100,
        &10_001,
        &String::from_str(&env, "x"),
        &None,
        &secret
    );
    assert!(result.is_err());
}

#[test]
fn test_create_invoice_when_paused() {
    let (env, _admin, _usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);
    client.set_paused(&true);
    let freelancer = Address::generate(&env);

    let secret = sample_secret(&env);
    let result = client.try_create_invoice(
        &freelancer,
        &100,
        &0,
        &String::from_str(&env, "x"),
        &None,
        &secret
    );
    assert!(result.is_err());
}

// ---------------------------------------------------------------------------
// Full lifecycle: create → fund → release_with_secret
// ---------------------------------------------------------------------------

#[test]
fn test_lifecycle_release_with_secret() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 2_000; // 20%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);

    // Fund
    client.on_deposit(&created.muxed_id, &amount);

    let inv = client.get_invoice(&created.invoice_id);
    assert_eq!(inv.status, InvoiceStatus::Funded);
    assert!(inv.funded_at.is_some());

    let pos = client.get_invoice_yield(&created.invoice_id);
    assert!(pos.is_some());
    assert_eq!(pos.unwrap().principal, amount);

    // Release with secret
    client.release_with_secret(&created.invoice_id, &created.claim_secret);

    let inv = client.get_invoice(&created.invoice_id);
    assert_eq!(inv.status, InvoiceStatus::Released);
    assert!(inv.released_at.is_some());

    // Yield position cleared
    assert!(client.get_invoice_yield(&created.invoice_id).is_none());

    // Savings: 20% of 10 USDC = 2 USDC
    let expected_savings = (amount * 2_000) / 10_000;
    let sav = client.get_savings(&freelancer);
    assert!(sav.is_some());
    let sav = sav.unwrap();
    assert_eq!(sav.principal, expected_savings);
    assert_eq!(sav.freelancer, freelancer);

    // After release, liquid portion should have left the contract
    let token = TokenClient::new(&env, &usdc);
    let liquid = amount - (amount * 2_000 / 10_000);
    assert_eq!(token.balance(&freelancer), liquid);
}

#[test]
fn test_release_secret_mismatch() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 2_000; // 20%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);

    client.on_deposit(&created.muxed_id, &10_000_000_0);

    let bad_secret = BytesN::from_array(&env, &[0u8; 32]);
    let result = client.try_release_with_secret(&created.invoice_id, &bad_secret);
    assert!(result.is_err());
}

#[test]
fn test_release_secret_reuse_fails() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 2_000; // 20%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);

    client.on_deposit(&created.muxed_id, &10_000_000_0);
    client.release_with_secret(&created.invoice_id, &created.claim_secret);

    // Second attempt with same secret must fail
    let result = client.try_release_with_secret(&created.invoice_id, &created.claim_secret);
    assert!(result.is_err());
}

#[test]
fn test_on_deposit_amount_mismatch() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 2_000; // 20%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);

    let result = client.try_on_deposit(&created.muxed_id, &500_000_0);
    assert!(result.is_err());
}

#[test]
fn test_on_deposit_wrong_status() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 2_000; // 20%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);
    client.on_deposit(&created.muxed_id, &10_000_000_0);

    // Second deposit on already-Funded invoice
    let result = client.try_on_deposit(&created.muxed_id, &1_000_000_0);
    assert!(result.is_err());
}

// ---------------------------------------------------------------------------
// claim_releaser path
// ---------------------------------------------------------------------------

#[test]
fn test_lifecycle_claim_releaser() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);
    let client_addr = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 1_000; // 10%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);

    client.on_deposit(&created.muxed_id, &amount);

    // Client claims and releases
    client.claim_releaser(&created.invoice_id, &client_addr);

    let inv = client.get_invoice(&created.invoice_id);
    assert_eq!(inv.status, InvoiceStatus::Released);

    let expected_savings = (amount * 1_000) / 10_000;
    let sav = client.get_savings(&freelancer).unwrap();
    assert_eq!(sav.principal, expected_savings);
}

#[test]
fn test_claim_releaser_wrong_client() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);
    let real_client = Address::generate(&env);
    let impostor = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 2_000; // 20%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &Some(real_client),
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);
    client.on_deposit(&created.muxed_id, &10_000_000_0);

    let result = client.try_claim_releaser(&created.invoice_id, &impostor);
    assert!(result.is_err());
}

// ---------------------------------------------------------------------------
// cancel
// ---------------------------------------------------------------------------

#[test]
fn test_cancel_created() {
    let (env, _admin, _usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &1_000_000_0,
        &0,
        &String::from_str(&env, "x"),
        &None,
        &secret
    );

    client.cancel_invoice(&created.invoice_id);
    let inv = client.get_invoice(&created.invoice_id);
    assert_eq!(inv.status, InvoiceStatus::Cancelled);
}

#[test]
fn test_cancel_funded_fails() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 2_000; // 20%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);
    client.on_deposit(&created.muxed_id, &10_000_000_0);

    let result = client.try_cancel_invoice(&created.invoice_id);
    assert!(result.is_err());
}

// ---------------------------------------------------------------------------
// withdraw_savings
// ---------------------------------------------------------------------------

#[test]
fn test_withdraw_savings() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 5_000; // 50%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);
    client.on_deposit(&created.muxed_id, &amount);
    client.release_with_secret(&created.invoice_id, &created.claim_secret);

    let expected_savings = amount / 2;
    let sav = client.get_savings(&freelancer).unwrap();
    assert_eq!(sav.principal, expected_savings);

    // Partial withdraw
    let half = expected_savings / 2;
    client.withdraw_savings(&freelancer, &half);
    let sav = client.get_savings(&freelancer).unwrap();
    assert_eq!(sav.principal, expected_savings - half);

    // Full remaining
    client.withdraw_savings(&freelancer, &(expected_savings - half));
    assert!(client.get_savings(&freelancer).is_none());
}

#[test]
fn test_withdraw_savings_insufficient() {
    let (env, _admin, _usdc, contract_id) = setup_owned();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let result = client.try_withdraw_savings(&freelancer, &100);
    assert!(result.is_err());
}

// ---------------------------------------------------------------------------
// Accounting: 0% and 100% save ratios
// ---------------------------------------------------------------------------

#[test]
fn test_save_bps_zero() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 0; // 20%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);
    client.on_deposit(&created.muxed_id, &amount);
    client.release_with_secret(&created.invoice_id, &created.claim_secret);

    // No savings
    assert!(client.get_savings(&freelancer).is_none());
}

#[test]
fn test_save_bps_full() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);

    let amount: i128 = 10_000_000_0; // 10 USDC
    let save_bps: u32 = 10_000; // 20%

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer,
        &amount,
        &save_bps,
        &String::from_str(&env, "Milestone 1"),
        &None,
        &secret
    );

    // ★ Fund the contract with real USDC first
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);
    client.on_deposit(&created.muxed_id, &amount);
    client.release_with_secret(&created.invoice_id, &created.claim_secret);

    let sav = client.get_savings(&freelancer).unwrap();
    assert_eq!(sav.principal, amount);
}

#[test]
fn test_release_moves_usdc() {
    let (env, _admin, usdc, contract_id, token_admin) = setup_with_token();
    let client = AmanaCoreClient::new(&env, &contract_id);
    let freelancer = Address::generate(&env);
    let amount = 5_000_000_0i128; // 5 USDC
    let save_bps = 0u32;          // 100 % liquid

    let secret = sample_secret(&env);
    let created = client.create_invoice(
        &freelancer, &amount, &save_bps,
        &String::from_str(&env, "x"), &None, &secret
    );
    mint_usdc(&env, &usdc, &token_admin, &contract_id, amount);
    client.on_deposit(&created.muxed_id, &amount);
    client.release_with_secret(&created.invoice_id, &created.claim_secret);

    let token = TokenClient::new(&env, &usdc);
    assert_eq!(token.balance(&freelancer), amount);
    assert_eq!(token.balance(&contract_id), 0);
}
