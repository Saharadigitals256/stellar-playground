//! Minimal Counter contract for the Soroban Playground.
//!
//! A tiny example contract the Playground UI can call on testnet:
//! `increment()` adds 1 to a stored counter, `get()` reads it, and
//! `reset()` sets it back to 0.
//!
//! `reset()` may be called by anyone — this is a demo contract, not a
//! production one. Do not use it to guard anything of value.
//!
//! Source only: this contract has NOT been deployed, so there is no
//! contract ID to use yet. Deploy it with the Stellar CLI
//! (`stellar contract deploy`) and put the resulting ID in `.env` as
//! `CONTRACT_ID`.

#![no_std]
use soroban_sdk::{contract, contractevent, contractimpl, symbol_short, Env, Symbol};

const COUNT: Symbol = symbol_short!("COUNT");

/// Emitted on every increment, carrying the new counter value.
#[contractevent(topics = ["incr"], data_format = "single-value")]
pub struct Incremented {
    pub new_count: u32,
}

#[contract]
pub struct Counter;

#[contractimpl]
impl Counter {
    /// Increment the stored counter by 1 and return the new value.
    /// Emits an `incr` event carrying the new value.
    pub fn increment(env: Env) -> u32 {
        let count: u32 = env.storage().instance().get(&COUNT).unwrap_or(0);
        let new_count = count + 1;
        env.storage().instance().set(&COUNT, &new_count);
        Incremented { new_count }.publish(&env);
        new_count
    }

    /// Return the current counter value (0 before any increment).
    pub fn get(env: Env) -> u32 {
        env.storage().instance().get(&COUNT).unwrap_or(0)
    }

    /// Set the counter back to 0 and return 0.
    /// Anyone may call this — demo contract, not production.
    pub fn reset(env: Env) -> u32 {
        env.storage().instance().set(&COUNT, &0u32);
        0
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::Events;

    fn setup() -> (Env, CounterClient<'static>) {
        let env = Env::default();
        let contract_id = env.register(Counter, ());
        let client = CounterClient::new(&env, &contract_id);
        (env, client)
    }

    #[test]
    fn get_returns_zero_initially() {
        let (_env, client) = setup();
        assert_eq!(client.get(), 0);
    }

    #[test]
    fn increment_returns_one_then_two() {
        let (_env, client) = setup();
        assert_eq!(client.increment(), 1);
        assert_eq!(client.increment(), 2);
        assert_eq!(client.get(), 2);
    }

    #[test]
    fn increment_emits_event() {
        let (env, client) = setup();
        client.increment();
        assert_eq!(env.events().all().events().len(), 1);
    }

    #[test]
    fn reset_returns_counter_to_zero() {
        let (_env, client) = setup();
        client.increment();
        client.increment();
        assert_eq!(client.reset(), 0);
        assert_eq!(client.get(), 0);
    }
}
