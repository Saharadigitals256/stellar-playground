# Soroban Playground

Explore and call live Soroban smart contracts on the Stellar testnet, right from the browser. No setup, no wallet needed for reads.

## What it does

- Paste any testnet contract ID — it checks the contract really exists on-chain via the live Soroban RPC and shows its Wasm hash when found
- Function browser with the real XLM Stellar Asset Contract (full 14-function SEP-41/SAC interface), plus Hello World and Increment interface presets
- Pick a function and get typed argument fields; Simulate runs the call against live testnet through the official Stellar SDK (reads are free, no wallet)
- A ready-to-copy `stellar contract invoke` command that updates as you type, for signing and submitting write calls for real
- Live status strip showing the latest ledger and RPC health fetched from testnet
- The page explains plainly where simulation ends and a wallet signature begins

## Run it

Open `index.html` in a browser — it's a single self-contained file, no build step.

## Part of the Stellar Soroban Hub set

- Soroban Playground (this repo)
- Soroban Starter Studio
- Stellar App Directory
- Stellar Payments Demo
