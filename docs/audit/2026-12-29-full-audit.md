# J-AIO total audit: repository, security, dependencies and QA

Date: 29 December 2026 (WIB). Baseline for this audit: `main` at `40fab4f` (the UI/research/backend pass). The cleanup and security fixes below were applied on top of that commit and verified before the follow-up commit; the working tree was not yet committed when this report was written.

Verdict: the app is runnable and the main flows pass, but **two credential actions are mandatory for the operator**: rotate the old Arc Alchemy key from Git history and rotate the OpenSea key that a pre-fix audit log exposed locally. Dependency audit is clean after updates. Remaining risks are listed explicitly rather than hidden.

## 1. What this pass changed

### Repository hygiene

- **Critical packaging bug found and fixed:** `.gitignore` used an unanchored `data/` rule, which silently ignored `public/data/chain-briefs.json`. The Chain Briefs page would have failed on a fresh clone because its only data asset was never in Git. Runtime ignores are now root-anchored (`/data/`, `/logs/`, `/data-backup/`); the JSON asset is tracked and required by `npm run check`.
- Removed duplicate Poppins fonts (630,200 bytes across four files) from `src/fonts`; `public/fonts` is now the single source for both the UI and `src/pnl_card.py`. PnL card rendering was smoke-tested (34,426-byte PNG output).
- Normalised dependency resolution: `package-lock.json` regenerated against `https://registry.npmjs.org` (a clean lock; previously 94/94 URLs pointed at `mirrors.tencentyun.com`). Root metadata now has a description, keywords, `private: true`, `engines.node >= 20`, and npm scripts `start` + `check`.
- Dependency updates: `ethers 6.17.0 -> 6.18.0`, `undici 6.28.0 -> 6.29.2`, plus narrowly scoped `overrides` under `jayson` (`stream-json 3.9.1`, `uuid 11.1.1`) to clear transitive advisories while keeping `@solana/web3.js 1.98.4`. `npm audit` is now **0 vulnerabilities** (was 7: 3 high, 4 moderate).
- Added `LICENSE` (ISC, matching existing metadata), `public/fonts/OFL.txt` (Poppins SIL OFL), `.editorconfig`, `.gitattributes`, and expanded `.gitignore` for Python caches, editor/OS files, coverage, local QA and TLS/key file types.
- Added `scripts/check.js` (`npm run check`): syntax checks for 42 JS files, JSON parsing, required runtime/doc assets, registry-host guard and accidental-secret/local-path scan. Current result: PASS.
- Docs reorganised: [docs/README.md](../README.md) is now the index; baseline audits moved under `docs/audit/baseline/`; raw Robinhood brief carries a superseded banner; README inaccuracies (`btc.js`, `pnl.js`, `pnl_card.py`, API rows, Node minimum, security wording, repository map) corrected; this report is the current audit.
- Deliberately retained: `src/batchSender.artifact.json` (runtime input to `src/nftops.js`), hidden legacy page modules, and the large `style.css` + `refresh.css` pair. The two stylesheets contain ~178 exact duplicate declarations and ~549 selector/property overlaps; deleting legacy CSS without full state-by-state visual verification is riskier than the bloat it saves.

### Security fixes applied

| ID | Issue | Status in this tree |
|---|---|---|
| SEC-01 | Audit logger wrote full request/result bodies; regex missed camelCase `...Key`, so `openseaKey` settings, exported private-key CSV, imports and proxy credentials were logged in plaintext | **Fixed:** `audit.log` now records method/path + outcome + duration only, never bodies/results; errors pass through `auditErr()` (URLs/long tokens redacted). Verified with a dummy provider key and a custom-chain URL carrying `SECRETXYZ`: neither appeared in new audit lines. |
| SEC-02 | `POST /api/proxies/probe` accepted arbitrary `testUrl`; `proxyTestUrl` unvalidated; response body echoed as `ip`; unbounded `r.text()` | **Fixed:** caller `testUrl` ignored; probe target fixed to the public ipify endpoint unless a validated `proxyTestUrl` is saved; URL goes through `assertPublicUrl`; `redirect:'error'`; 10 s timeout; response read capped at 64 KiB; only a syntactically valid IP is returned/stored; proxy parser validates scheme/port and error text is scrubbed. |
| SEC-03 | Arc Alchemy key remains in Git history `dbe836c:src/chains.js` | **Operator action:** revoke/rotate. Not in HEAD; history rewrite is a separate coordinated force-push decision. |
| SEC-04 | SSRF guard missed IPv4-mapped/NAT64/CGNAT forms; image was buffered before size check; guard not shared | **Partially fixed:** shared `src/urlguard.js` now handles IPv4, IPv6, mapped/compat IPv4, CGNAT, NAT64, 6to4, Teredo, documentation and special ranges; 16-case unit test passes. `/api/img` streams with a hard 8 MB cap and validates MIME before reading. **Residual:** DNS is checked then re-resolved by `fetch` (rebinding TOCTOU); no pinned-IP dispatcher yet. |
| SEC-05 | UI polling (`/api/tasks` 15 s, `/api/gas` 30 s) called `touch()`, defeating server idle auto-lock | **Mitigated:** passive polling routes no longer extend idle time; client idle timer remains. Not duration-tested for a full minute; SSE is not force-closed on idle/lock (see residual). |
| SEC-06 | CSP allows `'unsafe-inline'`; latent raw sinks in PnL card background and Chain Briefs disclaimer | **Partially fixed:** PnL background is set through CSSOM (`style.backgroundImage`) instead of HTML interpolation; disclaimer uses `textContent`. **Residual:** CSP still needs inline script/style allowances because the existing UI uses inline handlers/style attributes. Full nonce/refactor is future work. |
| SEC-07 | `POST /api/capture` is unauthenticated (log append only; header + Origin guard still apply) | **Accepted residual** for the optional capture extension on a loopback-only single-user server; payload is escaped in the Logs UI. Not changed here; treat local processes as trusted. |
| SEC-08 | `POST /api/settings` accepted arbitrary keys; custom-chain RPC URLs were returned by open `/api/state` and `/api/chains` | **Partially fixed:** settings writes are allowlisted to known UI/provider keys (`unknown setting` otherwise); custom-chain RPC URLs are redacted from list responses (`rpcs: []`, `rpcCount` preserved and used by the Chains table). **Residual:** custom-chain definitions, including URLs, are still stored plaintext in `data/custom_chains.json`; custom `add` response returns them to the authenticated creator. |
| SEC-09 | Discord webhook check was prefix-based; fetch followed redirects | **Fixed:** anchored path, no credentials or explicit ports, `discord.com` + ptb/canary only; webhook save/test and `notify.js` re-validate; redirects error; timeout added. Suffix traversal form is rejected in live test. |
| SEC-10 | Dependency advisories and override risk | **Fixed with residual review:** audit 0; `ethers`/`undici` updated; Solana path kept on 1.98.4 with override for `stream-json`/`uuid`; scratch-project smoke test generated a Keypair and completed `Connection.getSlot()` against Solana mainnet. Plan a proper `@solana/web3.js` v3 migration when feasible. |
| SEC-12 | Input bounds: wallet count unbounded; logs `n=NaN` bypass; CSV formula injection; arbitrary keyprobe fields; proxy parse | **Fixed:** generate count integer 1..500; log name allowlist + finite line cap 1..2000; CSV export quotes cells and prefixes spreadsheet-formula characters; key probe fields restricted to known providers; proxy parser rejects SOCKS/ports outside 1..65535/empty hosts. Live tests confirm 0 and 1e9 counts rejected, `settings.json` log read rejected, NaN lines handled. |

## 2. Security audit summary and residual risks

The dedicated security review parsed 136 route keys (29 GET, 97 POST, 10 DELETE). Authentication gates work as intended: exact Host + Origin/Referer guard; non-GET requires `X-JAIO-App: 1`; every non-open route requires the per-tab session token (non-open GETs included); loopback binding is enforced; static traversal probes 404; no SQL, shell execution, `eval` or `new Function`.

Controls verified OK: scrypt N=2^17 with random salt and timing-safe HMAC password check; 256-bit session token compared with `timingSafeEqual` and rotated on unlock/lock; AES-256-GCM sealing with auth tag, best-effort 0600/0700 on POSIX; settings secret sealing/migration and redaction; CSP base directives (`default-src 'none'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'none'`, `form-action 'none'`, `connect-src 'self'`); `nosniff`/`X-Frame-Options: DENY`/referrer policy; token kept in `sessionStorage`, not localStorage; wallet generation uses CSPRNGs; 210 `innerHTML` interpolations were scanned, with the two latent raw sinks above now closed.

Remaining risks, in priority order:

1. **Rotate credentials now.** (a) OpenSea API key that was written to the user's local `logs/audit.log` by the pre-fix logger at 2026-12-29 07:18 WIB. The local snapshot copy was scrubbed, and no value appears in this repo or docs; rotation is still required because the key was exposed on disk/OneDrive. (b) Arc Alchemy key in Git history. Treat both as compromised until rotated. Scrub any other copies/logs/backups that may hold the old audit log.
2. **DNS rebinding TOCTOU** in `assertPublicUrl` callers; pin resolved addresses via a custom undici dispatcher for `/api/img` and webhook/proxy probe if the app ever becomes multi-user. Loopback-only single-user deployment keeps this at P2.
3. **CSP `'unsafe-inline'`** remains. Escaping discipline is decent but not a substitute if a new raw sink is introduced. Future work: externalise the theme bootstrap and replace inline `onclick`/`style` with delegated handlers/classes.
4. **Lock is not a kill switch.** `/api/lock` zeroes the key and reloads the lock UI, but active background jobs (mints/snipers/watchers) and already-open SSE streams are not force-terminated. A non-browser client holding a stream may keep receiving job events after lock; stop tasks before locking if that matters. Server idle timeout still only evaluates on the next request.
5. **`POST /api/capture` remains open** (SEC-07) and `custom_chains.json` is plaintext (SEC-08). `proxyTestUrl`/`webhookUrl` at rest are now validated/sealed; legacy unusual values may need clearing in Settings.
6. **Other P3 items not changed:** global in-memory lockout (a local process can lock the operator out until restart; restart clears the counter), silent empty fallback if `settings_secrets.dat` is corrupted, 20 MB request-body limit, launchpad slug interpolation into fixed-host API paths, public X web bearer token in `src/xmodule.js` (not a user credential), open `/api/fx?force=1` can burn upstream quota, and the repository/working data living under OneDrive (consider excluding `data/` and `logs/` from sync).
7. **Major-version overrides** for `jayson` transitive packages pass audit and basic Solana RPC smoke tests, but are not a long-term substitute for the v3 web3.js migration. `bufferutil`/`utf-8-validate` optional native build scripts were blocked by npm; they are optional performance add-ons and not required for the tested paths.

## 3. Verification evidence

All browser checks ran on a seeded local QA vault at `http://127.0.0.1:8899`; no real transaction was signed or broadcast. QA data and logs are outside the repository or gitignored and are not part of the commit.

| Check | Result |
|---|---|
| `npm run check` | PASS: 42 JS files, 4 JSON files, 59 text files scanned |
| `npm audit` (post-update lock) | 0 vulnerabilities (baseline: 3 high + 4 moderate) |
| Playwright end-to-end flows (`qa-flows.mjs`) after dependency + security changes | **56/56 PASS**, 0 uncaught page errors |
| axe-core, 19 pages x 1440/390 x night/light (76 states), WCAG 2.2 A/AA + best-practice | **0 violations** in all four totals, after dependency/cleanup re-run |
| axe-core spot-check after final UI sink fixes (quick, learn, nftview, chains, settings x 4 states) | **20/20 states, 0 violations** |
| PnL card CLI | rendered 800x420 smoke PNG from new `public/fonts` path, 34,426 bytes |
| URL guard unit checks | 16/16 IP classification cases; internal URL, credentials, non-standard port, `file:` blocked; Discord suffix traversal rejected |
| Live security endpoint checks | unknown setting rejected; internal proxy test URL rejected; wallet counts 0/1e9 rejected; `GET /api/logs?name=settings.json` rejected; custom-chain secret absent from `/api/state` and `/api/chains`; dummy provider key and `SECRETXYZ` absent from new audit log lines |
| Fresh-clone risk | `public/data/chain-briefs.json` is now tracked; `git check-ignore` confirms root runtime dirs ignored and the asset not ignored |
| Mobile/tablet overflow | 0 overflowing pages at 390 (19 pages); 0 at 768/1024/1280 across 11 key pages (reported by the previous fix pass; UI CSS unchanged except final sink fixes) |
| First-run initialization | empty vault -> Create your vault -> next-visit unlock flow verified before cleanup; fresh data archive excluded from repo |

## 4. Operator checklist

1. **Rotate the OpenSea API key** that was in the old `logs/audit.log` (pre-fix logger, 07:18 WIB). Clear any old copies of that log, backups and synced versions.
2. **Rotate the Arc Alchemy RPC key** present in commit `dbe836c`. If the repository was ever shared or pushed, decide whether to rewrite history and force-push; routine commits/`git gc` do not revoke it.
3. Keep `data/`, `logs/`, `.jaio-qa/` local/private; exclude them from OneDrive sync or move the working copy outside OneDrive if the wallet vault is real.
4. After upgrading a live installation, run `npm ci`, `npm run check`, `npm audit`; back up `data/` before first unlock because sealed settings migration runs there.
5. Before enabling real funds: test a small transaction manually, verify your private RPCs/keys in Settings, and keep the app bound to loopback. Do not expose it through a tunnel or reverse proxy without adding proper multi-user auth/rate limits.

## 5. Audit method

- Source review of `src/*.js`, `public/js/*.js`, `public/index.html`, `package.json`, `.gitignore`, docs, git history and ignored runtime artifacts (secret values never printed).
- Independent specialized audits: `.jaio-qa/audits/security.md` (136 route keys, route matrix, live redacted probes), `.jaio-qa/audits/hygiene.md` (duplicate assets, docs/link checks, CSS overlap, package/lock metadata).
- Live checks against the running loopback server using Playwright + axe-core and direct API calls with a QA session.
- Limitations: read-only audits did not execute real-funds paths; no paid API keys were exercised; no full-penetration of every mint/offer route; this is a best-effort total review, not a formal third-party certification.
