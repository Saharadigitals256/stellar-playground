# Soroban Playground

Explore and call live Soroban smart contracts on the Stellar testnet, right from the browser. No setup, no wallet needed for reads — paste a contract ID and start poking at it.

## About

The Soroban Playground is a browser IDE for Stellar's testnet. You paste any testnet contract ID and it checks the contract really exists on-chain through the live Soroban RPC, shows its Wasm hash, and lets you browse its functions. Pick a function and you get typed argument fields; Simulate runs the call against live testnet through the official Stellar SDK, and the page hands you the exact `stellar contract invoke` command to run the call for real. It ships with presets for the XLM Stellar Asset Contract (the full 14-function SEP-41/SAC interface), plus Hello World and Increment examples, and a live status strip showing the latest ledger and RPC health. The page is upfront about where simulation ends and a wallet signature begins. A minimal Counter contract is included in `contracts/` as the example the Playground can call — it is source only and has not been deployed yet.

<img src="frontend/assets/logo.jpg" alt="Ravine logo" width="200">

Built by Ravine.

## What it does

- Paste any testnet contract ID — it checks the contract really exists on-chain via the live Soroban RPC and shows its Wasm hash when found
- Function browser with the real XLM Stellar Asset Contract (full 14-function SEP-41/SAC interface), plus Hello World and Increment interface presets
- Pick a function and get typed argument fields; Simulate runs the call against live testnet through the official Stellar SDK (reads are free, no wallet)
- A ready-to-copy `stellar contract invoke` command that updates as you type, for signing and submitting write calls for real
- Live status strip showing the latest ledger and RPC health fetched from testnet
- The page explains plainly where simulation ends and a wallet signature begins

## Layout

- `frontend/` — the website: `index.html`, `css/style.css`, `js/main.js`, `assets/logo.jpg`, `assets/logo-header.jpg`
- `contracts/` — the example Counter contract (`playground-counter`, soroban-sdk 30.0.0)
- `.env.example` — public config template; copy it to `.env` and never commit the real one
- `README.md` — this file

## Deploy

The site is a static site — no build step, no server — and the files a host needs are all in `frontend/`:

- **GitHub Pages:** the branch picker only offers the repo root or `/docs`, so use the Static HTML workflow instead — Pages → Build and deployment → GitHub Actions → Static HTML — and set the workflow's upload path to `frontend/`. The site then lives at `https://silver257-web.github.io/playground/`.
- **Vercel:** import the repo at [vercel.com/new](https://vercel.com/new) and set the Root Directory to `frontend/`. No framework preset or build command needed.
- **Netlify:** set the Publish directory to `frontend/`, or drag the `frontend/` folder onto [app.netlify.com/drop](https://app.netlify.com/drop).

## Run it locally

```bash
git clone https://github.com/silver257-web/playground.git
cd playground/frontend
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
stellar contract build    # WASM build (wasm32v1-none)
```

The contract is included as source only and is NOT yet deployed — there is no contract ID for it yet. Deploy it with the Stellar CLI (`stellar contract build`, then `stellar contract deploy`) and put the resulting ID in `.env` as `CONTRACT_ID`.

## Environment

Copy `.env.example` to `.env` and fill in the values:

```bash
cp .env.example .env
```

`.env` is gitignored and must never be committed. It holds public config only (network, RPC URLs, contract ID) — no secrets.

## Part of the Stellar Soroban set

- Soroban Playground (this repo)
- Soroban Starter Studio
- Stellar App Directory
- Stellar Payments Demo
- Heirloom
- Stub
- Stronghold
- Raincover
- Encore
- Mutual
