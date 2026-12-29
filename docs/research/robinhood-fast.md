# Robinhood Chain (4663) rapid fact-check for J-AIO
Date: 2026-12-29 (Jakarta), probes 06:07-06:12 WIB = 23:07-23:12 UTC Dec 28. Method: direct JSON-RPC, DefiLlama, registry JSON, RSS.
Legend: [LIVE] probed on-chain/API; [PRESS] RSS title or fetched article; [BLOCKED] not verified.

## 1. Verified network facts (live, 2026-12-28 23:11 UTC)

| Item | Result | Evidence |
|---|---|---|
| chainId | 4663 (0x1237) on both working RPCs | [LIVE] eth_chainId |
| drpc | https://robinhood.drpc.org answers; block 148680461; gasPrice 0.020008 gwei (20008000 wei); web3_clientVersion "Geth/v10.0.0/drpc"; net_version 4663 | [LIVE] |
| thirdweb | https://4663.rpc.thirdweb.com answers; block 148680470; gasPrice 0.02003 gwei (20030000 wei); client "thirdweb/1.0" | [LIVE] |
| official RPC | https://rpc.mainnet.chain.robinhood.com FAILS TLS hostname verify; DNS CNAME to internetbaik.telkomsel.com (ISP interstitial cert). Same interception for robinhood.com, docs.robinhood.com, chain.robinhood.com | [LIVE] local DNS/TLS, likely ISP-specific, retest elsewhere |
| failover RPCs | https://robinhood-rpc.publicnode.com (block 148683942, ~281 ms) and https://robinhood.api.pocket.network (148683949, ~744 ms) answered eth_blockNumber | [LIVE] registry list in ethereum-lists/chains |
| Block cadence | newest block timestamp 1 s before read; base fee ~0.020004 gwei; recent 5 blocks gasUsedRatio = 1.0 in feeHistory sampling | [LIVE] eth_getBlockByNumber, eth_feeHistory |
| Priority fee | eth_maxPriorityFeePerGas = 0 on drpc; feeHistory reward 0 for 25/50/75 pct | [LIVE] |
| ETH price | DefiLlama coins API: ETH = 1559.75 USD (timestamp 1798499410) | [LIVE] proxy for cost math |
| WETH 0x0bd7d308f8e1639fab988df18a8011f41eacad73 | has code; symbol WETH; name WETH; decimals 18; totalSupply raw hex 0x6c812988e5444518f43 (~1.999e23) | [LIVE] both RPCs agree |
| USDG 0x5fc5360d0400a0fd4f2af552add042d716f1d168 | has code (EIP-1167 minimal proxy); symbol USDG; name "Global Dollar"; decimals 6 | [LIVE] both RPCs agree |
| conduit 0x963f00d3ff000064ffcba824b800c0000000c300 | has code, 3190 bytes, identical on both RPCs | [LIVE] |
| Explorer | https://robinhoodchain.blockscout.com loads (HTTP 200, title "Robinhood Chain blockchain explorer - View Robinhood Chain stats"); /api/v2/* returns 403 to script UA | [LIVE] |
| Registry metadata | eip155-4663.json: nativeCurrency Ether/ETH/18, shortName robinhoodchain, status active, parent L2 eip155-1; listed explorers: blockscout, hoodscan.co, stonkscan.io, scan.codex.io/robinhood, explorer.hoodini.sh; bridge link portal.arbitrum.io/bridge?destinationChain=robinhood-chain | [LIVE] ethereum-lists/chains raw JSON |

Cost: 21,000 gas x 0.020008 gwei = 420,168 wei = 0.00000042 ETH = ~USD 0.00066 at ETH 1559.75. A normal token or NFT
mint costs fractions of a cent in L1 fees. Corrections vs the brief: none of the supplied values is wrong. Add publicnode
and pocket as failover; the official host is unreachable on this ISP.

## 2. Architecture and mainnet status

- [PRESS, consistent across sources] Mainnet launched July 1, 2026 (Robinhood newsroom post and The Block,
  CoinDesk coverage same day) with 24/7 tokenized stocks, Lighter perps and planned agentic trading.
  Decrypt (Nov 24 article body) says the chain runs on Arbitrum technology. Direct Arbitrum Orbit confirmation
  from Arbitrum docs was NOT fetched (docs.arbitrum.io returned 404). Treat "Arbitrum Orbit stack" as reported.
- [LIVE, DefiLlama] chainId 4663, gasTokenGeckoId ethereum, TVL 1,018,249,314 USD at 2026-12-29 ~06:08 WIB.
  On the same snapshot it sits just below Arbitrum (1.097B) and above Monad (625M). [PRESS] Over $1B early Nov
  (official recap 2026-11-04), $946M Dec 17 (Crypto Briefing); headlines only.
- [PRESS] Dec 23 (Memeburn): free gas ends Dec 31; gas bill under a penny (official page not fetched). Action:
  after Dec 31 expect users to need ETH on 4663; do not hardcode zero-fee assumptions.
- [LIVE] DefiLlama protocol list tags 365 entries with the chain (CEX included; not a clean count): Morpho Blue,
  Steakhouse Financial, Spark Savings, Uniswap V2/V3/V4, PancakeSwap, Lista Lending, Ekubo, Metric V1, Axiom,
  Ramses CL V2, Mellow. Live chain TVL: https://api.llama.fi/v2/chains (name "Robinhood Chain", chainId 4663).

## 3. News timeline, Nov-Dec 2026 (all [PRESS], Headline+RSS unless noted)

- Nov 02: FOBO launchpad clears Coinsult audit reportedly with no critical or medium findings (Crypto Briefing).
- Nov 08: Funtico retires TICO, launches PLAYR token (eGamers). AMBCrypto: memecoins took over the stock venue.
- Nov 19: Lighter lists an Anthropic-linked token on Robinhood Chain (The Defiant). Nov 23: first actively
  managed ETF stock token (Crypto News). Nov 24: Byrrgis exits beta with chain support; Decrypt Pons explainer.
- Dec 01: Robinhood adds Alpaca in-kind stock-token redemptions for qualified market makers (The Defiant,
  TradingView, TokenPost). Pons V3 launches without bonding curves and locks Uniswap V4 liquidity immediately.
- Dec 03: Morpho Midnight goes live with fixed-rate lending (Crypto Briefing); Dec 08 headline: lending TVL above
  $600M (The Crypto Times). DefiLlama snapshot confirms Morpho is active on the chain.
- Dec 06: Minerva brings a post-quantum proof-of-work chain to the ecosystem (Crypto Briefing).
- Dec 10: Robinhood lists PONS, a token launched on its own chain, for in-app trading without a separate wallet
  (The Defiant, Cryptonomist, Bitcoin Foundation). First major CEX-to-app attention on a chain launchpad token.
- Dec 11: Uniswap adds seven Robinhood stock tokens to protocol and apps (Crypto Briefing). Dec 13: Uniswap v4
  fee overhaul for hooked pools and five more chains (Yahoo headline).
- Dec 16: BeInCrypto "Robinhood Chain briefly stops producing blocks. What happened?" (block production
  pause; details 403). Same day MetaMask adds swaps for 250+ Robinhood stock tokens via Arcus.
- Dec 17: PNUT moves to Robinhood Chain after Binance exit (Cryptonews.net). Dec 20-23: stock-paired
  memecoins push DEX volume to records; a BigGo item claims $1.89B daily DEX volume (headline only, unverified).
- Dec 23: Decrypt and Phantom launch "The Trenches" memecoin room; Robinhood Memecoin prices page.
- Dec 24: FinanceFeeds recycles the Sept 27-28 rug-pull story: 53 token launches linked to one group, at least
  $18.43M extracted (original: The Block, BeInCrypto). Not new activity; still the key risk story.
- Dec 28: Robinhood "This Year in Crypto: 2026" recap (robinhood.com RSS). Off-chain: WSJ (Nov 30) says January
  weekend stock/ETF trading runs on Nasdaq pipes, not this chain.

## 4. NFT, mint and launchpad ecosystem

- NFT coverage is thin. Google News RSS searches for "Robinhood Chain" NFT, mint, collectibles, PFP surfaced no
  credible primary NFT collection or marketplace in Nov-Dec. One social clip jokes about "Exit Liquidity Society"
  as a chain NFT (NewsBreak, Dec 25); unverified. Conduit has code; canonical status unproven.
- Launch rail is memecoin launchpads. Decrypt (Nov 24, body read): Pons is non-custodial. Fixed supply 1B, no pre-allocation.
  fixed-supply 1B tokens, creator gets no pre-allocation. V1: one tx deploys token + Uniswap V3 pool paired
  with WETH, liquidity locked, launch costs 0.0005 ETH, 1% trading fee, graduates around 4.2 ETH paired,
  fees 70% creator / 30% protocol. V2: bonding curve, auto-graduates to locked Uniswap V4 pool, options
  priced in ETH or approved assets including tokenized stocks, decaying 99% snipe tax over 5 s. Pons went
  live within days of mainnet; Noxa stopped new launches July 11. PONS listed on Kraken (Sept) and Coinbase
  (Oct); Nov DefiLlama fees ~$5.6M in 30 days vs Pools.trade ~$115k. V1 and V2 both still live.
- Other named rails: Pools.trade (Uniswap Labs launch product, fee 0.25%), FOBO (audit item), LONG / long.xyz
  (stock-paired memecoins, MEXC explainers), Bankr custom launchpad tools (Nov 25), Hookr.fun (aggregator).
- Wallets: MetaMask swaps via Arcus, Suited Ape Society AI wallet (Dec 24 PR), Robinhood in-app PONS listing;
  Blockscout is the explorer, not Etherscan.

## 5. Operator implications for J-AIO

1. Config is correct as given: chain 4663, native ETH 18, WETH 18, USDG 6, Blockscout explorer. No contract edits.
2. RPC order: drpc first (fastest here), thirdweb second, then publicnode/pocket as extra failover. Never ship
   the official host as sole primary; on this ISP it fails TLS. Add a 3-4 s per-call timeout and health check.
3. Fee model: EIP-1559, base fee ~0.02 gwei, priority fee 0. Use latest baseFee * 2 as maxFee and 0 or tiny tip,
   or simply eth_gasPrice. 21k gas is about USD 0.00066; after the reported free-gas end (Dec 31) wallets still
   need native ETH for gas even when paying in USDG.
4. Decimals: USDG 6, WETH 18; do not mix raw amounts.
5. Positioning: RWA and tokenized-stock venue plus memecoin launchpad economy, not NFT-native so far. A mint
   should borrow chain-neutral primitives (WETH or USDG pricing, Uniswap V4 hooks, locked pool in same tx).
6. Risk copy: rug-pull allegations (53 launches, $18.43M), snipe tax, Dec 16 pause. Show verification status.
7. Re-verify free-gas end, block-pause details and Orbit wording before publishing; official pages blocked here.

## 6. Sources with dates

- LIVE RPC: https://robinhood.drpc.org, https://4663.rpc.thirdweb.com, https://robinhood-rpc.publicnode.com,
  https://robinhood.api.pocket.network (queried 2026-12-28 23:11 UTC)
- https://api.llama.fi/v2/chains and https://api.llama.fi/protocols (snapshot 2026-12-29 06:08 WIB)
- https://raw.githubusercontent.com/ethereum-lists/chains/master/_data/chains/eip155-4663.json; explorer homepage loads, API 403
- Robinhood newsroom RSS: 2026-12-28 "This Year in Crypto: 2026"; 2026-07-01 mainnet launch "Accelerates Global
  Expansion with Robinhood Chain Mainnet, Stock Tokens, Agentic Trading and New Suite of DeFi Products" (not fetched)
- The Block 2026-07-01 "Robinhood Chain goes live on mainnet alongside 24/7 tokenized stocks..."; CoinDesk same day
  "Robinhood rolls out public blockchain..." (RSS titles)
- Decrypt, 2026-11-24, https://decrypt.co/resources/what-is-pons-the-robinhood-chain-meme-coin-launchpad-explained
  (fetched and read: launch mechanics, fees, V1/V2, PONS listings, Arbitrum technology)
- BeInCrypto 2026-12-16 "Robinhood Chain Briefly Stops Producing Blocks. What Happened?" (page 403); Crypto Briefing
  2026-12-17 $946M TVL; Memeburn 2026-12-02 and 2026-12-23 (Nasdaq pipes, free gas ends Dec 31); FinanceFeeds
  2026-12-24 rug-pull rehash; The Block 2026-09-27 original $18.4M story; all RSS titles.
- The Defiant 2026-12-01 in-kind Alpaca route; Crypto Briefing 2026-12-03 Morpho Midnight; The Defiant 2026-12-10
  "Robinhood Lists PONS, a Token Launched on Its Own Chain"; Crypto Briefing 2026-12-16 MetaMask swaps via Arcus;
  BigGo Finance 2026-12-20 $1.89B DEX volume (unverified); all RSS titles.
- Google News RSS: https://news.google.com/rss/search?q=%22Robinhood+Chain%22+when:30d&hl=en-US&gl=US&ceid=US:en
  plus NFT/launchpad/mainnet/TVL variants; web_search tool returned HTTP 401 on every call.

Not verified: official docs wording, block-pause duration, Orbit stack first-party, L2BEAT (404 guessed slug),
Blockscout contract detail (403). Nothing here should be quoted as official policy.
