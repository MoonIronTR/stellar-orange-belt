#![cfg(test)]

use super::*;
use reputation::{Reputation, ReputationClient as StoredReputationClient};
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token, Address, Env, String,
};

struct Fixture {
    env: Env,
    escrow: MilestoneEscrowClient<'static>,
    reputation: StoredReputationClient<'static>,
    token: token::Client<'static>,
    token_admin: token::StellarAssetClient<'static>,
    builder: Address,
    backer: Address,
}

fn setup(goal: i128) -> Fixture {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);
    let admin = Address::generate(&env);
    let builder = Address::generate(&env);
    let backer = Address::generate(&env);
    let token_id = env
        .register_stellar_asset_contract_v2(admin.clone())
        .address();
    let token = token::Client::new(&env, &token_id);
    let token_admin = token::StellarAssetClient::new(&env, &token_id);
    token_admin.mint(&backer, &goal);

    let reputation_id = env.register(Reputation, ());
    let reputation = StoredReputationClient::new(&env, &reputation_id);
    reputation.initialize(&admin);
    let escrow_id = env.register(MilestoneEscrow, ());
    let escrow = MilestoneEscrowClient::new(&env, &escrow_id);
    reputation.set_writer(&escrow_id);
    escrow.initialize(
        &builder,
        &token_id,
        &reputation_id,
        &String::from_str(&env, "Open source climate index"),
        &goal,
        &2_000,
    );

    Fixture {
        env,
        escrow,
        reputation,
        token,
        token_admin,
        builder,
        backer,
    }
}

#[test]
fn funds_and_tracks_weighted_contribution() {
    let fixture = setup(90_000_000);
    fixture.escrow.fund(&fixture.backer, &30_000_000);

    assert_eq!(fixture.escrow.contribution(&fixture.backer), 30_000_000);
    assert_eq!(fixture.escrow.campaign().funded, 30_000_000);
}

#[test]
fn releases_after_weighted_approval_and_updates_reputation() {
    let fixture = setup(90_000_000);
    fixture.escrow.fund(&fixture.backer, &90_000_000);
    fixture.escrow.approve(&fixture.backer, &0);
    let campaign = fixture.escrow.release();

    assert_eq!(campaign.current_milestone, 1);
    assert_eq!(campaign.released, 30_000_000);
    assert_eq!(fixture.token.balance(&fixture.builder), 30_000_000);
    let score = fixture.reputation.score(&fixture.builder);
    assert_eq!(score.completed, 1);
    assert_eq!(score.released, 30_000_000);
}

#[test]
fn blocks_release_below_sixty_percent_approval() {
    let fixture = setup(100_000_000);
    fixture.token_admin.mint(&fixture.builder, &100_000_000);
    fixture.escrow.fund(&fixture.backer, &50_000_000);
    fixture.escrow.fund(&fixture.builder, &50_000_000);
    fixture.escrow.approve(&fixture.backer, &0);

    assert!(fixture.escrow.try_release().is_err());
}

#[test]
fn refunds_an_underfunded_campaign_after_deadline() {
    let fixture = setup(100_000_000);
    fixture.escrow.fund(&fixture.backer, &40_000_000);
    fixture.env.ledger().set_timestamp(2_001);
    let amount = fixture.escrow.refund(&fixture.backer);

    assert_eq!(amount, 40_000_000);
    assert_eq!(fixture.token.balance(&fixture.backer), 100_000_000);
}

#[test]
fn rejects_duplicate_approval() {
    let fixture = setup(50_000_000);
    fixture.escrow.fund(&fixture.backer, &50_000_000);
    fixture.escrow.approve(&fixture.backer, &0);

    assert!(fixture.escrow.try_approve(&fixture.backer, &0).is_err());
}
