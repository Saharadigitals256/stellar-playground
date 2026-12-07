# Soroban Playground

Explore and call live Soroban smart contracts on the Stellar testnet, right from the browser. No setup, no wallet needed for reads.

## About

This repo is the Soroban Playground website — a place to explore Soroban smart contracts on the Stellar testnet without installing anything: paste a contract ID to check it exists on-chain, browse its functions, simulate calls against live testnet, and copy the exact Stellar CLI command to run a call for real.

<img src="assets/logo.jpg" alt="Ravine logo" width="200">

Built by Ravine.

## What it does

- Paste any testnet contract ID — it checks the contract really exists on-chain via the live Soroban RPC and shows its Wasm hash when found
- Function browser with the real XLM Stellar Asset Contract (full 14-function SEP-41/SAC interface), plus Hello World and Increment interface presets
- Pick a function and get typed argument fields; Simulate runs the call against live testnet through the official Stellar SDK (reads are free, no wallet)
- A ready-to-copy `stellar contract invoke` command that updates as you type, for signing and submitting write calls for real
- Live status strip showing the latest ledger and RPC health fetched from testnet
- The page explains plainly where simulation ends and a wallet signature begins

## Deploy

This site is a single static file, so any static host works — no build step, no server.

### GitHub Pages (free)

1. On GitHub, open this repo → **Settings** → **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose branch **main** and folder **/ (root)**, then **Save**.
4. After a minute or two, the site is live at `https://silver257-web.github.io/playground/`.

### Vercel (free)

Import this repo at [vercel.com/new](https://vercel.com/new) — no framework preset or build command needed. Vercel gives it a live URL automatically.

### Netlify (free)

Drag the repo folder onto [app.netlify.com/drop](https://app.netlify.com/drop), or import the repo — no build command needed.

## Run it locally

Open `index.html` in any modern browser, or serve it with:

```bash
git clone https://github.com/silver257-web/playground.git
cd playground
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser. The live features (testnet contract lookup, live simulation) need an internet connection.

## Contracts (Rust)

The repo includes one minimal example contract in `contracts/` — a Counter the Playground can call on testnet:

- `increment()` — adds 1 to a stored counter, emits an `incr` event with the new value, and returns it.
- `get()` — returns the current value (0 before any increment).
- `reset()` — sets the counter back to 0. Anyone may call it — this is a demo contract, not production.

Run the tests with:

```bash
cd contracts
cargo test
```

The contract is included as source only and is **not yet deployed** — there is no contract ID for it yet. Deploy it with the Stellar CLI (`stellar contract build`, then `stellar contract deploy`) and put the resulting ID in `.env` as `CONTRACT_ID`.

## Environment

Copy `.env.example` to `.env` and fill in the values:

```bash
cp .env.example .env
```

`.env` is gitignored and must never be committed. It holds public config only (network, RPC URLs, contract ID) — no secrets.

## Part of the Stellar Soroban Hub set

- Soroban Playground (this repo)
- Soroban Starter Studio
- Stellar App Directory
- Stellar Payments Demo
