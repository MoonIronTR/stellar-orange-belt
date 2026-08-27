#![no_std]

use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype,
    panic_with_error, token, vec, Address, Env, IntoVal, String, Symbol,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const INSTANCE_TTL: u32 = 30 * DAY_IN_LEDGERS;
const PERSISTENT_TTL: u32 = 180 * DAY_IN_LEDGERS;
const MILESTONE_COUNT: u32 = 3;
const APPROVAL_BPS: i128 = 6_000;

#[contractclient(name = "ReputationClient")]
pub trait ReputationInterface {
    fn record_success(
        env: Env,
        authority: Address,
        builder: Address,
        amount: i128,
    ) -> ReputationScore;
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReputationScore {
    pub builder: Address,
    pub completed: u32,
    pub released: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Config,
    Contribution(Address),
    Approval(u32, Address),
    ApprovalTotal(u32),
    Released(u32),
    Refunded(Address),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Campaign {
    pub builder: Address,
    pub token: Address,
    pub reputation: Address,
    pub title: String,
    pub goal: i128,
    pub funded: i128,
    pub released: i128,
    pub deadline: u64,
    pub current_milestone: u32,
}

#[contractevent]
pub struct Funded {
    #[topic]
    pub backer: Address,
    pub amount: i128,
    pub campaign_total: i128,
}

#[contractevent]
pub struct Approved {
    #[topic]
    pub backer: Address,
    #[topic]
    pub milestone: u32,
    pub weight: i128,
    pub approval_total: i128,
}

#[contractevent]
pub struct Released {
    #[topic]
    pub milestone: u32,
    pub builder: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Refunded {
    #[topic]
    pub backer: Address,
    pub amount: i128,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum EscrowError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidAmount = 3,
    CampaignClosed = 4,
    NoContribution = 5,
    AlreadyApproved = 6,
    ApprovalPending = 7,
    MilestoneComplete = 8,
    RefundUnavailable = 9,
    AlreadyRefunded = 10,
}

#[contract]
pub struct MilestoneEscrow;

#[contractimpl]
impl MilestoneEscrow {
    pub fn initialize(
        env: Env,
        builder: Address,
        token: Address,
        reputation: Address,
        title: String,
        goal: i128,
        deadline: u64,
    ) -> Campaign {
        if env.storage().instance().has(&DataKey::Config) {
            panic_with_error!(&env, EscrowError::AlreadyInitialized);
        }
        if goal <= 0 || deadline <= env.ledger().timestamp() {
            panic_with_error!(&env, EscrowError::InvalidAmount);
        }
        builder.require_auth();
        let campaign = Campaign {
            builder,
            token,
            reputation,
            title,
            goal,
            funded: 0,
            released: 0,
            deadline,
            current_milestone: 0,
        };
        env.storage().instance().set(&DataKey::Config, &campaign);
        Self::bump_instance(&env);
        campaign
    }

    pub fn campaign(env: Env) -> Campaign {
        Self::load(&env)
    }

    pub fn contribution(env: Env, backer: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::Contribution(backer))
            .unwrap_or(0)
    }

    pub fn approval_total(env: Env, milestone: u32) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::ApprovalTotal(milestone))
            .unwrap_or(0)
    }

    pub fn fund(env: Env, backer: Address, amount: i128) -> Campaign {
        if amount <= 0 {
            panic_with_error!(&env, EscrowError::InvalidAmount);
        }
        let mut campaign = Self::load(&env);
        if env.ledger().timestamp() >= campaign.deadline
            || campaign.current_milestone >= MILESTONE_COUNT
        {
            panic_with_error!(&env, EscrowError::CampaignClosed);
        }
        backer.require_auth();
        token::TokenClient::new(&env, &campaign.token).transfer(
            &backer,
            &env.current_contract_address(),
            &amount,
        );

        let key = DataKey::Contribution(backer.clone());
        let contribution = Self::contribution(env.clone(), backer.clone()) + amount;
        env.storage().persistent().set(&key, &contribution);
        Self::bump_key(&env, &key);
        campaign.funded += amount;
        Self::save(&env, &campaign);
        Funded {
            backer,
            amount,
            campaign_total: campaign.funded,
        }
        .publish(&env);
        campaign
    }

    pub fn approve(env: Env, backer: Address, milestone: u32) -> i128 {
        let campaign = Self::load(&env);
        if milestone != campaign.current_milestone || milestone >= MILESTONE_COUNT {
            panic_with_error!(&env, EscrowError::MilestoneComplete);
        }
        backer.require_auth();
        let weight = Self::contribution(env.clone(), backer.clone());
        if weight <= 0 {
            panic_with_error!(&env, EscrowError::NoContribution);
        }
        let voter_key = DataKey::Approval(milestone, backer.clone());
        if env.storage().persistent().has(&voter_key) {
            panic_with_error!(&env, EscrowError::AlreadyApproved);
        }
        let total_key = DataKey::ApprovalTotal(milestone);
        let total = Self::approval_total(env.clone(), milestone) + weight;
        env.storage().persistent().set(&voter_key, &true);
        env.storage().persistent().set(&total_key, &total);
        Self::bump_key(&env, &voter_key);
        Self::bump_key(&env, &total_key);
        Approved {
            backer,
            milestone,
            weight,
            approval_total: total,
        }
        .publish(&env);
        total
    }

    pub fn release(env: Env) -> Campaign {
        let mut campaign = Self::load(&env);
        campaign.builder.require_auth();
        if campaign.current_milestone >= MILESTONE_COUNT {
            panic_with_error!(&env, EscrowError::MilestoneComplete);
        }
        let approvals = Self::approval_total(env.clone(), campaign.current_milestone);
        if campaign.funded < campaign.goal || approvals * 10_000 < campaign.funded * APPROVAL_BPS {
            panic_with_error!(&env, EscrowError::ApprovalPending);
        }

        let remaining = campaign.funded - campaign.released;
        let amount = if campaign.current_milestone == MILESTONE_COUNT - 1 {
            remaining
        } else {
            campaign.funded / i128::from(MILESTONE_COUNT)
        };
        token::TokenClient::new(&env, &campaign.token).transfer(
            &env.current_contract_address(),
            &campaign.builder,
            &amount,
        );

        let authority = env.current_contract_address();
        let args = vec![
            &env,
            authority.clone().into_val(&env),
            campaign.builder.clone().into_val(&env),
            amount.into_val(&env),
        ];
        env.authorize_as_current_contract(vec![
            &env,
            InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: campaign.reputation.clone(),
                    fn_name: Symbol::new(&env, "record_success"),
                    args,
                },
                sub_invocations: vec![&env],
            }),
        ]);
        ReputationClient::new(&env, &campaign.reputation).record_success(
            &authority,
            &campaign.builder,
            &amount,
        );

        let milestone = campaign.current_milestone;
        campaign.released += amount;
        campaign.current_milestone += 1;
        env.storage()
            .persistent()
            .set(&DataKey::Released(milestone), &true);
        Self::save(&env, &campaign);
        Released {
            milestone,
            builder: campaign.builder.clone(),
            amount,
        }
        .publish(&env);
        campaign
    }

    pub fn refund(env: Env, backer: Address) -> i128 {
        let campaign = Self::load(&env);
        if env.ledger().timestamp() < campaign.deadline || campaign.funded >= campaign.goal {
            panic_with_error!(&env, EscrowError::RefundUnavailable);
        }
        backer.require_auth();
        let refund_key = DataKey::Refunded(backer.clone());
        if env.storage().persistent().has(&refund_key) {
            panic_with_error!(&env, EscrowError::AlreadyRefunded);
        }
        let amount = Self::contribution(env.clone(), backer.clone());
        if amount <= 0 {
            panic_with_error!(&env, EscrowError::NoContribution);
        }
        env.storage().persistent().set(&refund_key, &true);
        Self::bump_key(&env, &refund_key);
        token::TokenClient::new(&env, &campaign.token).transfer(
            &env.current_contract_address(),
            &backer,
            &amount,
        );
        Refunded { backer, amount }.publish(&env);
        amount
    }

    fn load(env: &Env) -> Campaign {
        env.storage()
            .instance()
            .get(&DataKey::Config)
            .unwrap_or_else(|| panic_with_error!(env, EscrowError::NotInitialized))
    }

    fn save(env: &Env, campaign: &Campaign) {
        env.storage().instance().set(&DataKey::Config, campaign);
        Self::bump_instance(env);
    }

    fn bump_instance(env: &Env) {
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_TTL - DAY_IN_LEDGERS, INSTANCE_TTL);
    }

    fn bump_key(env: &Env, key: &DataKey) {
        env.storage()
            .persistent()
            .extend_ttl(key, PERSISTENT_TTL - DAY_IN_LEDGERS, PERSISTENT_TTL);
    }
}

mod test;
