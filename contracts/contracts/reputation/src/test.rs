#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, Address, Env};

#[test]
fn writer_records_builder_progress() {
    let env = Env::default();
    env.mock_all_auths();
    let contract = env.register(Reputation, ());
    let client = ReputationClient::new(&env, &contract);
    let admin = Address::generate(&env);
    let writer = Address::generate(&env);
    let builder = Address::generate(&env);

    client.initialize(&admin);
    client.set_writer(&writer);
    let score = client.record_success(&writer, &builder, &25_000_000);

    assert_eq!(score.completed, 1);
    assert_eq!(score.released, 25_000_000);
    assert_eq!(client.score(&builder), score);
}

#[test]
fn initialization_is_one_time_only() {
    let env = Env::default();
    env.mock_all_auths();
    let contract = env.register(Reputation, ());
    let client = ReputationClient::new(&env, &contract);
    let admin = Address::generate(&env);

    client.initialize(&admin);
    assert!(client.try_initialize(&admin).is_err());
}

#[test]
fn rejects_zero_value_updates() {
    let env = Env::default();
    env.mock_all_auths();
    let contract = env.register(Reputation, ());
    let client = ReputationClient::new(&env, &contract);
    let admin = Address::generate(&env);
    let writer = Address::generate(&env);
    let builder = Address::generate(&env);

    client.initialize(&admin);
    client.set_writer(&writer);
    assert!(client.try_record_success(&writer, &builder, &0).is_err());
}
