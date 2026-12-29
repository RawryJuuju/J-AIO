# J-AIO documentation index

Snapshot date for this documentation set: **29 December 2026 (WIB)**. Research and market numbers are dated observations, not a live feed. Audit reports describe a point-in-time tree; file line numbers in baseline reports refer to the pre-fix snapshot.

## Read this first

| Document | Role | Notes |
|---|---|---|
| [CHAIN-BRIEF-2026-12.md](CHAIN-BRIEF-2026-12.md) | **Canonical research article** | Ethereum, Ink and Robinhood Chain: what changed, what it means for a minter, 30 sources. Corrected Robinhood gas unit (0.02 gwei, not 20 gwei). Press-only claims are labelled reported. |
| [RELEASE-NOTES-2026-12-29.md](RELEASE-NOTES-2026-12-29.md) | Dated change + QA evidence | UI/UX rebuild, Chain Briefs, backend/security fixes, verification totals, limits. The code change described was committed as `40fab4f`; the repository cleanup/audit pass is in the audit folder. |
| [audit/2026-12-29-full-audit.md](audit/2026-12-29-full-audit.md) | Current total audit | Post-fix repository, security, dependency, documentation and QA review. Start here for current status and remaining risks. |

## Audits

| Document | Role | Notes |
|---|---|---|
| [audit/2026-12-29-full-audit.md](audit/2026-12-29-full-audit.md) | Final total audit | Current tree at and after `40fab4f` plus cleanup; residual risks and operator actions. |
| [audit/baseline/a11y.md](audit/baseline/a11y.md) | Baseline accessibility audit | Pre-fix snapshot; large violation counts are historical. Post-fix axe result is in the final audit. |
| [audit/baseline/ui-visual.md](audit/baseline/ui-visual.md) | Baseline visual/responsive audit | Pre-fix snapshot; 120 live captures + 65 baseline replicas were stored outside the repo. |
| [audit/baseline/ux-flows.md](audit/baseline/ux-flows.md) | Baseline interaction/flow audit | P0/P1/P2 defect inventory used for the fix pass. |
| [audit/baseline/backend-chains.md](audit/baseline/backend-chains.md) | Baseline backend/chain audit | Chain probes and findings; line numbers refer to the earlier tree. |

## Research working papers

Raw working notes are kept as an audit trail. They are not canonical wherever they conflict with the article or final audit.

| Document | Scope | Caveat |
|---|---|---|
| [research/eth.md](research/eth.md) | Ethereum mainnet: Fusaka, Glamsterdam, gas repricing, 7702, OpenSea Drops, RPC/explorer. | Raw note, 29 Dec 2026 probe window. |
| [research/ink.md](research/ink.md) | Ink: OP Stack fees, 404 launchpads, paymaster, builder programmes, INK token claims. | Raw note; press items marked as such. |
| [research/robinhood-fast.md](research/robinhood-fast.md) | Robinhood Chain corrected rapid fact-check. | Use this for the gas unit and conduit status. |
| [research/robinhood.md](research/robinhood.md) | First Robinhood Chain research pass. | **Superseded** for gas units (~20 gwei is wrong; it is ~0.02 gwei) and for the conduit-address discussion. Kept as evidence only. |
| [research/backend-fixes.md](research/backend-fixes.md) | RPC/ABI/FX/launchpad implementation work note. | Dated backend evidence and live probe table, not a security policy. |

## Data and generated assets

- `public/data/chain-briefs.json` is a **tracked** asset consumed by the Chain Briefs page; it mirrors the article's structured facts.
- `src/batchSender.artifact.json` is a **deliberately committed** build artifact (ABI + bytecode) consumed by `src/nftops.js`. Regenerate only intentionally from `contracts/BatchNftSender.sol` using `scripts/build-batch-sender.js`.
- `public/fonts/*.ttf` are the single Poppins source for the UI and the optional `src/pnl_card.py` renderer; see [public/fonts/OFL.txt](../public/fonts/OFL.txt).
- Runtime vaults, logs, caches and local QA screenshots are never part of the repository or documentation package.

## Operator action still required

The old Arc Alchemy provider key remains reachable in **Git history** even though it is no longer in the current source. Rotate/revoke it in the provider dashboard. Purging old commits from history is a separate, coordinated, force-push operation; ordinary commits or `git gc` do not retract it. Do not paste the old key into issues, docs or audit files.
