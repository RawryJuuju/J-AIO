# Ink chain brief for J-AIO

Research date: 2026-12-29 (Asia/Jakarta), live checks run 05:25 to 06:00 WIB.
Scope: what changed for Ink (chain ID 57073) since the repo's last commit (2026-10-22), what is worth surfacing in J-AIO's Learn content, and what to change in chain config or UX.
Method: official Ink docs and docs Git history, status page API, Ink explorer v2 API, direct JSON-RPC probes from this machine, dexscreener and GeckoTerminal, Google News RSS headlines (press search), and page source of the official Ink site. `web_search` was unavailable in this session (provider returned HTTP 401). X posts were not machine-readable (login wall, 905-byte shell). Anything taken from X was seen only through press or site quotes and is labeled as such.
Legend: [CONFIRMED] official doc, live read, or directly fetched press page. [REPORTED] press or third-party only, single source. [COMMUNITY] on-chain or social signal, not an official statement. [UNCONFIRMED] could not verify.

## 0. TL;DR: verdict and top changes

1. The Ink chain config in `src/chains.js` line 14 is still valid. Chain ID, explorer, WETH and both existing RPCs check out live. No URL is broken.
2. Add `https://rpc-qnd.inkonchain.com` (QuickNode, Ink's documented secondary) and optionally `https://rpc-ten.inkonchain.com` (Tenderly public) as failover. Keep `https://ink.drpc.org`. `rpc-qnd` was the fastest responder from this machine.
3. WETH has NOT changed. WETH9 at `0x4200000000000000000000000000000000000006` answers `WETH`, 18 decimals, "Wrapped Ether", and is deployed. There is no conduit tracked for Ink, so leave `conduit` unset. Multicall3 is live at the canonical address; it is undocumented on Ink's pages and worth adding as a documented convenience.
4. The biggest UX news: Circle's EURC and native CCTP are on Ink since early December 2026. The public paymaster allows gas reimbursement in USDC, USDT0 or USDG for ERC-4337 smart accounts. Both are reasons to surface stablecoin networks in Learn, but native mints still pay gas in ETH.
5. Ecosystem meta has moved from "Ink is just Nado/Tydro" to a visible 404 / token-NFT economy: Otomate.fun's 404 Launchpad (1,000 NFTs auto-created per token), WIRED, QUOTRONS, Primordia, 404 Machine, Ink Brokers and fee-sharing ERC-6551 "brokers". Learn should explain these mechanics in plain words, not hype prices.
6. Token: official FAQ still says no token or airdrop info. Press on 17 December 2026 said Ink targets a Q1 2027 token launch and a public sale. Treat as [REPORTED], not as fact and not as a TGE date to print.
7. Builder support changed: Ink Spark, Forge, Echo and InkWorks are closed to new applications and there is no open grants program (docs updated 2026-12-04). Open: ecosystem listing, co-marketing, 15-minute Office Hours. A "do not write to grants" note belongs in developer guidance.
8. Testnet faucet page now lists the new Ink Foundation PoW faucet first, then Alchemy, Optimism Superchain, QuickNode and Tenderly (commit 2026-12-15).

## 1. Network basics and live verification

### 1.1 Official endpoints (docs, fetched 2026-12-29 WIB)

Source: <https://docs.inkonchain.com/general/network-information> and <https://docs.inkonchain.com/tools/rpc>. Docs site copyright says 2026. RPC page was last changed in the docs repo on 2026-09-28/30 (subblocks added), so it predates the repo's 2026-10-22 commit, but was live-checked today.

| Field | Ink mainnet | Ink Sepolia |
| --- | --- | --- |
| Chain ID | 57073 (0xdef1) | 763373 (0xba5ed) |
| Gas token | ETH, 18 decimals | ETH |
| Primary HTTPS RPC | `https://rpc-gel.inkonchain.com` (Gelato) | `https://rpc-gel-sepolia.inkonchain.com` |
| Secondary HTTPS RPC | `https://rpc-qnd.inkonchain.com` (QuickNode) | `https://rpc-qnd-sepolia.inkonchain.com` |
| Tenderly public HTTPS | `https://rpc-ten.inkonchain.com` | `https://rpc-ten-sepolia.inkonchain.com` |
| dRPC public HTTPS | `https://ink.drpc.org` | `https://ink-sepolia.drpc.org` |
| WSS | `wss://rpc-gel.inkonchain.com`, `wss://ws-gel.inkonchain.com`, `wss://rpc-qnd.inkonchain.com`, `wss://ink.drpc.org` per docs | Sepolia equivalents per docs |
| Subblocks stream | `wss://subblocks.inkonchain.com/ws` | `wss://subblocks-sepolia.inkonchain.com/ws` |
| Explorer | `https://explorer.inkonchain.com` (Blockscout) | `https://explorer-sepolia.inkonchain.com` |
| Testnet faucet | none | `https://faucet.inkfnd.com/` first listing |

Notes: Ink is an OP Stack Layer 2 in the Superchain, originally incubated by Kraken. The docs now say "built by the team that brought you Kraken" rather than "by Kraken" (docs commit 2026-12-04, "describe Ink as built by the team that brought you Kraken"). Site footer is (c) 2024-2026 Payward, Inc. The site no longer lists Kraken itself as a first-class bridge destination in the docs bridge list; it lists Across, Brid.gg, Bungee, Gelato, Rhino.fi, Reservoir, Superbridge and the Sepolia bridge, with Across and other fast bridges bypassing the L1 settlement wait ([docs bridges](https://docs.inkonchain.com/tools/bridges)). Do not tell users there is one official bridge; the canonical Superbridge entry point is `https://superbridge.app` and the docs state there is no Ink-hosted bridge portal.

### 1.2 Live JSON-RPC results (this machine, 2026-12-29 05:2x WIB)

All calls sent directly from the Windows host with PowerShell `Invoke-RestMethod` POST JSON-RPC 2.0. No API keys used.

| Endpoint | Result |
| --- | --- |
| `https://rpc-gel.inkonchain.com` | HTTP 200 on POST. `eth_chainId` = 0xdef1 (57073), `eth_blockNumber` advanced, WETH reads OK, latency ~2.1 s first call |
| `https://rpc-qnd.inkonchain.com` | HTTP 200. 57073, WETH reads OK, fastest (~0.5 to 0.7 s) |
| `https://rpc-ten.inkonchain.com` | HTTP 200. 57073, WETH reads OK (~0.7 s) |
| `https://ink.drpc.org` | HTTP 200. 57073, WETH reads OK (~0.5 s) |
| `https://ink.rpc.thirdweb.com` | HTTP 200, chain ID 57073. Not in Ink docs; optional backup, not recommended as default |
| `https://ink-mainnet.g.alchemy.com/v2/demo` | HTTP 429 Too Many Requests (public demo key). The `ink-mainnet` Alchemy slug is documented by Ink; a real key is needed. Not tested with a key |
| `https://rpc-gel-sepolia.inkonchain.com` | HTTP 200, chain ID 763373 (0xba5ed) |
| `https://ink-sepolia.drpc.org` | not separately probed; documented in Ink RPC page |

Issue seen: a plain HTTPS GET to any of these RPC URLs (including the existing `rpc-gel`) returns 405 Method Not Allowed. That is expected; JSON-RPC requires POST with `Content-Type: application/json`. A GET probe is not a valid health check for these endpoints. J-AIO's `rpc.probe` uses ethers `getNetwork()` (POST) so it is correct.

Latest observed head during checks: block 65000050 at 2026-12-28 22:54:21 UTC from `rpc-qnd`, gasUsed 3.1M of 30M limit on sampled block, base fee 1,315,961 wei, priority fee 1,000,000 wei. `eth_gasPrice` returned 2,310,101 wei and `eth_maxPriorityFeePerGas` 1,000,000 wei at block 65000005. Explorer stats: average block time 1,000 ms, ETH price $1,563.88, TVL null, total addresses 14,793,455, total transactions 450,820,538 (snapshot 2026-12-28 ~22:30 UTC). These numbers move; do not hard-code.

### 1.3 WETH, OP Stack contracts, Multicall and conduit

WETH9 address `0x4200000000000000000000000000000000000006` (from [official contracts page](https://docs.inkonchain.com/useful-information/contracts), predeterministic OP Stack address):

- `eth_getCode` returns 5,730 hex chars (2,865 bytes), prefix `0x608060405260043610`, on `rpc-gel`, `ink.drpc.org`, and checked on `rpc-qnd`. Contract is deployed, not an EOA. [CONFIRMED]
- `eth_call` `symbol()` = `0x...57455448` -> "WETH". [CONFIRMED]
- `decimals()` = `0x...12` -> 18. [CONFIRMED]
- `name()` returns "Wrapped Ether" (ABI string at offsets; `0x...0d57726170706564204574686572`). [CONFIRMED]
- `totalSupply()` returned `0x...1ca667b9f3b7e308717` = 8,452,514,698,015,717,912,184 wei raw on 2026-12-29 05:54 WIB (8.45M WETH). Explorer token endpoint reported 54k holders, change per second. [CONFIRMED]
- No change to the `chains.js` WETH literal was found. Keep `0x4200000000000000000000000000000000000006`.

Other contract checks performed on `rpc-qnd` with `eth_getCode` (2026-12-29):

| Contract | Address | Status |
| --- | --- | --- |
| L2ToL1MessagePasser | `0x4200000000000000000000000000000000000016` | code present (4,118 bytes) |
| L2StandardBridge | `0x4200000000000000000000000000000000000010` | code present (4,118 bytes proxy) |
| GasPriceOracle | `0x420000000000000000000000000000000000000F` | code present |
| Multicall3 (canonical) | `0xcA11bde05977b3631167028862bE2a173976CA11` | code present (7,616 bytes), explorer search labels it "Multicall3" [CONFIRMED, undocumented by Ink] |
| Conduit lookup | Robinhood's conduit address as a negative control `0x963f00d3ff000064ffcba824b800c0000000c300` | code exists on Ink, but it is only a control address carries deployed code on Ink too, but it was only a negative control and is NOT an Ink conduit [CONFIRMED not usable as an Ink conduit] |
| Ink Brokers token (site-published) | `0x1b18889ca21a0de73a8541b12ef2bcdd3d6a24ef` | code present (3,876 bytes) |
| WIRED token (dexscreener) | `0xc7d264d906b488ef6660005af5450c979f58006c` | code present (1,586 bytes) |

Conduit: J-AIO only sets `conduit` for Robinhood (line 6). No Ink conduit is listed in Ink docs or site data. Leave `conduit` unset for Ink. Do not reuse the Robinhood conduit just because the bytecode is deployed.

### 1.4 Gas, fees, finality and sequencer facts

- Fee model: OP Stack L2 execution fee + L1 data/security fee (docs [transaction fees](https://docs.inkonchain.com/build/transaction-fees)). Both paid in ETH. Explorer gas widget showing "0.01 gwei" is a rough display; live RPC base fee was about 0.0013 gwei on sampled blocks. Do not hard-code gas price.
- Recent spec change, Sept 2026 docs: "Subblocks" (formerly Flashblocks) are sent roughly every 200 ms as WebSocket pre-confirmations, before a full block is sealed. Docs warn a streamed pre-confirmation is sequencer trust, not protocol finality, can be revoked, and streamed `state_root`/`block_hash` are zero. Use only for UX spinners; never for "mint succeeded" final state. RPC with `pending` tag support is needed to read pre-confirmed state via `eth_call`. [CONFIRMED: <https://docs.inkonchain.com/tools/rpc>]
- Sealing cadence: sampled blocks are 1 s apart (explorer `average_block_time: 1000`). [CONFIRMED]
- Finality and withdrawal timing: standard OP Stack 7-day challenge window applies for canonical L1 finalization; docs did not contain a specific "7 days" text on the pages fetched, so treat "7 days" as OP Stack background, not as a new Ink-specific fact. Sample block miner is `0x4200000000000000000000000000000000000011` represented as the SequencerFeeVault proxy; that address maps to the op-stack-0x4200000000000000000000000000000000000011 proxy target in Blockscout, its presence is consistent with the OP Stack sequencer setup. L1 contracts listed per docs: OptimismPortal `0x5d66c1782664115999c47c9fa5cd031f495d3e4f`, DelayedWETHPermissionedGame `0x14773a8040ff22e3dcbb0c83ec8e33be7d920d38` (permissioned fault proofs; not proven public). [CONFIRMED from docs]
- Status page (official): `https://status.inkonchain.com` loads and says "All Systems Operational". `status.inkonchain.com/api/v2/incidents.json` returned only three historical incidents: 2026-06-02 to 2026-06-05 "INK Blockchain degraded performance" (minor, resolved 2026-06-05 09:35 UTC, block production), 2025-01-07 delays (resolved in 2 minutes), 2024-10-01 placeholder. No incident dated November or December 2026. Component "Mainnet" reads operational. [CONFIRMED, but note Statuspage's component timestamps looked stale, 2025-01-07, so it is not a strong monitoring source either way]
- No mainnet upgrade announcement was found in Ink docs repository commits between 2026-10-22 and 2026-12-28 (recent commits are dependency bumps, faucet listing, builder-program trim, wording, and a 404 fix). I could not inspect X or the Ink blog domain (does not resolve), so "no upgrade since Oct 2026" is "none found in official docs or press".

## 2. Ink ecosystem, Ink token, NFTs and agent-fi

### 2.1 INK token / TGE / airdrop status

- Official position: Ink FAQ ([docs.inkonchain.com/faq](https://docs.inkonchain.com/faq), last edited 2025-04-14 in GitHub) says "There is no information to share at this moment regarding any token from Ink" and "no information to share at this moment regarding any airdrop", and warns third-party posts on X may be misinformation. [CONFIRMED, though the FAQ text is old]
- The docs' Ink Builder Program pages say office hours explicitly exclude "Token topics such as tokenomics, listings or incentive negotiations". [CONFIRMED]
- Press: The Defiant headline, 2026-12-17, "Ink Targets Q1 2027 Token Launch, Plans Public Sale" (Google News RSS; thedefiant.io returned HTTP 403 to direct fetch, so only headline and date verified). YouHodler recap 2026-12-23 "Bitcoin's $141K Winner, Ink's Token Launch Plans, and Circle's $300M Deal" in the same feed. [REPORTED]
- Consequence for J-AIO Learn and UI: do not print "INK TGE" as a scheduled event date. If a status row is shown, use "INK token: no officially announced date; press reports Q1 2027 with a public sale (unconfirmed by Ink)". Never add "buy INK pre-sale" links. [Recommendation]
- Older 2025 headlines (CoinDesk 2025-06-18, Decrypt, Kraken blog 2025-07-24) confirm an INK token concept was announced long ago; they do not establish a 2026 launch. Mark as history.

### 2.2 Launchpads, NFTs and token-NFT ("404") mechanics

Official Ink homepage fetched 2026-12-29 (HTML rendered, TEXT and JSON data). The apps directory is an ecosystem listing, not an endorsement; the page itself says "Not endorsed by Ink. Not investment advice" for its token and NFT widgets.

- **Otomate.fun / 404 Launchpad** (official site `https://www.otomate.fun/`, confirmed live content): "Launch a token and its 1,000-NFT collection is created automatically. NFT holders earn a share of the trading fees." Flow: add one image, name, ticker, pair with crypto or an xStock, AI proposes three looks, launch creates token and collection together; each NFT is painted when minted. Site claims "tokens launched 228", "rewards claimed by NFT holders 2,603", "traded $1.1M+", "Awarded an Ink Spark Grant" (these are project's own counters, not audited). A featured "404 Machine" collection: "Every token pays 404 Machine holders up to 0.5% of each trade", tiers Genesis x52.41, Relic x17.31, Mutation x3.75, Signal x1-3. Also "Each NFT is painted when it is minted" means art delivery is dynamic, which J-AIO's metadata reader must tolerate (JS/metadata at mint time rather than fixed static art).
- **OpenSea is the visible secondary market for Ink NFTs.** Official Ink homepage NFT widget (`https://inkonchain.com/api/ink-nfts`) returns 23 trending collections, all linked to `opensea.io/collection/<slug>`. OpenSea v2 chains endpoint includes `{ chain: "ink", name: "Ink", symbol: "ETH", block_explorer: "Ink Explorer" }`; direct OpenSea collection pages resolve (e.g. `wiredonink`, `quotrons404`, `primordiaink`, `404-machine`). [CONFIRMED]
- Snapshot of official widget values (USD, not financial advice; move every minute; captured 2026-12-29 WIB): Templars of the Storm floor $1,867.15, QUOTRONS $3,891.59, THINKERS_ $404.58, WIRED $10,729.52, PRTSCN $109.13, Primordia $171.30, SpamBurglars $89.84, Octocore $70.96, THE 404 MACHINE $56.05, KRAK HEADS $82.75, Rekt Ink $51.39, INK Rock $54.50, InkySquad $84.08; small floor entries include Haunted Laundry (<$10), Squbit, LeadLoop, Kage, Squink, Dogfers, INKIES, Ink Hornet, Boinkerage, Boi. [COMMUNITY MARKET DATA, from official widget]
- OpenSea HTML title floors (ETH) same session: WIRED 6.89 ETH, QUOTRONS 2.499 ETH, Primordia 0.11 ETH, THE 404 MACHINE 0.036 ETH, Templars 1.199 ETH. Those titles can lag or be cached.
- OpenSea meta descriptions seen: QUOTRONS: "4,444 machines that carried stock prices through history. One token is one terminal. Burn the token to hardwire it: the screen lights up and it prints its assigned reward stock." Primordia: "2,500 living worlds on Ink. Each NFT is a fully on-chain simulation of life: a seed pod lands, two humanoids step out..." [CONFIRMED from page meta]
- WIRED: dexscreener token endpoint for `0xC7d264d906B488ef6660005af5450c979F58006c`: primary pair is Uniswap v4 on Ink vs WETH, price $8,601.24, FDV $8.59M, 24 h volume $240,364, liquidity $323,782, pool created 2026-10-12 22:38:12 UTC. GeckoTerminal pool `0x63a8a790...e0094bce` reported $9,606 price and FDV $1.998M, volume $140,827 at the same time; another WIRED/USDC pool exists and was created 2026-12-27. **Data sources disagree on FDV by 4x, so if J-AIO shows token stats it must state the source and timestamp.** dexscreener is the more conservative quote here, but neither is official.
- Other live venue pages: `https://www.sentry.trading/` is a JS app (not parseable beyond title); `https://hookit.fun` and `https://inkquests.xyz`, `https://inkypump.com/ink`, `https://boi.market/`. Hookit's own landing text lists modules Quotrons, LPs, xStocks, NFT Strategy, AI Agent, Custom, Leverage, DN404; launches show paired-with-HKT or ETH, anti-snipe, auto-burn, fee 1-4%. This is Hookit's own marketing. [COMMUNITY]
- Ink Brokers (`https://inkbrokers.com/`): "4,444 brokers that hold their own accounts" built on ERC-6551; tiers T0 Intern 2,755 seats to T4 Partner 89 seats; rarity-ranked; activation needed to earn; site states contracts are unaudited until an audit is published and "nothing on this page is financial advice". Token on site `0x1B18889ca21A0dE73a8541B12ef2bcdD3d6a24ef` (code verified). The site also lists a separate `$INKBRKR` token on market (dexscreener `0x98b91c973472EE3b1405C3E00299C69405761a08`, tiny FDV around $5K); do not confuse the two. [COMMUNITY]
- Others worth mentioning in Learn: Nado (perp CLOB DEX), Tydro (Aave-powered lending), xStocks (tokenized stocks on Ink), InkQuests (XP quests), INS (.ink names), BOI (NFTs that "mine xStocks"), InkDCA, OmniHub and Sweep NFT launchers, InkySwap/InkyPump (pump.fun-style). The homepage listing is the best single map; names are not all verified by independent audit.
- Trading venues: Uniswap lists Ink (`https://app.uniswap.org/swap?chain=ink`) across v2/v3/v4; Ink homepage lists Uniswap, Curve, InkySwap, Hookit, Sentry Launchpad. GeckoTerminal network slug is `ink` (`/api/v2/networks/ink/...`), dexscreener chainId `ink`.

### 2.3 xStocks / RWA / stablecoins / DeFi

- Circle: 2026-12-04 Circle company blog "Now Available: EURC, plus expanded CCTP and Bridge Kit support on Ink" as indexed by Google News (circle.com blocked by local TLS interception; title and date from RSS only). Crypto Briefing, The Paypers and Blockonomi also published 2026-12-03/07 "Circle brings EURC and CCTP support to Kraken's Ink" (headlines via RSS only). [REPORTED]. Paymaster docs on Ink itself list stablecoin reimbursement tokens USDC, USDT0, USDG with addresses (see section 3.2), which is official confirmation that stablecoins are on Ink. Those doc pages list Ink copyright 2026 and are currently published. Do not list Circle issuer addresses not verified here; the guarded canonical addresses below are from Ink's own docs.
- xStocks: Kraken/Payward news after October 2026: 2026-11-11 "Payward adds 200 tokenized UK and European equities to xStocks offering" (The Block/FinTech Global headlines), 2026-12-17/19 "xStocks brings 88 Hong Kong-listed stocks onchain through Kraken" (CoinGaPe headline: Tencent and Xiaomi), 2026-12-17 Payward launches xPO equity tokenization (BigGo Finance/Coinfomania). [REPORTED, regional expansions not each verified on Ink chain; xStocks featured by Ink homepage as on Ink].
- Kraken Onchain Borrow 2026-12-14/15: USDC loans against BTC collateral, 6.5% advertised, issued by Tydro/DeFi (CoinMarketCap/Crypto Briefing). This is a Kraken product involving Ink Tydro; [REPORTED], check whether available in your jurisdiction before describing as Ink-native UX.
- Uniswap volume: Crypto Briefing 2026-12-24 (fetched): Ink volume grew 22x in a year, all-time total $500M on Uniswap; source is a Uniswap X post. [REPORTED via press]
- Official Ink homepage stable labels: Nado perps, Tydro lending, xStocks tokenized stocks/ETFs. Learn can say Ink pitches itself "DeFi on Superchain by Kraken team" with perps/lending and tokenized equities as its flagship apps.

### 2.4 AI agents and "agent era" on Ink

- Ophis (homepage listing) describes itself as "intent-based, MEV-protected DEX aggregator built for the agent era". [COMMUNITY marketing]
- Hookit homepage navigation includes "MCP server", "Agent API", "Agents", "AI agents", "Agent API hookit-mcp on npm". Verified only as nav text from page source; I did not install or call the MCP server. [COMMUNITY, reported on site]
- An "Agent Pass" on OpenSea or Hookit was mentioned in earlier internal notes; direct fetch failed here. Treat [UNCONFIRMED]. Do not put "Hookit Agent Pass is live" in Learn without rechecking.
- Paymaster docs: Ink Paymaster SDK `@hellomoon/ink-paymaster` v0.3.0+ and viem v2.55.18+ / below v3, with EntryPoint v0.7 and v0.8/EIP-7702. This is the concrete "agent/account abstraction" infrastructure a mint suite could exploit later. [CONFIRMED docs, not tested here]

## 3. Builders, incentives and infrastructure relevant to a minting suite

### 3.1 Programs

- Ink Builder Program page last changed 2026-12-04 ([GitHub commit "docs: shrink Ink Builder Program to Overview and Office Hours"](https://github.com/inkonchain/docs/commit?path=src/pages/ink-builder-program/overview.mdx), and same date "docs: stop advertising grants in the homepage Builder Program banner"). Current content: Spark, Forge, Echo and InkWorks accelerator **closed to new applications**; Ink **does not currently run an open grants program**. Still open to any live project on Ink: ecosystem map listing (Tally form `https://tally.so/r/rDB4yM`), promotion/co-marketing and a Kraken Pro DEX listing request via same form, Office Hours 15-minute sessions (`https://tally.so/r/lbRVDW`, triage within 72 hours). Docs say office hours explicitly do not cover grants, token topics, legal advice, fundraising or investor intros. [CONFIRMED]
- Manufacturer's note: Otomate.fun's site still advertises "Awarded an Ink Spark Grant", which is consistent with Spark being an earlier closed cohort, not a currently open program. Do not publish "apply to Spark grant". Site claims are the project's own; they were not verified on-chain. [CONFIRMED as marketing text; claim unverified]
- No Ink hackathon with open dates was found in Nov-Dec 2026 press. Earlier Ink-hosted hack/accelerator history (Spark/Forge/Echo/InkWorks) is now closed. [As of this research date]
- Faucets (content file commit 2026-12-15): (1) Ink Foundation faucet `https://faucet.inkfnd.com/` 0.0001 Ink Sepolia ETH, no account, browser PoW ~4 minutes, has agent instructions at `/agent-instructions`; (2) Alchemy faucet `https://www.alchemy.com/faucets/ink-sepolia` every 24 hours; (3) Optimism Superchain faucet 0.10 test ETH per day; (4) QuickNode `https://faucet.quicknode.com/ink` every 12 hours; (5) Tenderly unlimited Virtual TestNets (not real chain funds). [CONFIRMED official content]
- Note for Learn: testnet chain is Ink Sepolia ID 763373, not the old 763374. Mainnet RPC is not testnet.

### 3.2 Infrastructure a mint suite could use

- RPC providers listed by Ink docs: Alchemy, Gelato, QuickNode, Tenderly, dRPC, Uniblock, BoltRPC (newer, mainnet only). Public endpoints in section 1.1.
- Indexers ([docs tools/indexers](https://docs.inkonchain.com/tools/indexers)): Goldsky (Mainnet + Sepolia; Subgraphs and Mirror), Alchemy subgraphs (Mainnet; API key), Envio HyperIndex/HyperSync (Mainnet). Explorer Blockscout offers a v2 HTTP API at `https://explorer.inkonchain.com/api/v2/*` (verified live: `/stats`, `/tokens/{address}`, `/main-page/blocks`, `/search?q=`); legacy Etherscan-style `/api?module=block&action=eth_block_number` responded 200. GET `/api/v2/status` returned 400 in this probe, so do not rely on it; `/api/v2/stats` worked. [CONFIRMED by probe]
- Extra explorers docs list: Codex Scan `https://scan.codex.io/ink` (added 2026-10-29, i.e. after the repo's last commit date but a minor addition), OKX Explorer `https://web3.okx.com/explorer/inkchain`, Routescan `https://57073.routescan.io/`, Tenderly Developer Explorer. J-AIO's `explorer` only stores the Blockscout base URL; other explorers are unverified for API needs.
- Oracles ([docs tools/oracles](https://docs.inkonchain.com/tools/oracles), last content change 2026-09-10 per git but live today): API3 (190+ feeds, market.api3.org/ink), Chainlink Data Feeds (Mainnet + Sepolia), eOracle, Pyth, Redstone, SEDA, Chaos Oracles. For any USD price guard J-AIO adds, pick a documented feed source per chain; do not hard-code a price. [CONFIRMED listing, not each feed tested]
- Interop: LayerZero and Wormhole supported Mainnet + Sepolia. Circle CCTP now also on Ink per Dec 2026 press.
- Paymaster (docs, live 2026-12-29): Ink public paymaster lets ERC-4337 smart accounts pay gas while reimbursing in USDC (default), USDT0 or USDG; v0.7 EntryPoint `0x0000000071727De22E5E9d8BAf0edAc6f37da032`, v0.8/EIP-7702 EntryPoint `0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108`; quote version 2 for v0.7, 4 for v0.8; v0.8 currently accepts USDC only. Canonical reimbursement tokens (six decimals each): USDC `0x2D270e6886d130D724215A266106e6832161EAEd`, USD0/USDT0 `0x0200C29006150606B650577BBE7B6248F58470c1`, USDG `0xe343167631d89B6Ffc58B88d6b7fB0228795491D`. The ERC-20 never becomes the protocol gas token; users still pay native ETH without it. J-AIO's EOA mint engine does not use this; it matters only if smart-account mints are added. [CONFIRMED docs, not executed]
- Indexer caution: dexscreener's `chainId` is lowercase `ink`; GeckoTerminal uses network `ink`. `https://api.geckoterminal.com/api/v2/networks/ink/dexes` returned 200. [CONFIRMED]

## 4. Concrete recommendations for J-AIO chain config, UX and Learn

### 4.1 Config edits to consider (no app source changed in this research)

`src/chains.js` line 14 currently:
`ink: { id: 57073, name: 'Ink', symbol: 'ETH', explorer: 'https://explorer.inkonchain.com', alchemy: 'ink-mainnet', osSlug: 'ink', weth: '0x4200...0006', rpcs: ['https://rpc-gel.inkonchain.com', 'https://ink.drpc.org'] }`

- P1: append `https://rpc-qnd.inkonchain.com` first among public fallbacks, keep `rpc-gel` and `ink.drpc.org`; optional `https://rpc-ten.inkonchain.com` as third/fourth. All four passed chain-ID and WETH read tests today. Reordering should be based on uptime/latency measurement inside J-AIO's own `rpc.probe`, not just this one-shot test.
- P1: keep `weth` and `explorer` unchanged. No conduit key for Ink.
- P2: optional `multicall3: '0xcA11bde05977b3631167028862bE2a173976CA11'` (verify usage in J-AIO before adding; deployed and callable in principle, not exercised here). Not in Ink docs.
- P2: optional `explorerApi: 'https://explorer.inkonchain.com/api/v2'` if the app later adds Ink holdings/PnL read helpers. J-AIO's `nftview` and `nftops` are built around OpenSea (`osSlug: 'ink'` exists on both chains; OpenSea public chain list includes Ink today). Blockscout v2 is a better free read fallback for holdings and contract metadata than assuming Etherscan API V2 works for Ink. Not verified with J-AIO code in this research.
- P2: record `paymaster: false` or leave absent; document ERC-4337 only as future path, not as suite feature.
- P3: testnet preset if needed: id 763373, explorer `https://explorer-sepolia.inkonchain.com`, WETH address same `0x4200...0006` per OP Stack predeploys and docs predeterminism; not live-verified on Sepolia in this pass, mark unreviewed. Faucet `https://faucet.inkfnd.com/`.

### 4.2 UX facts to surface on the Ink chain card or tooltip

- "Gas: native ETH only. L1 data fee included; balance must cover it." (CONFIRMED docs)
- "Fast blocks: ~1 s; subblocks ~200 ms are optimistic pre-confirmations, not final. Wait for receipt/block inclusion before treating an NFT as minted." (CONFIRMED docs)
- "Bridging in: Superbridge (canonical), Across/Bungee etc. for faster routes; bridging out via canonical OP Stack takes challenge period." Do not promise instant canonical withdrawal.
- "Minting elsewhere: launchpads on Ink are third-party, verify contract address on explorer; NFT markets mostly OpenSea." (Ecosystem listing disclaimers)
- Optional price/network status: ETH native, $1.5-1.6k range at check time. Do not show as investment advice.
- Warn about name collisions: many tokens named after ecosystems (meme coins), and third-party INK-tickers may not be the token from Ink. Official FAQ says no token details. J-AIO should display full contract address before any mint or trade, consistent with its existing security posture.

### 4.3 Learn article / onboarding content (facts to write, with confidence)

1. "Ink in one minute": OP Stack L2 in Superchain built by the team behind Kraken, chain ID 57073, 1 s blocks, gas in ETH, Blockscout explorer, native Superbridge. [CONFIRMED]
2. "What changed late 2026": subblocks stream docs (Sept); Codex Scan (Oct 29); Ink Foundation testnet faucet (Dec 15); builder program trimmed, grants closed (Dec 4); Circle EURC + CCTP on Ink (Dec 4, press); Uniswap volume milestone (Dec 24, press/Uniswap post); builder directory now includes agent tooling (Ophis, Hookit MCP). [CONFIRMED or REPORTED per tag]
3. "Ink ecosystem map for minters": DeFi Nado/Tydro/Uniswap, xStocks/RWA, launchpads Hookit/Sentry/Otomate/InkyPump, NFT markets OpenSea/BOI/Sweep, agent rails Ophis/Hookit. [CONFIRMED as listings; each app is third-party]
4. "404 and token-NFT mechanics explained": a 404 project pairs a fungible token and an NFT collection; holders burn tokens to mint NFTs and receive a share of trading fees; Otomate says one image and ticker creates a token plus 1,000 auto-generated NFTs. Risks: fee claims are project promises, many tokens are volatile, art is generated at mint, and floor data varies by source. [CONFIRMED mechanics from Otomate site and QUOTRONS OpenSea description]
5. "INK token: don't trust clickbait": official FAQ says no details; press reports Q1 2027 target and public sale. [CONFIRMED official silence, REPORTED press]
6. "Ink builder help": no open grants; submit ecosystem listing/co-marketing via Tally, book office hours; faucet for Sepolia. [CONFIRMED]
7. "Stablecoins and smart accounts": USDC/USDT0/USDG exist on Ink; public Paymaster needs an ERC-4337 account and SDK; J-AIO's plain-wallet mint flow does not use it. [CONFIRMED docs]

## 5. Gotchas, contradictions and open items

- **Data disagreement on token valuation**: same WIRED token quotes differed 4x on FDV between dexscreener and GeckoTerminal at the same moment. If Learn shows "top tokens", show source + timestamp and link to pools, not a single "market cap".
- **Press vs official on INK token**: The Defiant (Dec 17) reports launch target Q1 2027 while Ink FAQ still disclaims any info. It is possible official site is simply not updated (last FAQ edit 2025-04-14). Do not resolve the contradiction by asserting an airdrop.
- **Status page is weak**: its incident history shows no Nov-Dec 2026 incident, but components timestamps are stale. Absence of listed outages is not proof of zero outages; live RPC health probes are the better signal.
- **rpc-gel responded slowly** (2.1 s cold) vs `rpc-qnd` 0.5 s. One-shot numbers only. Some hosted RPC endpoints returned body-less HTTP 400 when given badly URL-encoded JSON in a first probe; properly formed JSON body worked for `eth_call` and `eth_getCode` on all four public endpoints. This was a probe formatting mistake, not an RPC outage.
- **What I could not verify**: Ink blog domain (`blog.inkonchain.com`) does not resolve; X/@inkonchain timeline not readable; The Defiant and Circle blocked direct reads by 403/TLS interception; The Block/CoinGaPe/Blockonomi items were headlines only; `scan.codex.io/ink` and Routescan/OKX not probed for APIs; `rpc-qnd`/`rpc-ten` uptime/SLA not measured over time; conduit discovery was negative; paymaster and multicall contract calls were not executed; ERC-404-like mechanics at contract bytecode level not audited.
- **Names to be careful with**: "Ink Brokers" (`$INKBRKR` on market, token `0x98b9...`) vs the ERC-6551 collection address published on inkbrokers.com `0x1b18...`; "Ink" the L2 vs third-party tokens called INK; "MIM"/"HOOKIT"/"WIRED" are third-party tokens, not issuer-verified here.
- **Numbers snapshot**: block 65,000,050 at 22:54 UTC Dec 28; ETH $1,563.88; fees in ~0.0013 gwei range. Will age within minutes/hours.

## Sources (all accessed 2026-12-29 WIB unless stated; dates = publication or last commit)

- Ink docs home: <https://docs.inkonchain.com/> (site copyright 2026)
- Ink network info: <https://docs.inkonchain.com/general/network-information> (GitHub last edited 2024-12-17; raw source rechecked today)
- Ink RPC page: <https://docs.inkonchain.com/tools/rpc> (subblocks added 2026-09-28/30; source committed 2026-09-30)
- Ink block explorers: <https://docs.inkonchain.com/tools/block-explorers> (Codex Scan commit 2026-10-29)
- Ink contracts: <https://docs.inkonchain.com/useful-information/contracts> and raw <https://raw.githubusercontent.com/inkonchain/docs/main/src/pages/useful-information/contracts.mdx>
- Ink transaction fees: <https://docs.inkonchain.com/build/transaction-fees>
- Ink Paymaster overview, payment tokens, prepaid: <https://docs.inkonchain.com/build/paymaster-integration>, <https://docs.inkonchain.com/build/paymaster-integration/payment-tokens>, <https://docs.inkonchain.com/build/paymaster-integration/prepaid>
- Ink FAQ: <https://docs.inkonchain.com/faq> (last GitHub edit 2025-04-14)
- Ink Builder Program overview and Office Hours: <https://docs.inkonchain.com/ink-builder-program/overview>, <https://docs.inkonchain.com/ink-builder-program/office-hours>; raw <https://raw.githubusercontent.com/inkonchain/docs/main/src/pages/ink-builder-program/overview.mdx> (commit 2026-12-04)
- Ink faucet content: <https://raw.githubusercontent.com/inkonchain/docs/main/src/content/shared/faucets-content.mdx> (commit 2026-12-15, PR #762)
- Ink bridges: <https://docs.inkonchain.com/tools/bridges>
- Ink indexers: <https://docs.inkonchain.com/tools/indexers>; oracles <https://docs.inkonchain.com/tools/oracles>; crosschain <https://docs.inkonchain.com/tools/crosschain>
- Ink docs commit history (API): <https://api.github.com/repos/inkonchain/docs/commits>
- Ink status page and incidents: <https://status.inkonchain.com>, <https://status.inkonchain.com/api/v2/incidents.json>, <https://status.inkonchain.com/api/v2/components.json>
- Ink homepage live text/listing: <https://inkonchain.com/>; API widgets <https://inkonchain.com/api/ink-tokens>, <https://inkonchain.com/api/ink-nfts> (retrieved 2026-12-29)
- Ink explorer v2 endpoints: <https://explorer.inkonchain.com/api/v2/stats>, <https://explorer.inkonchain.com/api/v2/tokens/0x4200000000000000000000000000000000000006>, <https://explorer.inkonchain.com/api/v2/main-page/blocks>
- Live JSON-RPC: POST to `https://rpc-gel.inkonchain.com`, `https://rpc-qnd.inkonchain.com`, `https://rpc-ten.inkonchain.com`, `https://ink.drpc.org` (eth_chainId, eth_blockNumber, eth_getCode, eth_call, eth_gasPrice, eth_getBlockByNumber)
- Otomate.fun: <https://www.otomate.fun/> (live page 2026-12-20 snapshot date not shown; fetched today)
- OpenSea collection pages: <https://opensea.io/collection/wiredonink>, <https://opensea.io/collection/quotrons404>, <https://opensea.io/collection/primordiaink>, <https://opensea.io/collection/404-machine>; OpenSea chains endpoint <https://api.opensea.io/api/v2/chains>
- Ink Brokers: <https://inkbrokers.com/>
- Hookit: <https://www.hookit.fun/>; Sentry <https://www.sentry.trading/>; InkyPump <https://inkypump.com/ink>; BOI <https://boi.market/>
- GeckoTerminal Ink WIRED pool: <https://www.geckoterminal.com/ink/pools/0x63a8a790907aa6e9e956c843a671f4221fe9c39ad383bd5690909ddfe0094bce>; API <https://api.geckoterminal.com/api/v2/networks/ink/pools/0x63a8a790907aa6e9e956c843a671f4221fe9c39ad383bd5690909ddfe0094bce>
- dexscreener: <https://api.dexscreener.com/latest/dex/tokens/0xC7d264d906B488ef6660005af5450c979F58006c>, <https://api.dexscreener.com/latest/dex/search?q=QUOTRONS>
- Crypto Briefing, 2026-12-24: <https://cryptobriefing.com/uniswap-ink-volume-22x-500-million/> ("Uniswap says Ink trading volume grew 22x in a year, hitting $500 million all time", fetched)
- The Defiant, 2026-12-17: <https://thedefiant.io/news/blockchains/ink-targets-q1-2027-token-launch-plans-public-sale> (headline/date via Google News RSS; page 403)
- Circle blog, 2026-12-04: "Now Available: EURC, plus expanded CCTP and Bridge Kit support on Ink" via Google News RSS entry linking circle.com; press echoes 2026-12-03/07 from Crypto Briefing, The Paypers, Blockonomi headlines via RSS
- Google News RSS queries used (2026-12-29): Ink chain Kraken, Ink token Q1 2027, xStocks Ink, Kraken Ink NFT launchpad, Ink hackathon: <https://news.google.com/rss/search?q=Ink%20chain%20Kraken>
- J-AIO local facts inspected (read only): `src/chains.js` line 14 (Ink config), `src/rpc.js` probe and URL resolution pattern, `src/launchpads.js` OpenSea/Zora/Scatter detection, `src/nftview.js` osSlug requirement

---

## J-AIO action list

| Priority | Change | Evidence |
| --- | --- | --- |
| P0 | Keep Ink chainId 57073, WETH `0x4200000000000000000000000000000000000006`, explorer `https://explorer.inkonchain.com`; no conduit for Ink | Live `eth_chainId` = 0xdef1, WETH `eth_getCode` + symbol/decimals/name on four RPCs; Ink docs contracts page; docs no conduit listing |
| P1 | Add `https://rpc-qnd.inkonchain.com` (and optionally `https://rpc-ten.inkonchain.com`) to Ink RPC fallbacks, keep primary Gelato and dRPC | rpc-qnd 0.55 s, rpc-ten 0.71 s vs rpc-gel 2.19 s cold (2026-12-29), all returned valid WETH reads; docs network-information and tools/rpc |
| P1 | Surface gas in native ETH only; mention L1 data fee; do not show ERC-20 paymaster tokens as gas for EOA mints | Ink docs transaction-fees and paymaster integration ("ERC-20 token never becomes Ink's protocol gas token") |
| P1 | Mint confirmation UX: treat subblock/pre-confirmation as optimistic only; mark success after receipt/block inclusion | Ink docs tools/rpc subblocks warning (about 200 ms stream, revocable, zero roots/hashes); 1 s block cadence measured |
| P1 | Learn card: INK token status = "no official date announced; press reports Q1 2027 target + public sale"; no airdrop claims or presale links | Ink FAQ "no information"; The Defiant headline 2026-12-17 [REPORTED]; no official token doc/contract |
| P1 | Learn card: builder programs Spark/Forge/Echo/InkWorks closed, no open grants; link Tally ecosystem listing and Office Hours instead; faucet = faucet.inkfnd.com | Ink docs builder-program overview (commit 2026-12-04); faucets-content.mdx (commit 2026-12-15) |
| P2 | Ink Learn article: explain Otomate 404 mechanics (1 image -> token + 1,000 NFTs; burn token to mint NFT + fee share) and list OpenSea as main NFT market | otomate.fun live text; OpenSea collection descriptions and ink API widget; OpenSea `/api/v2/chains` ink entry |
| P2 | Token stats in Learn/UI must cite source + timestamp; dexscreener and GeckoTerminal WIRED FDV differed $8.59M vs $1.998M at same time | Dexscreener token endpoint vs GeckoTerminal pool API, 2026-12-29; also title ETH floors vs USD widget |
| P2 | Optional: add `multicall3: 0xca11bde05977b3631167028862be2a173976ca11` after checking J-AIO use; code present per `eth_getCode` and Blockscout search, not in Ink docs | live eth_getCode at rpc-qnd 2026-12-29; explorer search result "Multicall3"; docs contracts has no multicall entry |
| P2 | Optional: Blockscout v2 API `https://explorer.inkonchain.com/api/v2` for Ink holdings/metadata reads; do not rely on `/api/v2/status` | `/stats` and `/tokens/...` 200; `/api/v2/status` 400; OpenSea `osSlug` 'ink' is accepted in chains list but plan for key limits |
| P3 | Mention xStocks/RWA, Nado/Tydro, xStocks regional expansion (UK/EU/US/HK press) only as context labeled press; do not hard-code volumes | Ink homepage listings; Google News RSS headlines Nov-Dec 2026, e.g. The Block 2026-11-11, CoinGaPe 2026-12-19; Crypto Briefing 2026-12-24 |
| P3 | Do not build paymaster/agent-API features on speculation; if added later, use @hellomoon/ink-paymaster v0.3.0+ with EntryPoint v0.7/v0.8 rules | Ink docs paymaster pages; Hookit MCP is self-listed only, not tested |
| P3 | Re-run RPC/WETH/explorer checks periodically (status page is stale and blog/X inaccessible from this machine) | status.inkonchain.com API components updated Jan 2025; incidents API no Nov-Dec 2026 entry; live probes in section 1.2 |
