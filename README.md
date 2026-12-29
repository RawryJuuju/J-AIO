# J-AIO

**Multi-wallet NFT execution desk** for **Ethereum, Ink, Robinhood Chain** and other EVM networks, with an encrypted wallet vault, minting, eligibility checking, collection operations and a dated research desk. Solana and Bitcoin keys are supported in the vault.

Single self-hosted service: plain Node.js backend (no framework) + vanilla JS single-page frontend, bound to `127.0.0.1`.

---

## Architecture

```
┌───────────────────────────────────────────────────────────────┐
│ Browser SPA (vanilla JS)                                      │
│ nav: Minting · NFT · Wallets · Identity · Research · Infra    │
│ shell: Ctrl+K palette · night/light theme · mobile drawer     │
└───────────────────────────────┬───────────────────────────────┘
                                │ JSON API + per-tab session token
┌───────────────────────────────┴───────────────────────────────┐
│ Node.js HTTP server (src/server.js)                           │
│ - vault locked until unlock; open routes are explicit          │
│ - non-open APIs + SSE stream require the session token        │
│ - module registry: mint, wallets, wl, nft, rpc, ...           │
└───────────────┬───────────────────────────────┬───────────────┘
                │                               │
     EVM RPCs / Solana RPC               Marketplace / data APIs
 (Ethereum, Ink, Robinhood, ...)     (OpenSea, Blockscout, FX, ...)
```

- **No framework**: raw `http` server. `src/server.js` owns the route table and session guard; other backend modules export engines and helpers (wallet vault, mint pipeline, RPC, launchpads, etc.).
- **State** lives entirely in `data/` (gitignored at the repository root): vault, wallets, settings, projects, caches
- **Keep-alive SPA routing**: every page renders once into its own container and is hidden (not destroyed) on navigation, so inputs, loaded NFTs and scroll position survive
- **Chain Briefs data** is a tracked asset at `public/data/chain-briefs.json`; the app fetches it at runtime and the root `data/` ignore rule is anchored so it is never skipped.

### Security model

| Layer | Mechanism |
|---|---|
| Wallet storage | AES-256-GCM encrypted vault; key derived from master password via **scrypt** (KDF v2, N=131072; legacy v1 N=16384 auto-migrated) |
| Master password | Never stored — derived at runtime; on POSIX systems vault files are created `0600` in a `0700` directory (Windows relies on the user profile ACLs) |
| Session auth | Random 32-byte `base64url` capability token per session, constant-time comparison, invalidated on lock / idle timeout / shutdown |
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

Gas Calculator opens from the header. Retired Check Eligible, Inventory/Transfer and PnL pages stay in source as compatibility modules but are hidden from navigation and blocked from direct hashes; unknown or legacy hashes fall back to Quick Mint. Collection Manager's PnL card remains active.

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
  nftview.js         collection inventory, transfers and PnL collection scan
  nftops.js          listings, offers, sweep, floor war (uses batchSender.artifact.json)
  sniper.js          phase/supply watchdog
  pnl.js             PnL card config/theme and summary helpers
  pnl_card.py        optional standalone Pillow CLI renderer for an 800x420 PnL card
  accounts.js        X/Twitter account pool
  xmodule.js         X/Twitter automation (like, retweet, follow)
  taskmgr.js         task queue/scheduler
  chains.js          chain registry (Ethereum, Ink, Robinhood 4663, Base, ...)
  rpc.js / proxies.js  RPC and proxy registries, probing and failover
  fxrate.js          ETH/USD and USD/IDR fallback rates
  keys.js / abi.js   provider-key probing and ABI resolution
  notify.js / activity.js  webhook notification helper + audit trail
  eligibility.js     allowlist / drop eligibility helpers
  batchSender.artifact.json  committed ABI/bytecode consumed at runtime by nftops.js;
                     regenerate deliberately from contracts/BatchNftSender.sol with scripts/build-batch-sender.js
public/              frontend (vanilla JS SPA, self-hosted fonts)
  index.html         app shell, lock screen, modal/palette/confirm layers
  refresh.css        local Poppins faces, night/light tokens, shell, responsive layouts
  style.css          original component styles kept for legacy page modules
  js/shell.js        theme, mobile drawer, Ctrl+K command palette, shortcuts
  js/learn.js        Chain Briefs renderer (reads data/chain-briefs.json)
  data/chain-briefs.json  dated Ethereum, Ink and Robinhood briefs
  fonts/             single Poppins TTF source for UI and src/pnl_card.py
  js/                page modules, shared UI (core.js) and boot/router (boot.js)
contracts/           Solidity utilities (BatchNftSender)
scripts/             build-batch-sender.js + zero-dependency check.js
capture/             browser extension for on-chain capture flows
docs/                article, release notes, research, baseline audits and final audit
```

`data/`, `logs/`, `node_modules/`, local QA artifacts and editor/OS clutter are gitignored.

---

## Setup

```bash
npm ci               # reproducible install from package-lock.json (registry.npmjs.org)
npm run check        # syntax + JSON + required-file + accidental-secret smoke check
npm start            # serves on http://127.0.0.1:8899
```

Use `npm install <pkg>` only when intentionally changing dependencies; commit the regenerated lockfile. First run: open the UI, set a master password to initialize the vault, then generate or import wallets.

Runtime state (wallets, secrets, settings, logs) is created under the root `data/` and `logs/` directories and is gitignored. No live credentials are intentionally present in the tracked tree; the old Arc provider key from earlier history still needs operator revocation (see below).

### Requirements

- Node.js >= 20 (tested on Node 24; use a current LTS release)
- npm (the lockfile pins compatible transitive versions; see package.json overrides)
- Python 3 + Pillow (optional, only for `src/pnl_card.py` PNG rendering)
- An internet connection for live RPC, FX and marketplace lookups; all data requests can fail over or be replaced with private endpoints in Settings / `JAIO_RPC_<CHAIN>` env vars.

---

## Documentation map

| Document | Purpose |
|---|---|
| [CHAIN-BRIEF-2026-12.md](docs/CHAIN-BRIEF-2026-12.md) | Canonical dated research article for Ethereum, Ink and Robinhood Chain (30 sources, 29 Dec 2026 snapshot) |
| [docs/research/](docs/research/) | Raw working notes behind the article, including corrected figures and the Robinhood fact-check |
| [docs/audit/](docs/audit/) | Baseline audit reports plus the final total audit (repo, security, dependencies, docs, QA status) |
| [docs/RELEASE-NOTES-2026-12-29.md](docs/RELEASE-NOTES-2026-12-29.md) | What changed in the UI/UX, backend and security pass, with verification evidence and known limits |
| [docs/README.md](docs/README.md) | Index of every document and which snapshot is authoritative |

---

## Audit and verification

```bash
npm run check        # repository smoke check (always runnable)
npm audit            # dependency advisory check (expected: 0 known advisories)
```

The 29 December 2026 pass also ran browser QA with a seeded vault outside the repository: 56 Playwright flow assertions, axe-core on 19 pages x 2 viewports x 2 themes (0 violations), 390-1280 px overflow probes, RPC/ABI/FX live probes, and session/secret/SSRF checks. See [docs/audit/2026-12-29-full-audit.md](docs/audit/2026-12-29-full-audit.md) for the current audit, residual risks and reproduction notes. No real on-chain transaction was broadcast in QA.

## License

ISC. See [LICENSE](LICENSE). Poppins font files in `public/fonts` are under the SIL Open Font License; see [public/fonts/OFL.txt](public/fonts/OFL.txt) and keep that licence with any redistribution.
