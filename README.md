# Proofline

[![Quality Gate](https://github.com/MoonIronTR/stellar-orange-belt/actions/workflows/ci.yml/badge.svg)](https://github.com/MoonIronTR/stellar-orange-belt/actions/workflows/ci.yml)
[![Deploy Web](https://github.com/MoonIronTR/stellar-orange-belt/actions/workflows/pages.yml/badge.svg)](https://github.com/MoonIronTR/stellar-orange-belt/actions/workflows/pages.yml)

Proofline is a production-oriented milestone escrow for public-goods funding on Stellar. Backers commit testnet XLM, approve delivered milestones with contribution-weighted votes, and release funds only after the contract reaches a 60% approval threshold. Each successful release writes a delivery record to a second reputation contract.

[Live demo](https://moonirontr.github.io/stellar-orange-belt/) · [1-minute demo video](https://github.com/MoonIronTR/stellar-orange-belt/releases/download/v1.0.0-orange-belt/proofline-demo.webm) · [Escrow on Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCP6UNQ6GJLZ44SPTNYGT4KP7OBMPGK7CB2KZB77PO4ST2AYT4UWAFY6)

![Proofline campaign workspace](docs/screenshots/desktop.png)

## What It Demonstrates

| Level 3 requirement | Implementation |
| --- | --- |
| Advanced smart contracts | Weighted approvals, three staged releases, native XLM custody, deadline refunds, authorization, TTL management, typed errors and events |
| Inter-contract communication | Escrow authorizes and calls `reputation.record_success` during each atomic release |
| Event streaming | Frontend polls Soroban RPC `getEvents` every 6 seconds and merges funded, approved, released and refunded events by cursor |
| CI/CD | GitHub Actions runs frontend, browser and contract checks; successful `main` builds deploy to GitHub Pages |
| Deployment workflow | Manual, secret-backed testnet workflow builds, deploys, initializes and links both contracts |
| Mobile frontend | Responsive 390 px layout with no horizontal overflow, covered by Playwright |
| Loading and errors | Explicit preparing, wallet approval, pending, success and failure states; provider and contract errors are normalized |
| Tests | 8 contract tests, 13 frontend unit tests and 5 passing browser checks |
| Production architecture | Isolated contract/client/UI layers, integer stroop accounting, environment config, least-privilege workflows and reproducible builds |

## Verified Testnet Deployment

| Component | Address / transaction |
| --- | --- |
| Milestone escrow | [`CCP6UNQ…AFY6`](https://stellar.expert/explorer/testnet/contract/CCP6UNQ6GJLZ44SPTNYGT4KP7OBMPGK7CB2KZB77PO4ST2AYT4UWAFY6) |
| Builder reputation | [`CAVKA5CY…SNBF`](https://stellar.expert/explorer/testnet/contract/CAVKA5CYFUJIQPTG2PN6CWAB2UMUVUDP3RITHEPJFQQ2N2FO5EUGSNBF) |
| Release + inter-contract call | [`48179a5a…e525`](https://stellar.expert/explorer/testnet/tx/48179a5ad11d74173f4565cedaa1fe13971e0943b040d182da467808047ae525) |
| Fund transaction | [`cfa49c85…f5a7`](https://stellar.expert/explorer/testnet/tx/cfa49c853a5fcc4b440d9d22b3c214e3723bdfe14c0b81a83fea82b7341af5a7) |
| Approval transaction | [`b48c9cc9…b55f`](https://stellar.expert/explorer/testnet/tx/b48c9cc9f32b05710f6cff9370095ba3ea1e6dea44669a860df6b1f7fbc9b55f) |

The verified release transferred 25 XLM, updated the builder reputation score through an authorized nested contract call, and emitted both `reputation_updated` and `released` events. Full hashes and WASM checksums are in [the deployment record](docs/DEPLOYMENT.md).

## Architecture

```mermaid
flowchart LR
    W[Freighter / xBull / Albedo / Rabet] --> UI[React client]
    UI --> RPC[Stellar RPC]
    UI --> E[6-second event sync]
    RPC --> ESC[Milestone Escrow]
    ESC --> XLM[Native XLM SAC]
    ESC -->|authorized nested call| REP[Builder Reputation]
    ESC --> E
    REP --> E
```

`contracts/contracts/milestone-escrow` owns funds, contributions, approvals, releases and refunds. `contracts/contracts/reputation` accepts writes only from the configured escrow contract. `src/lib` contains network, wallet, error and RPC boundaries; `src/hooks/useProofline.ts` synchronizes those boundaries with React; UI components remain presentation-focused.

## Run Locally

Prerequisites: Node.js 24+, Rust 1.98+, Stellar CLI 28+ and a supported Stellar wallet.

```bash
git clone https://github.com/MoonIronTR/stellar-orange-belt.git
cd stellar-orange-belt
npm ci
copy .env.example .env
npm run dev
```

Open `http://localhost:5173/stellar-orange-belt/`. The checked-in defaults point to the public testnet deployment; environment variables can replace both contract IDs, RPC URL and simulation source.

## Test and Build

```bash
npm run lint
npm run audit:prod
npm run test
npm run build
npm run test:e2e
npm run verify:submission
cargo fmt --manifest-path contracts/Cargo.toml --all -- --check
cargo test --manifest-path contracts/Cargo.toml
stellar contract build --manifest-path contracts/Cargo.toml --optimize=false
```

The contract suite covers funding, weighted approvals, release thresholds, XLM transfers, inter-contract reputation updates, refunds, duplicate approvals and reputation authorization. Frontend tests cover amount conversion, provider error classification, event deduplication and ordering, desktop rendering, wallet options and mobile overflow. Event refreshes use an in-flight guard so a slow RPC request cannot create overlapping polling calls.

## CI/CD and Deployment

- `.github/workflows/ci.yml`: Rust formatting/tests/WASM build plus frontend lint/unit/build/Playwright checks.
- `.github/workflows/pages.yml`: builds `main` with repository variables and deploys the `dist` artifact to GitHub Pages.
- `.github/workflows/contracts.yml`: manual testnet deployment using the protected `STELLAR_SECRET_KEY` environment secret.
- `.npmrc` disables dependency lifecycle scripts because WalletsKit includes unused hardware-wallet transitive packages with non-portable install hooks.
- Root overrides pin patched Axios, protobufjs and UUID releases; the production audit has no moderate, high or critical findings.

After a contract deployment, update the three repository variables `ESCROW_CONTRACT_ID`, `REPUTATION_CONTRACT_ID` and `VIEW_SOURCE`, then rerun **Deploy Web**.

## Submission Evidence

### Mobile responsive UI

![Mobile responsive campaign](docs/screenshots/mobile.png)

### CI/CD pipeline

![Successful GitHub Actions pipeline](docs/screenshots/ci-pipeline.png)

### Test output: 5 passing browser tests

![Playwright output with five passing tests](docs/screenshots/test-output.png)

### Wallet options

![Four wallet providers](docs/screenshots/wallet-options.png)

## Security Notes

- XLM values remain integer `i128` stroops inside contracts; floating-point values are UI-only.
- Builder, backer and admin actions use Stellar authorization; contract-to-contract writes use `authorize_as_current_contract` with exact arguments.
- Escrow releases require a funded goal and 60% contribution-weighted approval. Underfunded campaigns unlock per-backer refunds only after the deadline.
- Persistent and instance storage extend TTLs on write.
- The app never receives or stores secret keys; wallet providers sign prepared transactions.

This software is an educational testnet project and has not received an external security audit.
