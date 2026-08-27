#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address,
    Env,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const INSTANCE_TTL: u32 = 30 * DAY_IN_LEDGERS;
const PERSISTENT_TTL: u32 = 180 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Admin,
    Writer,
    Score(Address),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BuilderScore {
    pub builder: Address,
    pub completed: u32,
    pub released: i128,
}

#[contractevent]
pub struct ReputationUpdated {
    #[topic]
    pub builder: Address,
    pub completed: u32,
    pub released: i128,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum ReputationError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidAmount = 3,
    Unauthorized = 4,
}

#[contract]
pub struct Reputation;

#[contractimpl]
impl Reputation {
    pub fn initialize(env: Env, admin: Address) {
        if env.storage().instance().has(&DataKey::Admin) {
            panic_with_error!(&env, ReputationError::AlreadyInitialized);
        }
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &admin);
        Self::bump_instance(&env);
    }

    pub fn set_writer(env: Env, writer: Address) {
        let admin: Address = env
            .storage()
            .instance()
            .get(&DataKey::Admin)
            .unwrap_or_else(|| panic_with_error!(&env, ReputationError::NotInitialized));
        admin.require_auth();
        env.storage().instance().set(&DataKey::Writer, &writer);
        Self::bump_instance(&env);
    }

    pub fn record_success(
        env: Env,
        authority: Address,
        builder: Address,
        amount: i128,
    ) -> BuilderScore {
        if amount <= 0 {
            panic_with_error!(&env, ReputationError::InvalidAmount);
        }
        let writer: Address = env
            .storage()
            .instance()
            .get(&DataKey::Writer)
            .unwrap_or_else(|| panic_with_error!(&env, ReputationError::NotInitialized));
        if authority != writer {
            authority.require_auth();
            panic_with_error!(&env, ReputationError::Unauthorized);
        }
        authority.require_auth();

        let key = DataKey::Score(builder.clone());
        let mut score = Self::score(env.clone(), builder.clone());
        score.completed += 1;
        score.released += amount;
        env.storage().persistent().set(&key, &score);
        env.storage().persistent().extend_ttl(
            &key,
            PERSISTENT_TTL - DAY_IN_LEDGERS,
            PERSISTENT_TTL,
        );
        Self::bump_instance(&env);

        ReputationUpdated {
            builder,
            completed: score.completed,
            released: score.released,
        }
        .publish(&env);
        score
    }

    pub fn score(env: Env, builder: Address) -> BuilderScore {
        env.storage()
            .persistent()
            .get(&DataKey::Score(builder.clone()))
            .unwrap_or(BuilderScore {
                builder,
                completed: 0,
                released: 0,
            })
    }

    pub fn writer(env: Env) -> Option<Address> {
        env.storage().instance().get(&DataKey::Writer)
    }

    fn bump_instance(env: &Env) {
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_TTL - DAY_IN_LEDGERS, INSTANCE_TTL);
    }
}

mod test;
