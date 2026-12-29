# J-AIO

**Multi-wallet NFT automation suite** — minting, encrypted wallet vault, whitelist eligibility checking, PnL analytics, and collection operations across **Robinhood Chain** and **EVM chains** (plus Solana wallet operations in the vault).

Single self-hosted service: plain Node.js backend (no framework) + vanilla JS single-page frontend, bound to `localhost`.

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│  Browser (SPA, vanilla JS)                      │
│  nav: Minting · NFT · Wallets · Identity · Research · Infra │
│  shell: Ctrl+K command palette, light/night theme, mobile drawer
└───────────────┬─────────────────────────────────┘
                │ JSON API + session capability token
┌───────────────┴─────────────────────────────────┐
│  Node.js HTTP server (src/server.js)            │
│  - vault-locked by default (423 until unlock)   │
│  - mutating routes require session token        │
│  - module registry (mint, wallets, wl, ...)     │
└───────┬─────────────────────────────┬───────────┘
        │                             │
   EVM RPCs                    Marketplace APIs
 (Robinhood 4663,              (Blockscout,
  ETH, Base, ...)               OpenSea, Scatter)
```

- **No framework** — raw `http` server, module-based route registry (`src/*.js` each export their routes)
- **State** lives entirely in `data/` (gitignored): vault, wallets, settings, projects, caches
- **Keep-alive SPA routing** — every page renders once into its own container and is hidden (not destroyed) on navigation, so inputs, loaded NFTs and scroll position survive

### Security model

| Layer | Mechanism |
|---|---|
| Wallet storage | AES-256-GCM encrypted vault; key derived from master password via **scrypt** (KDF v2, N=131072; legacy v1 N=16384 auto-migrated) |
| Master password | Never stored — derived at runtime; vault files `0600`, dir `0700` |
| Session auth | Random 32-byte `base64url` capability token per session, constant-time comparison, invalidated on lock / idle timeout / shutdown |
| API surface | All mutating routes require the session token; vault-locked state returns `423` for everything except open routes (`state`, `unlock`, `chains`, `capture`) |
| API surface | Every API route requires the per-tab session token except `state`, `unlock`, `chains`, `capture`, `lock` and `fx`. Vault-locked state returns `423` for all other routes. SSE `/api/events` validates the token before opening the stream. |
| Network | Binds to `127.0.0.1` only — not exposed through reverse proxies |
| Key handling | Private keys leave the vault only to sign locally at execution time; generated keys are shown **once** in a non-dismissible export dialog with copy/download controls |
| Secret storage | Discord webhook URLs and private RPC URLs are sealed in the encrypted settings store, never returned by `/api/state`, and redacted from exports and audit views |
| Outbound fetches | `/api/img` resolves DNS and blocks loopback, private and link-local addresses on every redirect; `/api/webhook/test` and webhook settings accept Discord webhook URLs only |
| Browser policy | CSP allows scripts, styles, fonts and connections from self only; no Google Fonts or third-party CDN requests |
| Reads | Optional "public RPC only" mode so read calls never burn paid API quota |

---

## UI Modules

The shell has **six navigation groups**, a `Ctrl+K` / `Cmd+K` command palette, a persisted light/night theme (header icon or Settings), and a mobile drawer that closes with Escape, the scrim, or a nav pick. All pages share inline loading/empty states, accessible toasts, and modal focus trapping.

### Minting

| Page | Description |
|---|---|
| **Quick Mint** | Paste an OpenSea / launchpad link or contract. Detects the collection and chain, then walks through paste → wallets → review. Includes live wallet/group context and Chain Briefs entry points |
| **EVM Mint** | Full multi-wallet mint engine (see [Mint engine](#mint-engine) below) with presets, FCFS, simulate, armed mint and sticky execution bar |
| **WAR Mint** | First-come-first-served batch mint workspace for drops without a standard API |
| **Tasks** | Live task manager for active mints, snipers and automation runs. Stop one run or all runs; the header **Stop All** and Tasks button share one gated server route |

### NFT

| Page | Description |
|---|---|
| **Collection Manager** | Collection holdings, PnL report generation and the PnL card PNG generator (800×420, 16:9 crop, dark/light themes) |
| **NFT Sniper** | Watches collections for phase opens / supply changes; alerts and optional automated execution |
| **WL Checker** | Batch allowlist eligibility checking: per-wallet live status, phase matrix, stop control, CSV export |
| **Projects** | Saved whitelist projects and phases. Includes manual add, phase wallet review and per-row actions |
| **Auto Accept Offer** | Collection offer scanner with armed watchers and price thresholds |

### Wallets

| Page | Description |
|---|---|
| **Wallets** | Vault management: generate, import, export, rename, bulk rename, groups, balance refresh (EVM, Solana, Bitcoin keys). Group cards separate **selection** from **rename/delete** controls |
| **Delegation Scan** | Scans wallets for active EIP-7702 delegations and token approvals; one-click revoke |

### Identity

| Page | Description |
|---|---|
| **Accounts** | X/Twitter account pool: groups, proxies, connect/disconnect and connectivity tests |
| **X Engagement** | Engagement task execution (follow, like, retweet, reply, quote, tweet) across accounts |

### Research

| Page | Description |
|---|---|
| **Chain Briefs** | Dated research desk for Ethereum, Ink and Robinhood Chain. Each brief has an operator take, live gas strip, network snapshot, watch list, sources and a one-click "Open EVM Mint on this chain" action. Content ships in `public/data/chain-briefs.json`; the readable copy is [docs/CHAIN-BRIEF-2026-12.md](docs/CHAIN-BRIEF-2026-12.md) |

### Infra

| Page | Description |
|---|---|
| **Proxies** | Proxy pool management: add, group, probe |
| **RPC Endpoints** | RPC registry per chain: add, group, probe latency, seed public defaults. Private URLs are fetched only for the authenticated edit dialog |
| **Chains** | Chain registry (Ethereum, Ink, Robinhood, Base, Arbitrum, ...), custom EVM networks and private RPC overrides |
| **Settings** | Theme, ETH/USD and gas preferences, webhook, proxy test URL, idle auto-lock, key status and local lock. Numeric fields validate on client and server |
| **Logs** | Live log viewer (mint runs, WL checks, NFT ops, security, audit) |

Gas Calculator opens from the header. Legacy Check Eligible, Inventory/Transfer and PnL page modules remain in source for compatibility but are retired from navigation; unknown or legacy hashes fall back to Quick Mint.

---

## Mint engine

The EVM mint pipeline (`src/mint.js` + `src/launchpads.js`):

1. **Collection resolve** — contract/URL in → launchpad detection:
   - **SeaDrop / OpenSea drops** (`mintPublic` / `mintSigned`, payment-token aware)
   - **Manifold / Archetype** (merkle-gated `mint(auth, qty, affiliate, sig)`)
   - **Scatter** (EIP-1167 clones, `mint((bytes32,bytes32[]),uint256,address,bytes)`)
   - **Transient** (ERC-1155TL stacks, presale merkle + public phases)
   - **Custom ABI mode** — any contract, any function signature (auto-derived from selector when ABI is unavailable)
2. **Pre-flight per wallet** — `eth_call` simulation from each wallet before anything is broadcast: catches sold-out, per-wallet caps, wrong value, inactive phases
3. **Value guard** — tx value is locked to the verified phase price; mismatches abort
4. **Throttle handling** — two broadcast strategies:
   - *Parallel*: all nonces fetched up-front, single base fee, sign + send in one burst
   - *Sequential*: per-block throttled mints, retry with bumped priority
5. **Gas presets** — `ultra / low / normal / fast` (base-fee multiples + priority tiers)
6. **Live progress** — per-wallet status streamed to the UI (`/api/mint/events`)

Supporting modules: `src/abi.js` (ABI resolution: Etherscan V2 when a key is set, then Sourcify v2, plus selector fallback), `src/chains.js` (chain registry), `src/rpc.js` (bounded-concurrency probes, ordered failover, race reads and a broadcast guard), `src/fxrate.js` (ETH/USD and USD/IDR fallback chain), `src/eligibility.js` (allowlist/drop eligibility).

### Chain and RPC defaults

- Built-in public RPC lists cover Ethereum, Ink and Robinhood Chain (plus Arc and other EVM networks). `JAIO_RPC_ETHEREUM`, `JAIO_RPC_INK`, `JAIO_RPC_ROBINHOOD` and `JAIO_RPC_ARC` prepend extra URLs; comma-separated values are supported.
- No provider API keys are hardcoded. Env or Settings keys are only used to query the provider when supplied by the operator.
- Gas and FX reads fail over across independent sources: Coinbase, CoinGecko, Binance, open.er-api, Frankfurter and exchangerate-api. A stale last-good value is kept instead of returning `null` after a transient outage.
- Research snapshots and source lists live under [docs/research/](docs/research/); implementation and security notes are in [docs/research/backend-fixes.md](docs/research/backend-fixes.md).

---

## Repository structure

```
src/                 backend modules
  server.js          HTTP server, route registry, session guard, CSP
  store.js           encrypted vault (AES-256-GCM + scrypt), session capabilities
  wallets.js         wallet CRUD, generation, disperse/consolidate
  mint.js            EVM mint engine (preflight, broadcast, throttle modes)
  launchpads.js      launchpad resolvers (SeaDrop/Manifold/Scatter/Transient/OpenSea)
  wl.js              whitelist checker engine
  nftview.js         inventory, transfers
  nftops.js          listings, offers, sweep, floor war
  sniper.js          phase/supply watchdog
  pnl.js             multi-wallet PnL scanner (Blockscout public API)
  pnl_card.py        PnL card PNG renderer
  accounts.js        X/Twitter account pool
  xmodule.js         X/Twitter automation (like, retweet, follow)
  taskmgr.js         task queue/scheduler
  chains.js          chain registry (Robinhood 4663, ETH, Base, ...)
  rpc.js / proxies.js  infra registries + probing
  btc.js / fxrate.js   BTC transfer + FX rates
  keys.js / abi.js     key probing + ABI resolution
  notify.js / activity.js  notifications + audit trail
public/              frontend (vanilla JS SPA)
  refresh.css        local Poppins faces, night/light tokens, shell, responsive layouts
  js/shell.js        theme, mobile drawer, Ctrl+K command palette, shortcuts
  js/learn.js        Chain Briefs renderer (reads data/chain-briefs.json)
  data/chain-briefs.json  dated Ethereum, Ink and Robinhood briefs
  fonts/             self-hosted Poppins TTF files, no external font requests
  js/                page modules, shared UI (core.js) and boot/router (boot.js)
contracts/           Solidity utilities (BatchNftSender)
scripts/             build helpers (batch sender artifact)
capture/             browser extension for on-chain capture flows
docs/                research briefs, Chain Briefs article, audits and release notes
```

---

## Setup

```bash
npm install
npm start            # serves on http://127.0.0.1:8899
```

First run: open the UI, set a master password to initialize the vault, then generate or import wallets.

Runtime state (wallets, secrets, settings, logs) is created under `data/` and `logs/` — both gitignored. **This repository contains system code only; no credentials are included.**

## Requirements

- Node.js ≥ 18
- Python 3 (optional, only for `pnl_card.py` rendering — needs `pillow`)
