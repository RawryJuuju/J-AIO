# J-AIO release notes: 29 December 2026

Baseline: `main` at `dbe836c` (22 October 2026). Snapshot time: 29 December 2026, WIB.
This pass covered the requested "learn the latest Ethereum, Ink and Robinhood Chain, update J-AIO, fix UI/UX" work. No git commit or push was made from this working tree.

## 1. Research deliverables

- [CHAIN-BRIEF-2026-12.md](CHAIN-BRIEF-2026-12.md) is the readable operator article for Ethereum, Ink and Robinhood Chain.
- `public/data/chain-briefs.json` is the structured copy rendered by the new in-app **Chain Briefs** page. It has 3 chains, 30 dated sources, 8 network-snapshot rows per chain, dated watch items and a J-AIO change list per chain.
- Raw working research lives in [docs/research/](research/): `eth.md`, `ink.md`, `robinhood.md`, `robinhood-fast.md` and `backend-fixes.md`. Where two research passes disagreed, the published brief uses the corrected or hedged version:
  - Robinhood Chain base fee is about **0.02 gwei**, not 20 gwei. The old `robinhood.md` figure is wrong; `robinhood-fast.md` and the published brief use 20,000,000 wei = 0.02 gwei.
  - The rumoured Robinhood "conduit" address is omitted. It could not be proven canonical.
  - USDG name/symbol varied between probes (`USDG`/`Global Dollar` vs empty strings); the brief says ticker unconfirmed in automation, six decimals, and never a gas token.
  - Press-only claims are marked reported. One example: Ink targeting a Q1 2027 token launch (The Defiant headline, 17 December). Another: Robinhood Wallet's free-gas window ending 31 December, which never covered J-AIO's own signers.

### Three things a minter should take away

1. **Ethereum is cheap now and faces a gas-accounting fork soon.** Base fee printed 0.10-0.14 gwei in the 28-29 December sample. Glamsterdam is targeted for 26 January 2027 (still marked unconfirmed). EIP-8037/8038, EIP-2780 and EIP-7976 change state-creation, state-access and calldata costs; re-check gas estimates after the fork. Ankr now needs a key, Etherscan V1 is dead and V2 needs a key. Read the full brief for what this means for state-heavy mints.
2. **Ink is a token-plus-NFT lab with cheap ETH gas, but the activity is concentrated and young.** 404-style launches (Otomate, QUOTRONS, 404 Machine) dominate visible activity; holders' fee share is a project promise with code attached. Gas is ETH on an OP Stack L2 at roughly 0.001-0.002 gwei base fee. The official FAQ still offers no token/airdrop details; the Q1 2027 TGE is a press report. No Ink paymaster or subsidy is used by J-AIO's EOA mints.
3. **Robinhood Chain is cheap, semi-custodial and RWA/stock-token first.** Sub-second blocks, ETH gas at about 0.02 gwei, TVL around USD 1.0-1.02 billion at the snapshot, but one central sequencer, a 7-of-8 upgrade multisig and no Stage 0 status per ETHBEAT. NFT activity is thin. Validate against a deeper block for high-value actions and keep only spending balances in hot wallets. The complete details, caveats and 30 sources are in the article.

## 2. UI/UX and accessibility changes

Audit evidence (baseline snapshots taken before the fixes): [docs/audit/baseline/ui-visual.md](audit/baseline/ui-visual.md), [docs/audit/baseline/a11y.md](audit/baseline/a11y.md), [docs/audit/baseline/ux-flows.md](audit/baseline/ux-flows.md), [docs/audit/baseline/backend-chains.md](audit/baseline/backend-chains.md). The post-fix total audit is [docs/audit/2026-12-29-full-audit.md](audit/2026-12-29-full-audit.md).

### Shell and design system

- Rebuilt `public/index.html` around a local-font shell: local Poppins faces (`public/fonts`), no Google Fonts request, a proper night/light token system, accessible focus rings, skip link and `aria-live` notification region.
- New `public/refresh.css` covers both themes, the lock screen, header, sidebar, cards, forms, tables, toasts, modals and responsive layouts down to 390 px and up to 1440 px.
- Header theme toggle with persisted `jaio_theme`, live gas chain selector, ETH price and WIB clock.
- Mobile navigation drawer closes with Escape, the scrim, the X button or a page pick; focus returns to the menu trigger.
- `Ctrl+K` / `Cmd+K` command palette searches pages, including chain keywords. The palette has combobox/listbox roles, keyboard navigation, focus trap and focus restore.
- Page titles and hash routes now stay in sync. Legacy hidden pages are no longer reachable by hash; unknown or retired hashes fall back to Quick Mint with a notice.
- New **Chain Briefs** page under Research: chain tabs with live gas, dated verification badge, operator take, sections, watch list, J-AIO changes, source list and network snapshot. "Open EVM Mint on this chain" preselects the chain.
- Quick Mint and WAR Mint gained onboarding cards, wallet/group context and entry points to Chain Briefs.
- X Engagement uses a two-zone layout that stacks cleanly on phones.

### Fixes driven by the audits

- **Mint fire bar** no longer overlaps fields. It is a wrapped footer inside the form on desktop and a four-button + full-width actions row on phones; the 390 px capture shows Instant / Spam / Simulate / Execute, estimate and Advanced / Arm & Mint without clipping. The 768 px range keeps the 12-column form grouped instead of one field per row.
- **Light theme contrast** was rebuilt with text-safe status colours; contrast failures dropped from hundreds of nodes to zero in axe. Disabled and muted text were raised as well.
- **Tables on phones**: Wallets keeps name, address, balance and actions visible; Group is hidden on narrow screens. RPC hides the error column and wraps URLs. Chains keeps name, chain ID, explorer and private-RPC action. No page has horizontal body overflow at 390 px.
- **Wallet selection bar** is a compact single-row footer on phones with horizontally scrollable actions instead of a 142 px block covering the table.
- **Projects** rows use a real disclosure button (`aria-expanded`), keep name/stats on the left and its own action group on the right.
- **Wallet group cards** separate the selection button from Rename/Delete buttons, removing nested interactive controls.
- **Modals** have a visible close button, `aria-modal`, labelled headings, background inert, Tab/Shift+Tab trap and focus restore. The destructive confirmations in Disperse and NFT transfer now use an in-modal confirmation layer instead of native `confirm()`, so cancelling preserves the form.
- **Generate wallets** one-time key dialog cannot be dismissed by Escape/backdrop, stops focus escaping, copies through the robust clipboard helper and writes a real CSV (newlines fixed). It refuses to close until the user chooses "I saved it".
- **Labels and headings**: inputs and selects get programmatic labels; each page exposes one H1 and card headings are level 2, with article sections level 3.
- **Palette search** uses word-prefix matching so "ink" finds EVM Mint and Chain Briefs but not Quick Mint via the substring in "link".

### Behaviour, state and reliability

- A new tab no longer inherits a server-wide "unlocked" state. Boot checks the tab's session token with `POST /api/session/check`; a missing or rotated token shows the lock screen with a short explanation. A 401 from any API call tears down timers/SSE, clears in-memory selection and returns to the lock screen.
- **Tasks** (`public/js/tasks.js`) now lists real task types and stops only active runs. Stop All and the header Stop All button share `POST /api/tasks/stop-all`, which calls the new `taskmgr.stopAllTasks()` across mints, snipers and X module runs. The buttons are gated when nothing is active.
- Settings: Cancel-style Lock Now uses the same lock teardown; invalid numeric values (negative tip, fractional idle minutes, non-positive ETH override) are rejected on the client and server; numeric and idle constraints are enforced.
- Lockout feedback now reports attempts remaining or a live countdown, and Unlock stays disabled until the wait ends.
- Theme applies instantly across header, settings segment and lock screen.
- Private RPC URLs are read from the authenticated chain dialog only and saved in the encrypted settings store. Webhook URLs are sealed and never returned in boot state.
- Toast stack caps at 4, deduplicates, has per-kind icons, dismiss buttons, pause on hover and a `role=alert` for failures. Network errors are translated into short actionable messages.
- Wallet tree no longer loses selection when the Funded Only filter is unchecked or rechecked; the first render previously showed a checked tree with one selected wallet.
- Quick/WAR preview and Projects prefill: starting a mint from a saved project applies the stored chain, target, price and wallet selection on first render.
- `copy()` falls back to a hidden textarea when the Clipboard API is missing or rejected; CSV exports use literal newlines.

## 3. Chain, RPC, ABI and FX backend fixes

Implemented in `src/chains.js`, `src/rpc.js`, `src/abi.js`, `src/keys.js`, `src/fxrate.js` and `src/launchpads.js`; details and probe table in [docs/research/backend-fixes.md](research/backend-fixes.md).

- **RPC defaults refreshed.** Ethereum: publicnode, drpc, meowrpc, flashbots (key-gated Ankr removed). Ink: drpc, gel, qnd, ten. Robinhood: drpc, thirdweb, publicnode, pocket, then canonical host last. Arc: public endpoints only; the hardcoded Alchemy key URL is gone from the working tree. Extra URLs can be prepended with `JAIO_RPC_ETHEREUM`, `JAIO_RPC_INK`, `JAIO_RPC_ROBINHOOD`, `JAIO_RPC_ARC`.
- **RPC probing and failover.** Probe is now a single raw `eth_chainId` POST with an 8 s timeout; 429 fails fast instead of hanging inside ethers retries. Reads use ordered failover with per-endpoint timeout and bounded concurrency; race reads reject only when all endpoints fail. Broadcast calls also have a timeout.
- **ABI lookup.** Etherscan V2 is used when a key is configured, then Sourcify v2 with proper metadata handling and proxy resolution. Live ABI checks passed for WETH on all three focus chains, including the Robinhood proxy implementation.
- **Etherscan probe** uses V2 with chain ID 1 and distinguishes invalid keys from rate limits. The success path with a real paid key was not exercised, because no real key is present in this workspace.
- **FX fallback.** ETH/USD and USD/IDR race several public providers with per-endpoint timeouts, validate ranges, keep last-good values on total failure and allow a manual override. Gas estimates now get a USD value even when one or two providers fail.
- **Launchpad chain hints.** OpenSea resolves the collection's chain from its API contracts list; transient/blever/manifold/zora use URL hints; unknown chains fall back to Ethereum with an explicit note instead of assuming silently.
- **Robinhood conduit** is set to `null` so the resolver no longer tries a malformed legacy address.
- **Security and project hygiene.** `src/store.js` now seals `privateRpc` alongside webhook and API keys, migrates plaintext values on unlock, and `redactSettings` returns counts only. SSE `/api/events` requires the session token. `/api/webhook/test` and webhook save accept Discord webhook URLs only. `/api/img` blocks loopback/private/link-local hosts and re-checks every redirect. All non-open API routes require the session token; `/api/session/check` and `/api/chains/private-rpc` were added and `/api/tasks/stop-all` is new.
- **Arc Alchemy key action required.** Removing the string from the current source does not revoke it. Rotate/revoke that key in the Alchemy dashboard. If this repo has ever been shared or pushed, purge the old commit from history as well.

## 4. Verification evidence

QA ran against a local seeded test vault on `http://127.0.0.1:8899`. No real transaction was signed or broadcast.

| Check | Result |
|---|---|
| `node --check` on edited front/back modules | pass (all modules checked) |
| Chain Briefs JSON parse | pass; 120 inline fields simulated through the renderer; ASCII checked |
| Playwright end-to-end flows (`qa-flows.mjs`, 56 assertions) | **56 / 56 pass**, 0 uncaught page errors |
| axe-core, 19 pages x 1440/390 x night/light (76 page states), WCAG 2.2 A/AA + best-practice | **0 violations** in all four mode/theme totals (baseline: 383 / 419 / 179 / 207 nodes) |
| Mobile body overflow, 19 pages | 0 pages wider than viewport; all at 390 px client width |
| Tablet/small desktop overflow at 768, 1024, 1280 (11 key pages each) | 0 overflowing pages |
| Gas API for Ethereum, Ink, Robinhood | 200; live gwei and USD values returned for all three; e.g. ETH 0.11 gwei, Ink 0.002 gwei, Robinhood 0.03 gwei at the final probe |
| `/api/tasks/stop-all` | 200 `{stopped: 0}` on empty task list; unauthenticated call 401 |
| Settings validation | rejects tip multiplier -3 and idle 0.05 with explicit errors; server enforces ranges |
| Session isolation | second tab stays locked; unlocking tab B rotates token and tab A's next call returns to lock; unlock again works |
| Secret checks | `/api/state` contains neither private RPC URLs nor real webhook; private RPC round-trips only through session-guarded chain endpoint; SSE without token 401, with token 200 and header shows "Live event stream connected" |
| SSRF checks | webhook to 127.0.0.1 rejected; image fetch to 127.0.0.1, 169.254.169.254 and file:// rejected with explicit errors |
| Theme persistence, palette search, modal trap, drawer, projects disclosure, group cards, chain briefs tabs and deep link to EVM Mint | pass |
| Live RPC probes | Ethereum 4/4, Ink 4/4, Robinhood 4 working public endpoints plus canonical host failing TLS from this network, Arc 2/2 (backend-fix report) |
| Live WETH ABI | Ethereum, Ink and Robinhood (proxy) resolved through Sourcify; supplies deposit/withdraw/transfer/approve |

Artifacts, scripts and screenshots used by the QA run live outside the repo under `.jaio-qa/` (not shipped in the project tree).

## 5. Known limits and things not verified

- **No real mint, transfer or approve was broadcast.** That needs funded wallets and explicit operator action. The UI was exercised up to confirmation dialogs; write-path bugs can still exist in rarely used launchpads. Use small test transactions first.
- **API key success paths** (Etherscan V2 with a valid key, OpenSea authenticated collection/eligibility calls, private keyed RPCs) were tested at the shape level or with clearly invalid keys, not with live valid credentials.
- **Proxy test URL** is still an operator-supplied outbound URL sent through the chosen proxy. It is session-gated and single-user local by design; private-IP filtering was not added there. Do not expose this app to untrusted users.
- **Press-only and market data** are dated snapshots. Gas, TVL, volume, prices and token FDV move within minutes; verify before acting. Several publisher pages were unreachable from the research host and are cited as headline-only in the article.
- **Glamsterdam timing and gas numbers** remain subject to the fork actually activating on mainnet. J-AIO does not automatically re-estimate gas after a fork; review estimates then.
- **Visual debt not fully eliminated.** Utility pages such as Tasks, Proxies and RPC remain sparse at 1440 px; a right-hand live context rail was not added to every page. The focus was removing blocked workflows, overflow, unreadable contrast and broken state.
- **Legacy modules** (Check Eligible, Inventory/Transfer, PnL page) remain in source but are retired from navigation. The old `gas` page is replaced by the header Gas Calculator modal.
- **Fonts**: Poppins files now live once in `public/fonts`, serving both the UI and the `src/pnl_card.py` renderer; the duplicate `src/fonts` copy was removed. Poppins is SIL Open Font License; keep its licence with redistribution.
- **Backup before upgrades.** The test vault under `data/` is gitignored QA state and must not ship. Starting this working copy on the operator's existing `data/` will migrate sealed settings on first unlock; keep a backup of that directory.
