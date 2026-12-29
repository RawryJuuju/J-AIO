# J-AIO visual and responsive UI/UX audit (baseline)
Date: 2026-12-29. Auditor: audit-visual (task-4). Scope: baseline snapshot, all nav/page keys
except dead `gas` (18 renderable pages + lock screen + modals). Method: seeded sandbox, Playwright
at 1440x900, 1024, 820, 768, 390, both themes, DOM rect/computed style probes. No app source
edited. Behaviour findings: `docs/audit/baseline/ux-flows.md`; accessibility: `docs/audit/baseline/a11y.md`.

## (a) Executive verdict
"Obsidian" is a competent, calm dark skin with good nav grouping and consistent radius. It is
not yet an execution terminal. Core jobs (Quick/WAR detect, Mint, NFT, WL, Wallets) shrink to
one empty card in a large 1440px canvas and look alike. EVM Mint, the one ambitious screen, is
ungrouped inputs that overflow its own footer at 1440x900 and lose primary controls at 390px.
Light theme is present but fails text contrast nearly everywhere. Mobile is the weakest surface:
three horizontal scroll traps, a settings row spilling 204px past its card, a selection bar
taking 142px of an 844px screen, a cut-off 5-item drawer. Good: empty states exist, focus rings
and reduced-motion are handled. Fix P0 layout/contrast before any restyle, then apply the
"Living Execution Desk" direction (e) without a framework.
Evidence note: `public/style.css` baseline equals master at write time; JS refs are baseline
snapshot. `baseline/` screenshots are the deterministic baseline replica (delay-patched API
mocks); root screenshots are live captures, later ones possibly touched by in-flight fixes.

## (b) Issue register (ranked P0 -> P1 -> P2)

### P0
**VIS-01 Mint fire bar unreadable at 390 and covers inputs at 1440.** `capture/mint-390-form-bottom-night.png`:
mode buttons boxed with cost text hidden. Probe 390: `.firebar` `BUTTON.btn` 364..462, `BUTTON.btn.pri`
474..577 (viewport 390), `.est` no room. At 1440x900 first paint `.firebar` (`.page.fit`,
`mint.js:164-177`) overlaps last row labels (Nonce/Timestamp/Delay/Spam Count) behind
Instant/Spam/Execute/Advanced/Arm&Mint. `.firebar{flex-wrap:nowrap}` + `.seg-row.modes`.
Fix: at <=520px two-row footer: `.seg` 4-col modes (min-height 44px) then `#mEst` + full-width
`#mFire`; `#mWarn` own full-width line. Desktop: `.page.fit > .mint-form{display:grid;
grid-template-rows:1fr auto}` so bar cannot cover inputs; shrink params textarea to 2 rows when
empty. Allow scroll at 1280x720.
**VIS-02 Light theme tokens fail WCAG AA; active pills lose meaning.** `style.css:60-86`
(`--ok:#10b981 --warn:#f59e0b --fail:#ef4444 --txt3:#94a3b8 --accent:#3b82f6`). Computed counts
(`cc.cjs`): night `--txt3` on bg 4.04:1; light `--txt3` 2.45:1 bg / 2.34:1 bg2. Primary blue white
text 3.68:1 both themes; night hover white/`#60a5fa` 2.54:1. Light `.tag.ok` 2.20:1 (also
`.wtick.yes` eligible), `.tag.warn` 1.92:1, `.tag.fail` 3.10:1. Disabled 2.27:1 night / 2.08 light.
See `light-390-settings.png`, `baseline/base-light-390-settings.png`.
Fix: light text-safe scale `--ok:#047857 --warn:#92400e --fail:#b91c1c --txt3:#64748b` (4.76 on
white); `.btn.pri` bg `#2563eb` hover `#1d4ed8` (5.17/6.47), adjust `.nav button.on`; update
`.tag.*`, `.wtick.*`, `.cred.*`, `.rar.*` to use text-safe vars; solid chips get dark ink.
**VIS-03 Mobile drawer: no visible close, bottom items below fold, focus falls to body.**
`night-390-nav-drawer.png`, `night-390-nav-drawer-bottom.png`: `nav.clientHeight 792,
scrollHeight 869`; no close `x`, header still shows Gas Calc/Lock. After scrim click focus=`BODY`
(`deep.json afterScrim`). `#navToggle`, `nav.open`, `#navScrim`, `style.css:883-892`.
Fix: `#navClose` in nav (44x44, aria-label), Esc closes, close on nav pick; compact group padding
(8px) + min-height 40px rows so 19 items fit 792; focus first item on open, focus trap, restore
to `#navToggle`; `aria-current="page"` on active; mobile drawer `role=dialog aria-modal=true`.
**VIS-04 Settings theme control overflows 390 and Light is unreachable.** `light-390-settings.png`,
`baseline/base-light-390-settings.png`: `main.scrollWidth 594 vs 380`; `#thSeg` 271..355 but its
buttons span 271..426 and 430..594 ("Night / dark low glare", "Light / bright workspace"); clipped
by `main{overflow-x:hidden}`. Fix: put copy above control (`flex-direction:column;align-items:
flex-start`), `#thSeg{display:grid;grid-template-columns:1fr 1fr;width:100%}` with short labels
Night/Light + description below; check <=520 `.seg{grid-template-columns:1fr}` does not win.

### P1
**VIS-05 Mobile tables are horizontal scroll traps; identity columns offscreen.**
`night-390-wallets.png`, `baseline/base-night-390-wallets-rows-scrolled-right.png`: wallet table
504 wide in 328 port (only Balance/Group/actions visible; Names left). RPC: `night-390-rpc.png`,
`baseline/base-night-390-rpc-rows.png` 433 in 328, Error/delete clipped. Chains `night-390-chains.png`:
table 685 wide, spans 26..711 in 380 viewport. `.tw`, `.wtable-wrap{overflow:auto}` no hint/sticky.
Fix: <=700 render rows as key/value cards (or sticky first col + fade hint); RPC/Chains hide
low-value cols (Key, chain id, RPC count), URL `overflow-wrap:anywhere`; `td{min-width:0}`.
**VIS-06 Wallet selection bar covers rows and clusters destructive actions.**
`baseline/base-night-390-wallets-selected.png`: bar top 702 to 844 = 142 of 844 (17%), 5 buttons
in 3 rows + lone x 6th row; desktop bar 45px `baseline/base-night-1440-wallets-selected.png`.
Buttons 28px high (`Bulk Rename`, `Copy Addresses`, `Copy Private Keys`, `Export CSV`, `Delete`).
`style.css:553-570,1032-1034` `max-height:45vh;overflow:auto`. Fix: <=700 compact "N selected"
footer opening a bottom sheet with actions (Delete in red separated group); or icons with
aria-labels + overflow menu; `main.has-selbar` padding equal to actual bar height.
**VIS-07 Projects row actions clipped off 390; stats hidden.** `projects-mobile.png`,
`baseline/base-night-390-wallets-rows.png` group: probe `night-390-projects`: `.pr-a` 371..474,
`.btn.xs` at 371,408,445; viewport 390. `.pr-s{display:none}` (`style.css:897`) drops phases/
wallets/mints counts. Test project name wraps. Fix: `.pr-h{flex-wrap:wrap}`, `.pr-a{flex:1 0 100%;
justify-content:flex-end}` 40px icon buttons; keep `.pr-s` as compact counts row.
**VIS-08 Quick/WAR are dead ends on desktop.** `baseline/base-night-1440-quick.png`,
`base-night-1440-war.png`, `quick-desktop.png`: single 106px card at top of 846px pane, one grey
hint line. No platform examples or next-step guidance in baseline. "WAR"/"FCFS" unexplained.
Fix: pre-detect compact 3-step rail + platform chips (SeaDrop, Manifold, Scatter, Transient,
Custom ABI) + recent-resolve right rail; WAR copy one-line difference. (In-flight master added
Quick onboarding; verify parity on WAR and post-detect state.)
**VIS-09 Mint dense 12-col grid: duplicated "Method" label, flat hierarchy.** `night-1440-mint.png`,
`baseline/base-light-1440-mint.png`: label "Method" + ghost "Method detected" second label
(`mint.js:63-75` baseline); Resolve/Probe sit on the label line; Price/NFT and NFT Amount have
same weight as Nonce/Spam Count; every input same 34px box. Fix: three zones (Target / Value /
Wallets+RPC) + collapsible Advanced (gas, timing, calldata); Price/Qty 16-18px mono lead; remove
ghost label or render "Detected: mint(uint256)" status; Chain as compact top chip; replace 5px
ad-hoc gaps with 8/12px group rhythm.
**VIS-10 Generic glass dashboard: identical rounded cards, frozen `#3b82f6`, no product signal.**
All `baseline/base-night-1440-*.png`; `style.css` only `sl`/`sp` keyframes; Google-hosted Poppins
(`index.html:16-18`) while `src/fonts` has 4 weights unused; no chain strip, no per-chain pulse,
no hero numbers outside wallets. Fix: direction (e). Generic feel is the cause; P0 first.
**VIS-11 Settings Vault warning text has huge word gaps.** `baseline/base-night-1440-settings-bottom.png`,
`night-1440-settings-bottom.png`, `light-1440-settings-bottom.png`: amber `.warnbox` text splits
into ragged columns ("127.0.0.1", "Host header is", "Origin is this app" isolated) because
`.warnbox{display:flex}` makes inline `span.mono` flex items. Fix: `.warnbox,.infobox,.failbox{
display:block}` or wrap content in one `<div>`; add `overflow-wrap:anywhere` on `.mono`.
**VIS-12 Tiny type monotony and low-contrast labels.** `style.css`: 36 rules <=11px in first 700
lines (`.mint-form label.f` 10px, `.mfh` 9.5px, `.pr-num .k`/.pc-cell .k 9px, `th` 10px, `.stag`
9.5px). Key labels look quieter than chrome. Fix: labels >=12px, metadata >=11px, values 16-22px
tabular mono, `--txt3` decorative only; use `--txt2` for labels.
**VIS-13 768 is a content cliff: form stacks one field per row.** `night-768-mint.png`,
`night-820-mint.png`: `.mfc*{grid-column:span 12}` at <=900 (`style.css:870-872`) turns 6-across
gas row into 6 full-width rows; header still 6 items (`navToggle..lockBtn` 16..804). Fix: move
collapse to <=560; keep 4/6-col pairs at 768-900 (only `.mfc12` full); compress header at <=900.
**VIS-14 Status colour overloaded and wrong for untested.** `night-390-proxies.png`, `rpc` tiles:
`Healthy 0/0` red on fresh state; blue = primary CTA + selected nav + active tab + focus.
Fix: neutral untested, warn when 0 with untested, fail only all dead; accent for actions/selection
only; `--ok` only verified live/eligible.
**VIS-15 Casing/terminology drift.** "Tasks Dashboard" (`tasks.js:7`) with nav "Tasks"; sidebar
"WL Checker" vs H2 "Whitelist checker"; "RPC endpoints" lowercase e vs nav "RPC Endpoints";
"X Engagement" vs site convention; Tasks copy lists "EVM Mint, Sol Mint, or Sniper" but not
Quick/WAR. Dead `gas` key in `PAGE_ORDER` (`boot.js:11`). Fix: sentence case + canonical names
table + accurate source list.
**VIS-16 Mobile header hides gas/ETH/clock; stream dot is SSE only.** `style.css:898` hides
`.hstat.opt` <=900. `night-390-*`: header shows hamburger, logo, stream, Gas Calc, Lock only;
values often `--` while stream dot green. Fix: compact `ETH <gwei>` chip <=900, label stream
"Live" with tooltip, add chain status strip (e).
**VIS-17 Touch targets under minimum.** Probe `d390-*`: Collection Manager 7 toolbar buttons
24px high (`cvMarket 74x24 ... cvRefresh 77x24`), WL `wcSave/wcCsv/wcOnly` 24px, accounts
`aTools 28x28`, sniper checkboxes 15x15, wallet row icons 26px. `--ctl-sm 28px`, `.btn.xs 24px`.
Fix: `@media(pointer:coarse)` raise icon buttons and chips to >=40px, primary to 44px on mint.
**VIS-18 Huge empty canvas on utility pages.** tasks/deleg/proxies/rpc/sniper/wlcheck/logs use
150-550px of 846 at 1440. Fix: >=1280 two-zone (job left, live context right: last run, log tail,
network state) using existing data, no fake panels.
**VIS-19 Plain loading/empty console states.** `logs-mobile.png`: black console "Empty" only;
mint `Live` card shows heading only with no body copy in baseline. Fix: one-line hint + action
("No runs yet. Start a mint or Refresh."), `aria-live` on output; skeleton/spinner on async lists.
**VIS-20 Inline style volume and hard-coded rarity colours.** ~274 `style="..."` in baseline
public/js (counts: quick 23, mint 13, nft 30, nftview 40, wallets 33, war 11, wl 16, accounts 14,
infra 20, social 19, sniper 7, deleg 3, tasks 1, core 18). `nftview.js:88-93` TIERS #F6A219,

#A461E4, #2081E2, #8A8F98; `.nbd.rar.*` `style.css:937-940`; light legendary `#fbbf24` on washed
amber unreadable. `style.css` duplicate 520 blocks (901, 1022). Fix: tokens `--rar-*` per theme,
utility classes for top 20 repeated inline patterns (flex:1/min-width/margin), merge media blocks.
**VIS-21 Stale session looks like balance failure over live mint.** In sandbox `mint-1440-night-
fresh.png`: toast "Balance check failed / missing or invalid session capability" over fully
enabled Mint form. Flow defect (ux-flows P0-1); visual fix: blocking "session expired, unlock"
banner and disabled Arm&Mint while unauthenticated.
**VIS-22 Theme meta/font robustness.** `index.html:6` `<meta color-scheme dark>` with light
theme; Google Fonts runtime link `index.html:16-18` for self-hosted tool, fallback Segoe UI on
failure; `src/fonts` bundled unused. Fix: `@font-face` Poppins 400/500/600/700 local + preload;
meta `light dark`; `<html data-theme="night">` default.

### Page-by-page snapshot (desktop 1440 / mobile 390, night baseline)
| Page | Desktop | Mobile | Risk |
|---|---|---|---|
| Lock | Centered 392px card, icon, eye toggle; light `lock-1440-light.png` ok | Fits, `lock-390-night.png` | VIS-22; fine otherwise |
| Quick Mint | Single 106px card, 500px void | Fits; empty below | VIS-08 |
| EVM Mint | Dense grid; firebar overlaps last row; Live heading only | Firebar 364..577 clipped; form 1348 tall in 679 region | P0 VIS-01, VIS-09 |
| WAR Mint | Same as Quick; jargon | Single card | VIS-08 |
| Tasks | Empty card 0 tasks; red Stop All always shown | Heading wraps "Task/Overview", actions right | Flow P0-2; VIS-15 |
| Collection Manager | Empty state + toolbar ok | 9 buttons 24px wrap 2 rows; good empty copy | VIS-17 |
| NFT Sniper | Two cards clean; small checkboxes | 1-col form fits 803 in 844 | VIS-17 |
| WL Checker | Result + Live log; mainSH 902/846 slight scroll | Toolbar chips wrap; console below fold | VIS-17/19 |
| Projects | One row, large void, stats visible | Actions clipped 371..474, stats hidden | VIS-07 |
| Auto Accept Offer | 3 cards: detect, empty, watchers config (danger button) | `Armed watchers` label stacks left of price inputs; usable, dense | Alignment; no skeleton |
| Wallets | Best page: group cards, toolbar, table, selection bar | Table 504 in 328 clip; selbar 142px | VIS-05/06 |
| Delegation Scan | Chain/group + Scan; centered empty | Fits; narrow select 290 | Fine |
| Accounts | Group chips, disabled search, good "New group" CTA | 24-28px toolbar buttons | VIS-17 |
| X Engagement | Form + Account group + Live console okay-ish | 3-col squeeze: Account group select ~56px, Live console ~56px, form ~270px | P1: stack <=900 |
| Proxies | Group, tiles, empty table | Tiles 2x2, toolbar 2 rows; good | VIS-14 red zero |
| RPC endpoints | Group + 6 buttons, 4 tiles, table | Table 433 in 328; buttons 24px | VIS-05/17 |
| Chains | One table card "Networks 21" | Table 685 wide inside 380; right cols hidden | VIS-05 |
| Settings | 5 cards, mainSH 1834/846; warnbox word gaps | `#thSeg` 594 overflow; textareas fine | P0 VIS-04, VIS-11 |
| Logs | File/Lines/Load/Download; dark output 0 lines | Fits; lone "Empty" | VIS-19 |
| Modal | Gas calc 560px clean 2x2 + slider + 2 result cards; wallet generate 2 choices clean | 92vh max, 16px padding; fine | Terms "OTC Price", "Gas Aggressivity" unclear |
X Engagement selector: the page uses its own grid not covered by `.g2/.g5` collapse; probe
elements `Account group` x315..371, `Live` x311..371, form x12..288 at 390 (`night-390-xmod.png`);
`night-768-xmod.png` still squeezed.

## (c) Fix-first plan for a coding agent
Do P0 before restyling; one small commit each; verify 1440x900 + 390x844 both themes + 768.
1. **Tokens/contrast** (VIS-02/14/22): add text-safe status vars per theme; darken `.btn.pri`
   (`#2563eb`/`#1d4ed8`), `.nav button.on`; raise `--txt3` light to `#64748b` and night to
   `#7c8aa0`; point `.tag/.wtick/.cred/.rar` at text-safe vars; self-host Poppins via `@font-face`
   from bundled ttfs; meta `light dark`; default `data-theme` on html.
2. **Mint footer + hierarchy** (VIS-01/09/13): mobile two-row wrapping firebar (44px modes,
   full-width Mint); desktop grid rows so bar never overlaps inputs; drop ghost "Method detected";
   Target/Value/Wallets grouping; `.mfc*` collapse only <=560; 8-12px group gaps. Assert via
   Playwright: no `.firebar` child outside viewport, last input intersection with bar = 0.
3. **Drawer + touch targets** (VIS-03/17): visible close, Esc, focus trap/restore, `aria-current`,
   compact nav to fit 792; coarse-pointer min 40px buttons/icons, larger checkboxes.
4. **Settings** (VIS-04/11): stacked/grid `#thSeg`, short labels <=520; `.warnbox` block layout;
   assert `main.scrollWidth === clientWidth`.
5. **Responsive tables** (VIS-05): <=700 key/value cards or sticky first column + hint; RPC/Chains
   hide low-value cols, `overflow-wrap:anywhere` on URLs; delete reachable in cards.
6. **Selection bar** (VIS-06): compact footer + bottom sheet or overflow menu, Delete separated,
   reserved padding equal to bar height.
7. **Projects rows** (VIS-07): wrap actions own row 40px, restore stats chips.
8. **Copy/empty states** (VIS-08/15/16/19): Quick onboarding parity for WAR, canonical names,
   compact header chain/gas chip, console hint; gate red Stop when no tasks (flow P0-2).
9. **X Engagement** (page table): single column <=900; Live panel below form full width; Account
   group full-width select; check 768/1024.
10. **Direction layer** (e) after 1-9, timeboxed; no rewrite.
11. **Regression**: compare fixed vs `baseline/` at 1440/1024/820/768/390 both themes; automated
    checks: `.page.on scrollWidth <= clientWidth+1`; no clipped firebar child; text contrast >=4.5
    (>=3 large); >=40px coarse targets; `#thSeg` within card; Logs visible in 390 drawer.

## (d) Screenshot index (under `.jaio-qa/audit-artifacts/ui-visual/`)
- `baseline/`: 65 deterministic replica PNGs. `base-{night,light}-1440-<page>.png` x36 for all 18 pages; extras `base-night-1440-wallets-selected.png`, `-rpc-rows.png`, `-settings-bottom.png`; `base-{night,light}-390-{quick,mint,war,settings}.png`, `base-night-390-mint-scrolled.png`, `base-night-390-wallets-rows[-scrolled-right].png`, `base-night-390-wallets-selected.png`, `base-{night,light}-390-rpc-rows.png`, `base-night-390-settings-bottom.png`; lock `base-{night,light}-{1440,390}-lock.png`. Log: `baseline/replica-log.json`.
- Live root, night (120 PNGs total): `night-1440-<page>.png` and `night-390-<page>.png` x18 each, `night-1440-settings-bottom.png`, `night-390-nav-drawer[-bottom].png`, `night-390-after-scrim-click.png`, `modal-gas-calc-1440.png`, `modal-wallet-generate-1440.png`, `mint-390-form-bottom-night.png`, `mint-1440-night-fresh.png`, `mint-1280x720-night.png`, `mint-1024x768-night.png`, `night-{820,768,1024}-{mint,war,wallets,nftview,xmod,chains,settings,tasks,rpc}.png`.
- Live root, light: `light-1440-<page>.png`, `light-390-<page>.png` x18 each, `light-390-settings.png`; lock `lock-{1440,390}-{night,light}.png`, `lock-forced-*`.
- Data/scripts: `metrics.json` (sizes/overflow per page, both themes, 390/768/820/1024/1440), `deep.json`, `contrast.json` (in-page helper unparsed color(srgb); use `cc.cjs`), `probe-out.txt`, `deep-out.txt`, `contrast-out.txt`; `probe.mjs`, `deep.mjs`, `contrast.mjs`, `cc.cjs`, `baseline-replica.mjs`, `baseline-capture.mjs`.
## (e) Design direction: "LIVING EXECUTION DESK" (keep OBSIDIAN shell, make it alive)
A calm trading desk with one living signal: the network. No new framework, no component library.
UI stays Poppins (self-hosted) / system; all numeric data mono tabular.
- **Surfaces**: night base `#080a14`..`#0f1223`; cards solid `--panel:#111528`, 1px `rgba(255,255,
  255,.07)`, drop 24px backdrop blur; light cool paper `#f5f7fb` with same semantic tokens.
- **Living accent**: one authored gradient `#5b8cff -> #39d5c8` (periwinkle -> mint) drifting
  12-16s alternate (background-position/transform only) on brand mark edge, primary CTA, active
  nav rail, thin underline beneath hero numbers. Motion stays 2-4% of pixels, never behind dense
  form text; existing `prefers-reduced-motion` rule keeps static fallback. Accent = life/action
  only, never status.
- **Status**: `--ok` verified, `--warn` degraded/untested, `--fail` dead; chain identity via 6px
  dot + name, not per-chain palette. One job per colour.
- **Type**: `h2.pt` 30-32px desktop / 22px mobile; body copy `--txt2`, max 64ch; values mono
  16-26px tabular; labels 12px; uppercase micro-labels only for column headers.
- **Layout**: 12-col at >=1280 with 320px right context rail (runs, chain pulse, next step) on
  Quick/WAR/Mint/Tasks; utility pages two-zone (list + live context) to remove void; keep 216px
  sidebar. No more top-left single card with 500px empty.
High-value additions (small): (1) **Chain status strip** under header: enabled chains dot + gas
`ETH 0.3 gwei - Base 0.01 - Ink 0.04 gwei` from existing `/gas` per chain, amber stale, red RPC
down; <=700 collapse to compact `ETH 0.3 gwei` header chip. (2) **Header theme toggle** icon
(moon/sun, 36px, aria-label) synced with `#thSeg` via `applyTheme` + `jaio_theme`; same on lock
corner. (3) **Learn/Research**: "Chain briefs" for ETH, Ink, Robinhood, Base (what it is good
for minting, gas token, block time, explorer, RPC notes, safety callout "never enter a seed
phrase or signature"), static dated content reviewed 2026-12, entry from Quick and nav Research;
this adds depth in ~120 lines, no external API. (4) **Mint execution ticket** right rail before
Arm & Mint: collection art/name, price x qty, gas estimate, wallets, total max cost, RPC warning
(reuse #mEst/#mInfo data); collapses below form <=1180. (5) Empty states: icon, title, 1-line
why, one primary action, quiet tip (e.g. Logs "No runs yet. Start a mint; output appears here.").
(6) Toasts: stack cap 2-3, close + 6s auto dismiss, top-right below header desktop, above
selection bar mobile.
Avoid: heavier glass/blur, neon glow everywhere, animated backgrounds behind forms, stacked
sidebars on mobile, icon-only nav, marketing hero. Acceptance: 1440/390 both themes reviewed;
only transform/opacity/background-position animated; static fallback legible; no layout shift;
no new external dependency.

## Notes
- Flow/data bugs (401 session mismatch, Tasks stop-all, modal focus, settings persistence) live
  in `baseline/ux-flows.md`; only visual consequence covered here (VIS-21).
- Contrast numbers are token math in `cc.cjs` for translucent surfaces; recompute after token
  edits. In-page probe returned `color(srgb ...)` strings unparsed by the helper.
- Master advanced during audit (Quick/WAR onboarding, header theme button, modal close, chain
  strip, `learn.js` appeared in-flight). Verify each item against master before re-fixing.
