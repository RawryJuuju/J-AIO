# J-AIO interaction and flow UX audit (baseline)

Date: 2026-12-29. Scope: vanilla-JS SPA (`public/`) and backend (`src/`) in the J-AIO repo as audited. Method: live Playwright (Chromium) against a seeded sandbox copy served on a local test port (10 EVM wallets Main/Farm, 21 RPC groups, 1 empty-phase WL project, 0 accounts, 0 proxies). Screenshots are in `.jaio-qa/audit-artifacts/flows/` (workspace-relative). External network was unavailable in the sandbox (OpenSea, public RPC, Google Fonts unreachable), so error paths were also exercised with request interception; those are marked "stubbed". No app source was edited.

Severity: P0 = blocks/corrupts a primary flow or misleads about a completed action; P1 = breaks a feature or causes data/work loss in common use; P2 = friction, misleading affordance, a11y-adjacent bug.

---

## P0-1. Vault unlocked on the server but tab has no session token: app opens half-broken, mutating calls fail with 401
**Repro**
1. Unlock the vault in tab A. Open tab B on the same origin (new tab has empty `sessionStorage`) while the server vault is still unlocked, so `GET /api/state` returns `locked:false`.
2. Tab B hides the lock screen and renders the full app. About 1s after mount the toast `Balance check failed / missing or invalid session capability` appears; the header `GWEI` stays `-`.
3. Any mutating control (e.g. `Test all` in Settings, a Mint/Quick detect POST, Settings Save) returns `401 {"error":"missing or invalid session capability"}`; Settings shows toast `Probe failed | missing or invalid session capability`; the lock screen is never shown (`#lock` stays `display:none`) and the app keeps looking unlocked and usable.
4. Click `Lock` in the header: `POST /api/lock` returns 200 (allow-listed), the app hides and the lock screen appears, yet the 30s `tickGas` interval keeps posting `POST /api/gas` -> 401 on the lock screen; reloading tab B lands on the lock screen as expected.

**Expected**: if the tab has no `jaio-session` capability, stay on the lock screen with a hint ("Vault is unlocked - enter password to start this tab's session") or obtain a fresh token through an explicit refresh action. Never render `#app` without a capability; any 401 should switch to the lock screen.

**Actual (measured)**: tab B network log: `200 GET /api/state`, `200 GET /api/wallets?...`, `200 GET /api/events`, then `401 POST /api/gas {"error":"missing or invalid session capability"}` and repeated `401 POST /api/wallets/balances` / `401 POST /api/gas` from the 30s `tickGas` timer. No lock screen is shown, `lockDisplay:"none"`, `appOn:true`, `token:null`. Clicking `Lock` in tab B: that endpoint is allow-listed without a session (`src/server.js:521`), so it returns 200 and the boot handler runs `showLock()` - the app hides, but the 30s `tickGas` interval keeps firing 401 POSTs on the lock screen (seen in `flows-01`/`flows-03` logs). Every other mutating control (Settings `Test all`, Mint/Quick POSTs, settings Save) fails with 401 while the app stays visible. Hard reload of tab B then goes to the lock screen (no token in sessionStorage).

**Root cause**: `public/js/boot.js:116-124` `boot()` enters the app on `if (!st.locked) { await afterUnlock(); }` without checking `sessionStorage.getItem('jaio-session')`; `afterUnlock()` (:126-139) then runs `loadAll()`, `renderNav()`, `startSSE()`, `go(...)`. `src/server.js:85-90` exposes only a global `locked` flag; `src/server.js:521-522` requires the per-session capability on all non-GET calls except unlock/lock/capture. `public/js/core.js:119-121` handles 423 (show lock) but on 401 only removes the token and throws, leaving the app on screen. `boot.js:133` starts `setInterval(tickGas, 30000)` on every `afterUnlock` with no handle and no stop on lock, so 401 POSTs continue behind the lock screen.

**Concrete fix**: in `boot()` enter only when `!st.locked && sessionStorage.getItem('jaio-session')`; otherwise show lock with hint "Server vault is unlocked. Enter your master password to start a session here." (or add `POST /api/session/renew`). In `api()` on 401 dispatch `window.dispatchEvent(new CustomEvent('jaio-401'))`; a single listener calls `showLock('Session expired. Enter your password.')`, clears `S.page`/modals, removes token. Keep one timer registry so `startSSE`/`tickGas` intervals are never duplicated and stop on lock. Evidence: `A1-tab2-boot-no-token.png`, `A2-tab2-lock-fails.png`; network: `401 POST /api/gas {"error":"missing or invalid session capability"}`.

---

## P0-2. Tasks "Stop All Tasks" reports success but stops nothing; header "Stop All" can never be enabled
**Repro**
1. `NFT Sniper`: keep `Dry Run` checked, slug `audit-dry-1`, max `0.01`, interval `120`, `Start Sniper`, type `SNIPE`, `Start`.
2. Open `Tasks`: one row `sniper | audit-dry-1 | running`. Click `Stop All Tasks`: toast `Stopped all tasks`.
3. Row still shows `running`; `GET /api/tasks` still returns `[{kind:"sniper",running:true}]`; `NFT Sniper` still shows `1 running`. Only the per-row `Stop` button works.
4. Header `Stop All` stays `data-gated="1" title="No active runs"` even while the sniper is running: no code ever calls `gate('panicBtn', ...)`.

**Expected**: Stop All stops every task shown on the Tasks page; the header emergency stop reflects running tasks.

**Root cause**: `public/js/tasks.js:50-55` posts `/mint/stop-all`; `src/server.js:284` routes it to `mint.stopAll()` which only loops `mint` runs (`src/mint.js:1079-1083`) and never touches `sniper`. `src/taskmgr.js:12-16` has `stopTask` for `evm-mint` and `sniper` but no stop-all. `public/index.html:55` hard-codes `data-gated="1"`; the gate is only released by `gate(el, ok, reason)` (`public/js/core.js:76-88`) and nothing calls it for `#panicBtn`. `public/js/boot.js:180-185` wires the confirm to `/mint/stop-all` (the same mint-only endpoint).

**Concrete fix**: add `stopAllTasks()` to `src/taskmgr.js` (`mint.stopAll()` + `sniper.listSnipers().forEach(s => sniper.stopSniper(s.id))`), expose `POST /api/tasks/stop-all` returning the real count, call it from `tasks.js` and from the header confirm; toast `${r.stopped} task(s) stopped`. After each `tasks` poll or SSE task event call `gate('panicBtn', list.some(active), 'No active runs')` (and remove the hard-coded attribute or keep as initial state). Evidence: `T1-sniper-confirm-typed.png`, `T3-tasks-with-sniper.png`, `T4-sniper-after-stopall.png`, `T5-tasks-after-stopall.png`; log: `after tasks page Stop All -> both snipers running:true`.

---

## P1-1. "Create mint tasks" silently fails to prefill Mint when Mint was opened earlier in the tab
**Repro**
1. Visit `EVM Mint` once (mounted and cached in `PAGE_ELS`). Open `Projects`, expand a project with a phase, `Create mint tasks` -> `Open mint page`.
2. Nothing changes: Mint keeps the old URL (e.g. `https://opensea.io/collection/should-be-replaced-or-not`), price `0`, amount `1`, `0 selected`, no `Prefilled` toast.
3. Fresh tab where Mint was never rendered: same steps do prefill URL/price/amount and show `2 selected` - but the wallet tree checkboxes are still unchecked (`checked:0`) because only `syncMintBtns()` ran.

**Expected**: the dialog promises "The mint page opens pre-filled with this contract, chain, and wallet set." It should apply whether or not Mint was already mounted, with boxes matching the count.

**Root cause**: `public/js/wl.js:345-354` sets `S.prefillMint` then `go('mint')`. `public/js/boot.js:51-76` `go()` only calls `PAGES[key].render(el)` on first mount (`if (!el) ... else showPage(el)`); `afterUnlock` line 138 calls `go('quick')` first, so by the time a project action fires, `quick` is the mounted page and the target may be cached. `public/js/mint.js:381-394` only consumes `S.prefillMint` inside `render()`, and sets it to `null` at :383 before evaluating anything. `mint.js:390-392` adds ids to `MSEL` and calls `syncMintBtns()` without re-rendering `walletTree`.

**Concrete fix**: extract `applyPrefill()` in mint.js; call it from `render()` and from a new `el._show` hook (boot.js already supports `_show` at :47-49/:72). In it: reset `S.prefillMint`, set chain + `syncChain()`, rebuild `#mWGroup` via `walletTree(MSEL,...)` after filling `MSEL`, then `syncMintBtns()`. Do not null the object until applied. Evidence: `PR3-create-mint-tasks-modal.png`, `PR4-mint-after-task-prefill-stale.png`.

---

## P1-2. Wallet-picker tree counter and checkboxes disagree after group/ALL clicks (single click)
**Repro** (EVM Mint, Wallets tree, fresh unlock then first open of Mint)
1. Click the `Main` group checkbox once: six wallet checkboxes are ticked, `ALL` shows indeterminate, header says **`1 selected`** (EVM Mint counter `#mWCount`; `#mEst` also uses the same Set).
2. Click `ALL`: ten boxes ticked, header says **`2 selected`**. Single wallet click: header says **`2 selected`**.

**Expected**: counter = number of ticked boxes, and submitted `walletIds` equals the ticked set. Here a single click changes the counter by +1 while six/ten checkboxes turn on, so the wired config (`buildCfg` -> `walletIds: [...MSEL]`, `mint.js:580`) can diverge from the visible tick marks.

**Root cause**: `public/js/core.js:265-367` `walletTree(sel, opts)` is the only picker widget (Mint `mint.js:361`, Quick `quick.js:218`, accounts, wallets disperse, WL). Each input `onchange` adds to `sel` (`wC.onchange` :343, `gC.onchange` :317, `allC.onchange` :297) and then calls `rerender()` (:356-364), which calls `opts.onChange(sel)`; `mint.js:361` passes a callback captured before `walletTree` returns and calls `syncMintBtns()` which reads `MSEL.size`. The counted value was 1 after the Main group toggle instead of 6: `gC.onchange` runs `grpIds(g.id).forEach(id => sel.add(id))` on the Set supplied by `rerender`, while `syncMintBtns` reads the original `MSEL`/`sel` object that `walletTree` received - so the widget is ambiguous about which Set is authoritative. A second contributor: `mint.js:390-392` writes ids into `MSEL` without checking rendered inputs (same class of DOM-vs-Set drift as P1-1).

**Concrete fix**: one owner of selection: `walletTree` keeps `const sel = opts.selected || new Set()`; every change handler recomputes from the DOM (`new Set([...wrap.querySelectorAll('input[data-w]:checked')].map(i => i.dataset.w))`), clears/fills the same `sel`, updates indeterminate states and calls `opts.onChange(sel)`. Never hold a second Set in callers; `syncMintBtns` reads the callback's argument. Add unit tests: group -> 6, ALL -> 10, minus one -> 9. Evidence: `MF1-wallet-group-render-dupes.png`; measured: `{"mWCount":"1 selected","checkedBoxes":6,"all":{"checked":false,"indeterminate":true}}`.

---

## P1-3. Routing: dead `'gas'` in PAGE_ORDER, hidden pages routable by hash with no active nav, unknown hashes leave URL/app out of sync
**Repro**
1. `go('gas')` / `location.hash='gas'`: nothing happens (page stays, hash can stay `#gas` while page is `tasks`).
2. `#eligible` and `#nftinv` deep links: app opens with full page ("Check Eligible", "Inventory & Transfer") but **no nav item active** (`active:[]`), so there is no indication how to get back or where you are. `#pnl` falls back to `#quick`.
3. `location.hash='nope'`: page stays `tasks`, hash remains `#nope`; `#accounts` later navigates normally.
4. Deep link into any page after reload also lands in P0-1's no-token state.

**Root cause**: `public/js/boot.js:11` `PAGE_ORDER` contains `'gas'` but no file calls `page('gas', ...)`; the list is only used for sorting nav items (`boot.js:22`), so it is dead data. `hidden = new Set(['eligible','nftinv','pnl'])` at :16 only filters the nav, not routing: `boot.js:138` `go(PAGES[h] ? h : 'quick')` and `hashchange` `:187-190` use `PAGES[h]`, which includes hidden keys. `go()` returns early for unknown keys (`:52`), and hashchange only calls `go` for known pages without restoring `location.hash`.

**Concrete fix**: drop `'gas'` from `PAGE_ORDER` (or define it); compute `ROUTABLE = Object.keys(PAGES).filter(k => !HIDDEN.has(k))`; boot/hashchange use `ROUTABLE.includes(h)` and call `history.replaceState(null,'','#'+S.page)` when a hash is not routable; if hidden pages are intentionally unreachable, remove their `page(...)` registrations or move them under a feature flag. Evidence: `N1-go-gas-dead.png`, `N2-deeplink-eligible.png`, `N2-deeplink-pnl.png`.

---

## P1-4. Idle auto-lock only trips on the next request, throws an uncaught `vault locked`, no warning banner, timer resets on any GET
**Repro**
1. Settings -> `Idle auto-lock (minutes)` = `0.05` (accepted although label says minutes and input has `step="1" min` absent); Save -> `Settings saved`.
2. Wait 4s without input: UI still shows unlocked app, green `stream` dot, no banner.
3. Click any nav item whose page performs a GET on mount (`RPC Endpoints`): app abruptly shows lock screen with hint `Vault locked`, no prior countdown or toast; console logs `[console.error] 423 (Locked)` and `[pageerror] vault locked`, network `423 GET /rpc {"error":"vault locked","locked":true}`. Pending/next POSTs also get 423; only toast `Failed / vault locked` comes from callers that catch.
4. Header gas polling GET /api/gas from `tickGas` also touches `lastActivity`, so passive tabs stay unlocked indefinitely while JS timers run, yet an active user clicking quickly is fine - idle measure is server-request-based, not user-activity-based.

**Root cause**: `src/server.js:498-501` runs `store.idleCheck()` only at the top of an HTTP request; `:523` `store.touch()` on every authorized request including GET polls. `src/server.js:500` broadcasts `{kind:'security', msg:'vault auto-locked (idle)'}` over SSE, but `public/js/core.js:402-405` passes events only to `SSE_SUBS`; the only subscriber is Mint (`mint.js` registers its own bus, not security). `public/js/core.js:119` `if (r.status === 423) { S.locked = true; showLock('Vault locked'); throw new Error('vault locked'); }` produces unhandled rejections wherever a promise has no catch; `boot.js:126-139` `afterUnlock()` never sets `S.locked = false`.

**Concrete fix**: handle `kind:'security'` once in core.js (`SSE_SUBS.add(e => { if (e.kind==='security') showLock('Vault auto-locked after inactivity. Enter your master password to resume.'); S.locked=true; clear timers; })`), and send an SSE `security: idle-lock imminent` tick or drive a client idle timer from `/api/state.idleLockMinutes` reset on real user input (`pointerdown`/`keydown`), not on GET polls; exclude `GET /api/gas`/`GET /api/tasks` from `touch()` by moving the touch call into mutating handlers/user-intent endpoints. Keep raw throw for callers but attach a default catch in `api()` that toasts and rethrows a typed error; set `S.locked=false` in `afterUnlock`. Evidence: `L9-idle-after-nav-only.png`, `L10-idle-POST-423.png`, `L11-idle-reset.png`.

---

## P1-5. Lockout UX: warning only appears on the attempt after it trips; message is static; Unlock stays enabled; Settings lock leaves old token
**Repro**
1. Enter a wrong password 5 times: each shows `wrong master password`; the 5th still shows only that (no "too many attempts" yet).
2. Enter the correct password right after: error `too many failed attempts - wait 4s` (the UI shows a non-ASCII em dash from `src/store.js:77`), button back to `Unlock` and **enabled**. Re-read after 2.5s: same `wait 4s` (not a live countdown), so the user cannot tell when to retry and can keep clicking (each attempt burns ~0.5s spinner).
3. Settings -> `Lock vault now` -> confirm -> lock screen appears, but `sessionStorage['jaio-session']` still contains the pre-lock token (header Lock at `boot.js:173` removes it; Settings path at `infra.js:549-551` does not).
4. Empty submit: inline `Enter your master password.` + focus; show/hide eye toggles `type` and `aria-label` (no `aria-pressed`); Enter in password submits; all good.

**Root cause**: `src/store.js:84-87` increments `failCount` and sets `lockoutUntil` but the 400 response still says `wrong master password`; the `too many failed attempts` message comes only from the next `/unlock` call at `:76-78` (buffer countdown computed once per request). `public/js/boot.js:141-157` prints `e.message`, always re-enables button; no countdown timer. `public/js/infra.js:549-551` bypasses token cleanup; `S.locked` is never set true there.

**Concrete fix**: return structured `{error:'wrong master password', attemptsLeft, lockoutSeconds}` (or 429 with Retry-After); in `boot.js` render live `Try again in 00:43` with Unlock `disabled` until zero; use ASCII hyphen; route all lock entry points through one `lockClient(hint)` that removes `jaio-session`, sets `S.locked=true`, closes modal, stops timers.

---

## P1-6. Modal system: focus escapes, no X button, Escape/backdrop close confirm and in-flight operations unchecked, Enter does not submit; native `confirm()` inside Disperse/Transfer
**Repro**
1. `RPC Endpoints -> New group`: focus starts in `#rgN`. Tab 3 times -> `Cancel`, `Create`, then `navToggle` in header (**inModal:false** on tab 4). With the modal open, focusing the underlying header/nav is possible; Tab never wraps.
2. With focus in `#rgN` press Enter: nothing happens; form isn't submitted although it's a one-field dialog.
3. `Manage funds -> Disperse`: choose target group, amount `0.001`, `Disperse` -> **native browser confirm()** dialog `Confirm EXACT recipients (4) and amount: ...`; Cancel -> toast `Disperse failed | cancelled` (a red error for a user cancel). Same native confirm in Collection Manager bulk transfer ("Send N NFT(s) ... broadcast real on-chain transactions").
4. In-flight: `nftview.js:306-344` disables the primary button while listing but the global Escape listener and `Cancel` still close the modal; a later response calls `closeModal()` again and `load()`, or success toast fires after the user has navigated away. `confirmBox` closes before `onYes` and does not disable the confirm button (double-click on Settings Lock tested: one request because closing hides the button, but a blocked first frame can repeat).
5. No modal in the whole app has an X/close icon: 54 modal templates, zero close affordances besides bottom `Close/Cancel` or Escape. Escape is bound once at `core.js:222` (`document.addEventListener('keydown', e => { if (e.key==='Escape') closeModal(); })`) and always closes. No `aria-hidden`/`inert` on `#app`, no focus trap; focus returns via `__modalFocus` if the opener is still connected.

**Root cause**: `public/js/core.js:207-244` (`modal`, `closeModal`, `confirmBox`, `confirmTyped`); native `confirm()` at `public/js/wallets.js:625` and `public/js/nftview.js:773`; `wallets.js:594-637` disperse logic; `nftview.js:302-345` listing loop.

**Concrete fix**: implement focus trap (keydown Tab cycle inside `#modalBox`), initial focus on first field or `#modalBox`, Esc/backdrop call `tryCloseModal()` which no-ops while `modalBox.dataset.busy==='1'`, add `<button class="x" aria-label="Close">` header to `modal()`; wrap `onYes` so it disables confirm and shows spinner until resolved; replace native confirms with `confirmBox`/`confirmTyped` showing recipient summary in body; treat Cancel as silent `return`, not `throw Error('cancelled')`. Evidence: `M1-gas-modal-tab-escape.png`, `RP2-rpc-modal-tab-escaped.png`, `RP3-rpc-add-modal.png`, `WM2-disperse-modal.png`.

---

## P1-7. "Shown once only" private-key dialog can be dismissed with Escape/backdrop without saving; CSV copy/save output is malformed; clipboard error unhandled
**Repro** (static code path plus modal behavior; generation was not executed against the seeded vault, see note)
1. Wallets -> `+ Add` -> `Generate new` -> `Generate` opens "Save private keys now" with text `Shown once only. Save this file or copy keys now.` The modal has only bottom buttons (`Copy CSV`, `Save CSV`, `I saved it`); pressing Escape or clicking the dim backdrop closes it (global core.js:222 / :221), no confirmation. Keys remain in vault (recoverable via Export private keys), but the promise "After closing, J-AIO will not show these private keys again" is contradicted silently.
2. Source: `csv = list.map(...).join('\\n')` produces literal `\n` characters between rows (not newlines); `gkSave` downloads `name,address,private_key\\n${csv}\\n` with literal backslash-n before and after the header. Output opens as one broken line in a CSV editor.
3. If clipboard is denied (permissions policy/old browser), `gkCopy` has no catch: unhandled rejection, no feedback. General `copy()` at `core.js:173` also has `.then(ok)` only: monkeypatched rejecting `navigator.clipboard.writeText` produced `pageerror: Write permission denied` and zero toasts (`flows-09`).

**Root cause**: `public/js/wallets.js:277-287` (`showGeneratedKeys`, `gkCopy`, `gkSave`), `public/js/core.js:173, 207-222`; `dl()` at core.js:174-178.

**Concrete fix**: escape `'\n'` in `join('\n')` and header template; `modal(html, wide, opts)` with `dismissible:false` for this dialog (ignore Escape/backdrop, no X, or confirm "Keys not saved - close anyway?"); wrap clipboard in helper with `.catch` -> fallback textarea selection or force-download; keep `gkCopy` awaited with try/catch. Verify by generating in a throwaway group and diffing CSV lines.

---

## P1-8. Theme switch is Settings-only, no header toggle, late on new devices; dark-only meta
**Repro**
1. Header has no theme button (only hamburger, logo, stream, chain/gwei/eth/clock, Gas Calc, Stop All, Lock). To change theme user must open `Settings -> Appearance`.
2. Settings -> `Light`: instant, `localStorage.jaio_theme=light`, `POST /api/settings {"theme":"light"}`.
3. New device (localStorage cleared, same server): unlock starts **dark**; only after visiting Settings does the theme flip to light (`infra.js:485-491`). Lock screen is always dark until Settings is visited after unlock.
4. `<meta name="color-scheme" content="dark">` (`index.html:6`) forces dark UA widgets (select popups/scrollbars) even in light mode; CSS `.seg-row` buttons and native selects show dark arrow icon.
5. Theme is stored both locally and on server; devices with local value never learn server-side changes (no sync).

**Root cause**: `public/index.html:6,8-14`, `public/js/infra.js:318-326` (only theme buttons), `infra.js:488-491` (applies server theme only inside Settings.load and only if no local key), `infra.js:553-563` (writes both), `src/server.js:105-118` stores `theme` even though settings UI says "saved on this device".

**Concrete fix**: add header icon button (`id=themeBtn`, sun/moon, `aria-label="Toggle theme"`) wired to one `setTheme(t)` that updates attribute, localStorage cache, and POSTs; call `applyTheme(S.settings.theme)` in `loadAll()`/`afterUnlock()` (server is source of truth; cache just avoids first-paint flash); set meta `color-scheme` to `dark light` and `document.documentElement.style.colorScheme = t`. Evidence: `U1-header-after-chain-change.png`, `U2-settings-light.png`, `U3-newdevice-theme-only-in-settings.png`.

---

## P1-9. Settings accepts invalid values and reports "Settings saved"
**Repro**
1. Settings -> `Auto tip multiplier` = `-3` -> `Save settings`: toast `Settings saved`, `S.settings.autoTipMultiplier === -3`, persisted in server settings file (`autoTipMultiplier:-3`). Input has no `min`, so `validity.valid` is true. Later used by fee logic (`src/wallets.js:240`).
2. `Idle auto-lock (minutes)` `-5` accepted; after save field shows `0` (server clamps to disabled) without any message; `0.05` accepted (3 seconds) despite label minutes and `step=1`.
3. `ETH price override` accepts text; no range check.
4. The Settings page reloads server values on Save, so a rejected-by-server value would vanish silently; here everything is stored.

**Root cause**: `public/js/infra.js:521-539` parses `Number(v)` for `autoTipMultiplier`, `ethUsd`, `idleLockMinutes` without bounds; inputs at :349-353 lack `min`; `src/server.js:105-118` blindly stores; `src/store.js:36-40` treats non-finite/<=0 idle as "disabled" instead of an error.

**Concrete fix**: `min="0.01" max="5" step="0.05"` for tip, `min="0" max="1440" step="1"` for idle; validate on Save with per-field inline error and refuse to call API if invalid; server validates types/ranges (reject negative tip, non-finite) with 400 so the UI can show the message. Evidence: `ST1-negative-tip-saved.png`, `U5-settings-invalid-values.png`.

---

## P1-10. Error UX: raw backend messages and "Failed to fetch", stale session mid-action not handled, silent clipboard failures
**Repro**
1. Stubbed `POST /api/resolve` -> 400 `{"error":"Seaport API timeout after 8000ms: upstream ECONNRESET at https://opensea.io/graphql"}`: Quick Mint `#qStatus` shows that raw string verbatim to the user.
2. Offline (abort): `Detect` shows `Failed to fetch` in status box. Boot offline: hint `Server unreachable`, Unlock button still enabled; clicking it shows `Failed to fetch` (or nothing) and no retry.
3. Unlock with 500 text/html -> `lockErr: HTTP 500`; with 500 JSON `{"error":"ENOSPC: no space left on device, write data/settings.json"}` -> shown verbatim.
4. Session token rotated by unlock in another tab (`SESSION_TOKEN` is global per server, `store.unlock` regenerates it): in first tab `Settings -> Test all` -> toast `Probe failed | missing or invalid session capability`, no lock screen, app keeps looking unlocked (`E5-stale-token-midaction.png`).
5. `navigator.clipboard.writeText` rejects: console `[pageerror] Write permission denied`, no toast (see P1-7). Wallet row copy (`wallets.js:366`) and `core.js:173` only `.then(...)` on success.

**Root cause**: `public/js/core.js:111-123` throws raw `e.message || 'HTTP '+status`; all callers print `e.message`; `api()` fetch rejection is raw `TypeError`. `core.js:173, 366` no `.catch`. 401 does not show lock (same as P0-1). `src/server.js:541-543` returns `String(e.message)` as-is.

**Concrete fix**: add `humanError(e)` mapping `Failed to fetch` -> "Server unreachable - check that J-AIO is running", 401 -> session message + lock screen, 423 -> "Vault locked - enter your password", 5xx -> "Server error (see Logs)" while console.error logs the raw detail; never render raw backend text for expected user errors (keep short validated messages like `destination is not a valid EVM address`). Central `copyText(text)` helper with `.catch` fallback (temporary textarea + `execCommand('copy')`) and toast `Copy failed - copy manually`. Evidence: `E1-raw-backend-error-quick.png`, `E2-offline-quick.png`, `E3-offline-boot.png`, `E4-unlock-500.png`, `E5-stale-token-midaction.png`.

---

## P2 findings (confirmed by inspection and/or live run)

**P2-1. Header ticker gaps.** Initial render before first `/api/gas` shows `gwei -` and `eth -`, and `#hEth` often stays `-` when rate is unavailable with no explanation; on `max-width:900px` all `.hstat.opt` (chain picker, gwei, ETH/IDR, WIB clock) are hidden, so mobile loses the gas ticker completely (by design; mobile users cannot see chain/gwei/USD/WIB stats at all). Chain picker uses `appearance:none` with no caret, styled as plain text (`boot.js:91-109`, `style.css:166-171, 898`, `index.html:50-51`). It persists to `localStorage['jaio-hchain']` and reload re-selects `Base` (`U1-header-after-chain-change.png`) (good).

**P2-2. Mobile drawer: no Escape close, state survives resize, no focus move.** 390px: toggle opens (`aria-expanded=true`, scrim block); Escape leaves it open. Scrim click and item click close it. Opening at 390 then resizing to 1280 keeps `.open` and `aria-expanded=true`; back to 390 drawer is still open. Focus stays on toggle/moves to body, not into nav. Source `boot.js:29-39`, `style.css:883-892`. Evidence `MB2-mobile-drawer-open.png`, `MB4-resized-desktop-drawer-open-state.png`.

**P2-3. Mobile horizontal overflow in Settings.** At 390px, `main.scrollWidth=594` vs `clientWidth=380`: `#thSeg` segmented theme control overflows past the card (`Light` clipped off right edge). Other pages fit 380. Source `infra.js:318-326`, `style.css:906` (`.seg` collapses to one column at <=520px but not `.seg-row`). Evidence `MB5-mobile-settings.png`.

**P2-4. Toasts cover row actions and selection bar; no dismissal, no dedupe.** On Wallets with 6 toasts, stack rect x1291-1422 y428-882 overlaps `Rename/Send/Remove` action icons on rows 2-7 (confirmed via bounding-rect intersection: 24 hits) and sits over the bottom-right `Clear selection` bar when a selection is active; `Settings saved` can show twice. Mobile `#toasts` spans full width at bottom, covering `.selbar`/primary buttons for 4-7s. Source `core.js:126-135`, `style.css:416-427`. Evidence `W2-toast-overlaps-table-controls.png`, `U6-toasts-overlap-controls.png`, `MB6-mobile-toast.png`.

**P2-5. Side effects continue after Lock.** `afterUnlock` starts `setInterval(tickGas,30000)` (`boot.js:133`) and `startSSE()` (`:131`) with no handle; `showLock()` (`core.js:408-415`) only toggles CSS. Mint page's 20s `refreshGas` checks `S.page === 'mint'` and keeps polling after lock while page stays `mint`; Quick/Accounts count show the same. Observed repeated `401 POST /api/gas` / `401 POST /api/wallets/balances` in `flows-03` network log after lock/idle. Fix: stop timers + close EventSource on lock; restart after unlock (central `startRuntime()/stopRuntime()`).

**P2-6. Mislabeled/legacy copy and dead code.** Tasks description and SVG empty state mention `Sol Mint` which does not exist in task kinds (`tasks.js:8,17`, `src/taskmgr.js:6-10`). `accounts` page at zero accounts shows enabled `Test All Auth` and `Assign Proxies`; `Assign Proxies` opens a modal with an empty proxy-group select (dead end). `eligible` page text uses a green check emoji (not ASCII; the repo follows ASCII-first copy). `nftview.js:822` `acceptModal` is empty stub `superseded by bulk accept`. Evidence `AC1-accounts-empty.png`, `P0-page-tasks.png`.

**P2-7. Collection Manager controls enabled with no collection loaded.** Clicking `Export CSV`, `PnL card`, `Market`, `Offers`, `Reveal`, `Table`, `Grid` before Load gives `Nothing to export`, `Paste a contract, slug, or OpenSea link`, `Load a collection first` x3 as toasts (`nftview.js:804-818`). Use `gate()` to disable Export/PnL/Table until `data` exists or hide them in the empty state. Evidence `NS1-nftview-empty-clicks.png`.

**P2-8. Tasks zero-state Stop All fires a needless API write.** `tasks.js:50-55` has no empty guard: with 0 tasks, `Stop All Tasks` posts and toasts `Stopped all tasks`. Disable when `list.length===0`. Same pattern as P2-7.

**P2-9. Gas Profit Calculator is unlabeled/arithmetic unclear.** Blank fields start `$0.00`; with Mint `1`, Sell `2`, Royalty `5`, default Aggressivity `50%` it reports `Gas Budget $0.44`, `Potential Profit $0.44` - no gas price input, "budget" is half the gross margin, and `profit` is after subtracting that arbitrary budget; royalty `500` gives `$-1` (negative with `$` before sign). `core.js:424-480`. Evidence `M1-gas-modal-tab-escape.png`, `M2-gas-modal-values.png`.

**P2-10. Logs page empty default and hidden security log.** Default `mint-runs.log` shows `0 lines` / `Empty`, `Download` produces a 0-byte `mint-runs.log` silently, and the file selector offers only run logs (`mint/sol/x/submit/nft-ops`) while `security.log`/`audit.log` (the ones with 61+ lines) are reachable only via Settings -> `Security log` modal; selector returns to old value after leaving Logs with `auto-refresh` checked but the interval is cleared on hide (`infra.js:614-620` cleanup) so returning shows checkbox ON with no polling (stale state). Evidence `LG1-logs.png`, `LG2-logs-empty.png`, `SL1-security-log-modal.png`.

**P2-11. Keyboard gaps in forms/dialogs.** Single-line modal forms don't submit on Enter (`New RPC group`: Enter did nothing; `New wallet group`, `Add project` likewise `onclick` only). No visible focus ring on `#hChain` (`.hchain:focus{outline:none}` and global `input/select:focus` also removes outline relying only on box-shadow on `.hstat` chip which has no `:focus-within`). Lockout message contains non-ASCII em dash from `src/store.js:77`. `#eyeBtn` missing `aria-pressed`. Lower priority but cheap.

**P2-12. Negative/odd values accepted in other inputs without inline feedback.** `#qAmt` allows typing `-3` (type=number min=1 but no form submit validation path) and Quick only checks count via config: `Number('-3')` would go to `/mint/start`; `#snpMax` accepts any text and only server rejects (`Max Price` toast). Rely on shared `fieldError` helpers rather than backend errors.

---

## Verified working (regression baseline)
- Wrong password shows `wrong master password` inline and refocuses password; empty submit shows `Enter your master password.`; Enter submits; eye toggle flips input type and `aria-label`.
- Header Lock hides app, removes token, shows `Locked. Enter password to unlock.`; Settings Lock opens an in-app confirm and locks after `Lock now`.
- Active nav + page stay in sync for normal click navigation and browser Back/Forward (Wallets -> Tasks -> Settings, back x2, forward).
- In-tab state survives navigation: Quick URL text, Wallets group filter, dirty Settings fields kept when switching pages (by-design page caching).
- Header gas chain selection persists across reload (`jaio-hchain`) and updates ticker value per chain (ETH 0.10 gwei vs Base 0.01 gwei observed).
- Theme button in Settings applies instantly with no flash on same-device reload; bootstrap script prevents flash.
- Every defined page renders at 1440x900 without a `.failbox` render error in clean run; no duplicate static IDs across mounted pages; no horizontal overflow at 390px except Settings (P2-3).
- Mint/Quick empty wallet states show helpful CTA (`Open Wallets` -> `go('wallets')` verified code path; Quick form hides the form until Detect produces a result). Sniper typed confirmation gates start (`SNIPE` dry run, `BUY REAL NFT` live); empty submit warns `Collection slug and max price required`.
- Projects/Collection/NFT pages load with seeded/empty data without JS exceptions on boot after proper unlock.

---

## Top 10 highest-impact fixes

| Rank | Fix | Issue | Primary files |
|---|---|---|---|
| 1 | Require session token before entering app; central 401 -> lock; single timer registry | P0-1, P1-3, P2-5 | `public/js/boot.js:116-139`, `public/js/core.js:111-123` |
| 2 | Make Stop All stop snipers too; enable Panic from task state | P0-2 | `src/taskmgr.js`, `src/server.js:284`, `public/js/tasks.js:50-55`, `index.html:55` |
| 3 | Apply `prefillMint` on every Mint `_show` and re-sync tree/boxes | P1-1 | `public/js/mint.js:381-394`, `public/js/wl.js:345-354` |
| 4 | One-owner walletTree selection Set; counter from DOM; tests for group + ALL | P1-2 | `public/js/core.js:265-367`, `public/js/mint.js:361-368` |
| 5 | Modal focus trap + X + busy-guarded Esc/backdrop; replace native confirms | P1-6, P2-7 | `public/js/core.js:207-244`, `wallets.js:625`, `nftview.js:773` |
| 6 | Non-dismissible one-time key dialog, correct CSV newlines/header, clipboard catch helper | P1-7, P1-10 | `public/js/wallets.js:277-287`, `core.js:173` |
| 7 | SSE/timer-driven idle lock with countdown; exclude GET polls from activity; catch 423 | P1-4 | `src/server.js:498-501,523`, `public/js/core.js:119,402-405` |
| 8 | Live lockout countdown, disabled Unlock, shared `lockClient()` for Settings lock | P1-5 | `src/store.js:73-96`, `boot.js:141-178`, `infra.js:549-551` |
| 9 | Settings validation (client+server) and header theme toggle + server theme at boot | P1-8, P1-9 | `public/js/infra.js:318-326,485-563`, `src/server.js:105-118` |
| 10 | Friendly error mapping and no raw 5xx text; mobile drawer Escape + resize close; Settings `.seg-row` wrap | P1-10, P2-2, P2-3 | `public/js/core.js:111-123`, `boot.js:29-39`, `style.css:906` |

---

## Evidence index and method notes
- Playwright scripts: `.jaio-qa/agents/flows/j-aio/scripts/flows-lib.mjs` + `flows-01-session.mjs`, `flows-02-lock.mjs`, `flows-02b-idle.mjs`, `flows-03-nav.mjs`, `flows-04-pages.mjs`, `flows-04b-errors.mjs`, `flows-05-ui.mjs`, `flows-06-mobile.mjs`, `flows-07-confirm.mjs`, `flows-08-tasks.mjs`, `flows-08b.mjs`, `flows-09-emptyctrls.mjs`, `flows-10-stale.mjs`, `flows-12-walletmodal.mjs`, `flows-13-midflight.mjs`, `flows-14-logs.mjs`, `flows-15-logsdl.mjs`, `flows-17b-prefill.mjs`, `flows-18-group.mjs`. Run from the sandbox `j-aio` copy against its local test port; screenshots written to `.jaio-qa/audit-artifacts/flows/` with the names cited above.
- Key log lines quoted inline: `401 POST /api/gas {"error":"missing or invalid session capability"}`; `401 POST /api/keyprobe {"error":"missing or invalid session capability"}`; `423 GET /api/rpc {"error":"vault locked","locked":true}`; `[pageerror] vault locked`; `[pageerror] Write permission denied`; `[400] POST /api/resolve` raw error; `POST /api/settings {"idleLockMinutes":0.05}` etc. (flow logs in this session.)
- Sandbox hygiene: idle lock reset to 0, `theme` key removed, temporary project deleted, dry-run snipers stopped, test OpenSea key cleared. The generated-key CSV findings (P1-7) are from source inspection (no throwaway wallet generation was left in the seeded vault); the modal-dismiss behavior is from the shared modal code and verified on equivalent modals (Escape/backdrop close).
- Outbound internet (fonts.googleapis.com, OpenSea, public RPC) was unreachable in the sandbox, so typography falls back to system fonts in screenshots and external calls show as offline; error cases 400/500/abort were stubbed. Everything else ran against the real local server and real Chromium at 1440x900 and 390x844.
