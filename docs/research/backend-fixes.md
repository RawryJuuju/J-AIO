# Backend chain correctness fixes (task-8)

Date: 2026-12-29 (Asia/Jakarta). Scope: backend chain correctness + credential
hygiene only. No changes made to server.js, mint.js, wallet*.js, nftops.js or
anything under public/; no git commit was made. All live probes below ran from
this machine through the repo's own modules (`node -` scripts) or direct HTTP
JSON-RPC; numbers are single snapshots and will move.

## Changed files

### src/chains.js
- Ethereum RPCs: removed `https://rpc.ankr.com/eth` (now answers every method
  with JSON-RPC error "Unauthorized: You must authenticate your request with
  an API key"). New list: `ethereum-rpc.publicnode.com`, `eth.drpc.org`,
  `eth.meowrpc.com`, `rpc.flashbots.net`. Dropped `1rpc.io/eth` (slow, and
  eth_gasPrice intermittently failed in audit). Did not add
  `cloudflare-eth.com` (no `eth_maxPriorityFeePerGas`; ethers then reports a
  fake 1.0 gwei tip) or `eth.blockscout.com/api/eth-rpc` (HTTP 403 challenge).
- Robinhood (4663): new order `robinhood.drpc.org`, `4663.rpc.thirdweb.com`,
  `robinhood-rpc.publicnode.com`, `robinhood.api.pocket.network`, then the
  native `rpc.mainnet.chain.robinhood.com` as last-resort fallback. Native
  still fails here with ERR_TLS_CERT_ALTNAME_INVALID (ISP interception); it no
  longer blocks reads. `robinhood-rpc.publicnode.com` and
  `robinhood.api.pocket.network` came from the chain research notes and were
  live-checked (chainId 4663).
- Ink (57073): order `ink.drpc.org`, `rpc-gel.inkonchain.com`,
  `rpc-qnd.inkonchain.com`, `rpc-ten.inkonchain.com`. The last two are the
  documented secondaries from the Ink research notes; both returned chainId
  57073 (~230-320 ms). `rpc.inkonchain.com` was NOT added: it does not resolve
  (ENOTFOUND) and is not a documented RPC.
- Arc (5042): removed the hard-coded Alchemy RPC URL containing an API key.
  Public `rpc.mainnet.arc.io` and `arc.drpc.org` remain and both answered with
  chainId 5042. ACTION STILL REQUIRED: the old key is still in git history,
  so rotate/revoke it in the Alchemy dashboard even though the current tree
  no longer contains it.
- Robinhood `conduit`: set to `null`. The old value
  `0x963f00d3ff000064ffcba824b800c0000000c300` is 19 bytes, not a valid
  address; the only fallback using it (`resolveConduit` in nftops.js) would
  throw when reached. `resolveConduit` normally resolves via Seaport's
  `getConduit` call. Re-derive a real conduit address from OpenSea docs before
  enabling any chain-level fallback. This mirrors the fix suggested by the
  chain research notes; it is config-only and does not touch nftops.js.
- HyperEVM / MegaETH `osSlug` set to `hyperevm` / `megaeth` (OpenSea
  `/api/v2/chains` lists both names). OpenSea also lists `arc` as Arc Chain.
- Optional user-supplied RPC URLs via env `JAIO_RPC_ETHEREUM`, `JAIO_RPC_INK`,
  `JAIO_RPC_ROBINHOOD`, `JAIO_RPC_ARC` (comma/space separated https URLs) are
  prepended to the public lists; no keys are stored in the source.

### src/rpc.js
- `probe()` is now a single raw JSON-RPC POST (`eth_chainId`) with an 8 s
  AbortSignal timeout. It no longer constructs an ethers provider, which could
  retry forever against a rate-limited endpoint (observed: public thirdweb
  429 hang in a long loop). Returns `{healthy:false, error:'rate limited
  (HTTP 429)'}` fast, includes TLS/DNS cause codes in the error text, and
  rejects redirects.
- `addRpcs` / `reprobeGroup` probe with bounded concurrency (max 4). `addRpcs`
  accepts only http(s) URLs (wss/ws can never be probed over POST JSON-RPC)
  and dedupes with trailing-slash tolerance.
- `readAny(chainKey, fn, urls)` is strictly ordered failover: each endpoint
  gets its own `READ_TIMEOUT_MS` (default 6000, env `JAIO_RPC_TIMEOUT_MS`)
  budget, any TLS/DNS/HTTP/RPC error is logged via `lastErr` and the next
  endpoint is tried. All failing -> `Error('all RPCs failed for <chain>: ...')`.
- `readRace(chainKey, fn, urls)` resolves with the first fulfilled result and
  has a global timeout; failed endpoints count toward a rejection only when
  every endpoint fails. It is not aborted by one bad endpoint.
- Providers get a custom `fetch` with AbortSignal timeout so a hung socket
  cannot block reads. `broadcast()` keeps racing all endpoints but gains a
  guard timeout so one stalled node cannot hold the batch forever; details of
  the first non-transport error are preserved.
- `publicRpcOverride` may be a string or array; both `publicUrls` and
  `urlsFor` handle that. `readUrls` unchanged in behavior (public list unless
  `publicRpcOnly === false`).

### src/abi.js
- Sourcify v1 `repo.sourcify.dev/contracts/full_match/.../metadata.json` is
  removed. Now:
  `https://sourcify.dev/server/v2/contract/{chainId}/{checksummed}?fields=abi,metadata`.
- New `sourcifyAbi(j)` handles v2 JSON shape: `abi` may be a JSON string or
  an array; contract name from `j.name` / `j.contractName`, else
  `metadata.settings.compilationTarget` values, else first source filename.
  `metadata` may be an object or JSON string. Missing/`non-array`/empty ABI
  throws `sourcify: no abi`, so failover or the 404 path still works.
- Etherscan V2 remains the FIRST attempt when a key is configured and is
  passed checksummed address + encoded key, with HTTP/JSON shape checks.
  Sourcify is the keyless fallback. Proxy resolution still uses
  `detectProxy` plus optional Etherscan `proxy` field.

### src/keys.js
- Etherscan probe URL: `https://api.etherscan.io/v2/api?chainid=1&module=stats&action=ethprice&apikey=...`
  (V1 endpoint is retired: returns `status:"0", "You are using a deprecated V1 endpoint"`).
- Validation of V2 body: success only when `status === "1"`, `message === "OK"`
  and `result.ethusd > 0`. `status "0"` / `message "NOTOK"` classified as:
  `bad` (invalid/missing API key, plan/chain not supported, other API error),
  `limited` (rate limit text), with `note` carrying the reason. Unknown shape
  -> `state:'unknown'`. Non-Etherscan probes unchanged except RPC error text
  is now inspected for rate-limit wording.
- Masked keys only; no real key used or printed in tests.

### src/fxrate.js
- Coinbase-first order kept, but each side now has independent fallbacks and
  every source is raced concurrently with a 4 s per-endpoint AbortSignal
  timeout:
  - ETH/USD: Coinbase spot -> CoinGecko `simple/price?ids=ethereum&vs_currencies=usd`
    -> Binance `ticker/price?symbol=ETHUSDT`.
  - USD/IDR: Coinbase USD-IDR -> `open.er-api.com/v6/latest/USD` ->
    `api.frankfurter.app/latest?from=USD&to=IDR` -> `api.exchangerate-api.com/v4/latest/USD`.
  - On this machine Coinbase, Binance and Kraken fail with
    ERR_TLS_CERT_ALTNAME_INVALID; CoinGecko, open.er-api, Frankfurter and
    exchangerate-api return 200 (see probes).
- Values are validated by range (`ethUsd` 10..1e7, `usdIdr` 1e3..1e6); invalid
  payloads are ignored.
- Semantics: 5-minute TTL is tracked process-local (`freshAt`/`lastAttemptAt`)
  instead of relying on persisted `cache.at`; concurrent callers share one
  inflight request; a failed refresh backs off for 30 s (non-forced calls);
  a forced call always retries. Last-good values stay in cache when the
  network fails; a settings seed (`ethUsd`/`usdIdr`) is used when the process
  starts with no cache/fresh data. Persisted `at` is informational only and
  only advances when a fresh valid value is written. `ethUsd`/`usdIdr` return
  shape is unchanged; `convert()` unchanged.
- Persist still merges with current settings and never writes when vault is
  locked. Networks with all sources down return the cached or seeded values
  without throwing.

### src/launchpads.js
- New helpers (also exported for tests):
  - `chainKeyFromOsSlug(osSlug)` maps OpenSea chain slug to registry key via
    `osSlug`; `robinhood` -> robinhood, `ink` -> ink, etc. Unknown -> null.
  - `chainHintFromUrl(url)` reads query `chain|network|chainId|chainid`
    (registry key, OS slug or numeric id), first hostname label
    (`base.mintbay.xyz` -> base) or first path segments (OS slug / key);
    returns null for unknown hosts, avoiding the old naive `base` substring.
- `opensea()`: prefers the collection's own `contracts[0].chain` from the
  OpenSea `/api/v2/collections/{slug}` response over URL hints; maps to chain
  key; if unknown, falls back to `ethereum` but now adds
  `chainFallback: "unknown OpenSea chain <slug>"` and `osChain` so the result
  is never silently mislabeled. OpenSea `/api/v2/chains` (no auth) lists
  robinhood, ink, hyperevm, megaeth, arc as valid slugs.
- `transient()`, `blever()`, `manifold()`: chain hint from URL before the
  old base/ethereum heuristic. `zora()`: keeps `zora` default, recognizes
  `ink` and `base`/`eth` hints. `launchmynft()` explicit map unchanged.
- `mintbay()`, `scatter()` already derive chain from id (verified by code);
  `contractOnly()` keeps `chainHint || 'ethereum'` because the caller (mint
  UI) passes the chain for bare contract addresses.
- Review note: `opensea()` still passes the resolved `chainKey` into
  `probeContract` only after the chain mapping above; the on-chain probe
  path itself is untouched so existing behavior is preserved.

## Live probes (all on 2026-12-29 WIB, single snapshot)

| Chain | chainId | block (readAny/getBlockNumber) | fee sample (readRace getFeeData) |
|---|---|---|---|
| ethereum | 1 | 26732051 | gasPrice 82588809 wei, tip 6348 wei |
| ink | 57073 | 65001486 | gasPrice 1924191 wei, tip 1000000 wei |
| robinhood | 4663 | 148683996 | gasPrice 20016000 wei, tip 0 wei |

Per-endpoint `rpc.probe(url, expectedId)` results (raw `eth_chainId`):

- ethereum 1: publicnode OK (~250-450 ms), eth.drpc.org OK (~90-120 ms),
  eth.meowrpc.com OK (~430 ms), rpc.flashbots.net OK (~1080-1100 ms),
  rpc.ankr.com/eth -> JSON-RPC Unauthorized (removed).
- ink 57073: ink.drpc.org OK (~85-130 ms), rpc-gel.inkonchain.com OK
  (~575-625 ms), rpc-qnd.inkonchain.com OK (~236-311 ms),
  rpc-ten.inkonchain.com OK (~326-418 ms). rpc.inkonchain.com ENOTFOUND.
- robinhood 4663: robinhood.drpc.org OK (~30-110 ms), 4663.rpc.thirdweb.com
  OK (~250-260 ms; one burst then got "Rate limit exceeded. Upgrade your
  plan"), robinhood-rpc.publicnode.com OK (~280 ms),
  robinhood.api.pocket.network OK (~780-820 ms), native host FAIL with
  ERR_TLS_CERT_ALTNAME_INVALID.
- arc 5042: rpc.mainnet.arc.io OK (~160-180 ms), arc.drpc.org OK (~100-110 ms).
- Failure tolerance: `readAny('robinhood', getBlockNumber, [bad-dns,
  native-TLS-host, robinhood.drpc.org])` returned a block in ~790 ms;
  `readRace('robinhood', getFeeData, [bad-dns, native-TLS-host, robinhood.drpc.org])`
  returned 20082000 wei gasPrice; with only dead endpoints readAny throws
  `all RPCs failed for robinhood: ...`.

ABI lookup (Sourcify v2 via `abi.fetchAbi` / `abi.resolveAbi`):

- ethereum WETH `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` -> 16 ABI
  entries, name `WETH9`, source `sourcify`.
- ink WETH `0x4200000000000000000000000000000000000006` -> 18 ABI entries,
  name `WETH`, source `sourcify`.
- robinhood WETH `0x0bd7d308f8e1639fab988df18a8011f41eacad73` is a
  TransparentUpgradeableProxy (6 entries); `abi.resolveAbi` follows the
  implementation `0xC6B81b429797E0f555440b70cD99e032D7AE947e` -> 34 merged
  entries, includes deposit/withdraw/transfer/approve, source `sourcify+impl`.
- Negative control `0x000...0001` -> `ABI not found: sourcify 404`.
- Shape unit test: array `abi`, JSON-string `abi` with JSON-string metadata
  (`settings.compilationTarget` -> `Foo`), and invalid string (throws cleanly).

Etherscan V2 / keys probe:

- `keys.probeOne('etherscanKey', 'JAIO_DUMMY_INVALID_KEY_0000')` ->
  `{ state: 'bad', note: 'invalid API key' }` (masked key only). Raw V2
  response for the dummy: `{"status":"0","message":"NOTOK","result":"Invalid
  API Key (#err2)", ...}`; raw V1 endpoint still answers "You are using a
  deprecated V1 endpoint". A real key was not available/used, so the
  status "1" success branch is covered by shape logic only.

FX live (`fxrate.rates(true)`): `{ethUsd: 1560.77, usdIdr: 18448}` (CoinGecko
and Frankfurter winning the race here); `convert(1, r)` -> USD 1560.77,
IDR ~28.79M. CoinGecko-only probe: eth 1560.77; open.er-api gave
IDR 18438.856165; exchangerate-api v4 gave IDR 18438.86. Caching: second
non-forced call returned same `at`; forced call refreshed. Offline simulation
(replacing undici fetch with a throwing stub): ETH side went null while IDR
side stayed at last good value, no exception thrown; seeded settings value is
used when present.

`mint.gasCalc` (called directly, since the live server requires a session
token for `/api/gas`):
- ethereum -> currentGwei 0.0828, ethUsd 1560.77, usdIdr 18448, fast preset maxTotalUsd 0.29
- ink -> currentGwei 0.0023, ethUsd 1560.77, usdIdr 18448, fast preset maxTotalUsd 0.20
- robinhood -> currentGwei 0.0300, ethUsd 1560.77, usdIdr 18448, fast preset maxTotalUsd 0.22

All three `/api/gas` POSTs against already-running server instances on
8899/8901 returned HTTP 401 (missing session capability) because those
processes were started before module reload and no token was available; the
handler path was instead exercised directly through `mint.gasCalc` and
`wallets.feeData` per chain above. A server process restart is required for
the live HTTP endpoints to pick up the new chains/RPC/fx modules.

Launchpads: mocked OpenSea collection response with `contracts[0].chain =
"robinhood"` resolved to `chain:'robinhood', chainSlug:'robinhood'`; `"ink"`
resolved to `chain:'ink'`; unknown `mysterychain` returned `chain:'ethereum'`
plus `chainFallback` note. `chainHintFromUrl` checks: `?chain=robinhood` ->
robinhood, `?chain=ink` -> ink, `?chain=4663` -> robinhood, `base.` host ->
base, `example.com` -> null. OpenSea `/api/v2/chains` unauthenticated 200
list contains robinhood, ink, hyperevm, megaeth, arc.

## Syntax checks

`node --check` passed for src/chains.js, src/rpc.js, src/abi.js, src/keys.js,
src/fxrate.js, src/launchpads.js.

## Residual caveats

1. Arc Alchemy key previously in git history must be rotated/revoked by the
   owner; the working tree no longer contains any hard-coded `alchemy.com/v2`
   URL (the only remaining occurrence of that host string is the user-key
   probe pattern in keys.js).
2. Robinhood native RPC is kept only as last fallback and still fails TLS on
   this ISP; drpc first handles reads. thirdweb public endpoint can rate-limit
   under bursts; publicnode and pocket are next in line.
3. Etherscan V2 success branch, and any authenticated OpenSea live lookup,
   were not exercised with real keys. LIVE `/api/gas` HTTP needs the server
   process to be restarted after module edits.
4. `mint.gasCalc` calls `wallets.feeData` via `readRace(getFeeData)`; ethers
   fills a missing priority fee (e.g. robinhood/drpc returns tip 0 -> ethers
   reports null, wallets.js substitutes 0.01 gwei multiplier default). Values
   above are post-processing; raw RPC eth_gasPrice is ~0.02 gwei on Robinhood.
5. `rpc.probe` now uses raw JSON-RPC `eth_chainId`; a ws/wss URL is rejected
   at `addRpcs` (never supported by the HTTP probe anyway).
6. Launchpad URL heuristics remain best-effort for sites without a chain
   field; OpenSea resolves chain from collection metadata, others add an
   explicit `chainFallback` when defaulting.
