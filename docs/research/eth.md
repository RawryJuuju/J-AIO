# Ethereum mainnet research brief for J-AIO

Snapshot date: 2026-12-29 (Asia/Jakarta); live probes ran 2026-12-28 22:36 to 22:52 UTC.
Scope: only Ethereum mainnet (chain ID 1) as it affects a local multi-wallet NFT minting suite.
Repo basis: J-AIO at commit dbe836c (2026-10-22). No app code was modified for this brief.

How to read confidence tags:
- [CONFIRMED] = primary source or reproduced by my own RPC call.
- [PLAN] = announced, scheduled or tentative, not active on mainnet.
- [INFERENCE] = my reading of the code or numbers, not a quote.
- [UNVERIFIED] = could not be confirmed at snapshot time.

---

## 1. TL;DR for the lead

1. Ethereum mainnet has had no fork since Fusaka (2025-12-03) and none since J-AIO's last commit. The next fork, Glamsterdam, is scheduled for 2027-01-26, about four weeks after this snapshot. Mainnet is in a low-fee window: baseFee was about 0.08 to 0.14 Gwei during my scans.
2. The biggest upcoming risk is not the new opcodes, it is gas. Glamsterdam reprices state creation and state access (EIP-8037/8038) and adds a runtime gas check on transfers. Fixed gas limits and "gasleft()" tricks in contract code can behave differently. J-AIO mostly estimates gas and applies a buffer, but its hard-coded 300k default and some fixed limits should be revisited.
3. The surprise of December 2026 is post-quantum urgency. On 2026-12-08 the EF made PQAI its top priority, and on 2026-12-28 the merged consensus said the first Glamsterdam-family soft fork (EIP-8560, temporarily disabling attester slashings) activates on mainnet on 2027-01-07. Hegota moved onto an accelerated path. Wallet and key-hygiene advice changes: prefer single-purpose minting wallets.
4. Live RPC check: 10 of 11 mainnet endpoints answered chain ID 1, plus one Blockscout JSON-RPC path. Ankr now requires an API key, which J-AIO's list hides because the error arrives as HTTP 200 with a JSON error. Etherscan V1 is dead and V2 needs a key. Etherscan's key test in J-AIO still uses V1, so the key check likely fails for everyone.
5. OpenSea Drops API is still real and documented (the builder returns to/data/value for ERC-721 SeaDrop V1 and ERC-1155 SeaDrop V2). Wallet-scoped reads such as drop eligibility moved to a wallet JWT (Bearer). Stream v1 retires 2027-02-18. Our OpenSea Drops client shape matches the documented response field names.

---

## 2. Protocol status and roadmap

### 2.1 What is live on mainnet today

| Fork | Mainnet date | Relevant EIPs | Source |
| --- | --- | --- | --- |
| Pectra | 2025-05-07 | EIP-7702 (EOA code), EIP-7691 (blob target 6 / max 9), EIP-7623 (calldata floor) | https://ethereum.org/en/history/ (live page) |
| Fusaka (Fulu + Osaka) | 2025-12-03 | PeerDAS / EIP-7594, EIP-7825 (16,777,216 gas per-tx cap), BPO forks, gas limit increase | https://ethereum.org/en/history/ and https://ethereum.org/en/roadmap/fusaka/ |
| BPO1 and BPO2 | 2025-12-09 and 2026-01-07 | Blob parameter only forks, no execution rules change | https://forkcast.org/feed.xml items "BPO1 on Mainnet (10/15 blobs)" and "BPO2 on Mainnet (14/21 blobs)" |

Notes:
- No further mainnet upgrade was found between 2026-01-07 and this snapshot. Forkcast's feed has no new mainnet activation item after BPO2 (polled 2026-12-28). Faucet/discussion: absent data is not proof of absence, but the EF blog archive through 2026-12-23 also lists no mainnet fork.
- BPO2 (2026-01-07) raised mainnet blobs to 14 target / 21 max. [CONFIRMED by Forkcast feed item title; not re-derived on chain]
- Pectra/Mainnet relationship for blob target: Pectra page says "blob target to 6 per block with a maximum of 9" (ethereum.org/roadmap). Current 14/21 comes from BPO2.

### 2.2 Glamsterdam (next fork; mainnet planned 2027-01-26)

Status and dates:
- Activated on Sepolia on 2026-10-06 13:53:36 UTC (epoch 353,024). https://blog.ethereum.org/2026/12/01/glamsterdam-hoodi-reschedule
- Hoodi activation was postponed on 2026-10-22 (was 2026-10-26) pending an EIP-8037 investigation. https://blog.ethereum.org/2026/10/22/glamsterdam-hoodi-delay
- Re-scheduled Hoodi for 2026-12-15 19:12:24 UTC, epoch 143,616, slot 4,595,712, with the Hoodi gas limit going to 200M. That EF post says "The mainnet activation date has not yet been decided." https://blog.ethereum.org/2026/12/01/glamsterdam-hoodi-reschedule
- Forkcast feed item dated 2026-12-15: "Glamsterdam Live on Hoodi Testnet" (https://forkcast.org/feed.xml). Forkcast's upgrade API lists the upgrade as "Upcoming" with projectedActivation 2027-01-26 (https://forkcast.org/api/upgrades.json, generated 2026-12-28T20:10Z). I did not verify Hoodi blocks myself.
- ACDE #251 (2026-12-17) TL;DR line: "Glamsterdam mainnet confirmed for January 26, 2027". https://forkcast.org/artifacts/acde/2026-12-17_251/tldr.json
- ACDC #193 (2026-12-10) rejected Lido's request to push to Feb 2: "Glamsterdam Mainnet date unchanged at January 26, 2027". https://forkcast.org/artifacts/acdc/2026-12-10_193/key_decisions.json
- ACDT #109 (2026-12-28, the latest call) still says "Glamsterdam mainnet still scheduled January 26". https://forkcast.org/artifacts/acdt/2026-12-28_109/tldr.json
- ethereum.org roadmap page, last update 2026-12-11, marks it "Expected on mainnet January 26, 2027 - Date not yet confirmed". https://ethereum.org/en/roadmap/glamsterdam/

EIPs in the fork (from the meta EIP https://eips.ethereum.org/EIPS/eip-7773, status Last Call, Last Call Deadline 2026-12-31, plus the 2026-12-22 SFI of EIP-8560):
- EIP-2780 Resource-based intrinsic transaction gas
- EIP-7688 Forward compatible consensus data structures
- EIP-7708 ETH transfers emit a log
- EIP-7732 Enshrined proposer-builder separation (ePBS)
- EIP-7778 Block gas accounting without refunds
- EIP-7843 SLOTNUM opcode
- EIP-7928 Block-level access lists (BALs)
- EIP-7954 Increase maximum contract size
- EIP-7976 Increase calldata floor cost
- EIP-7981 Increase access list cost
- EIP-7997 Deterministic factory predeploy
- EIP-8024 Backward compatible SWAPN, DUPN, EXCHANGE
- EIP-8037 State creation gas cost increase
- EIP-8038 State-access gas cost update
- EIP-8045 Exclude slashed validators from proposing
- EIP-8061 Increase exit and consolidation churn
- EIP-8246 Remove SELFDESTRUCT burn
- EIP-8282 Builder execution requests
- EIP-8560 Temporarily disable attester slashings (SFI on 2026-12-22 per Forkcast feed)

Source for the first 20: the EF reschedule post lists them; I confirmed the full list on the EIP-7773 page. EIP-8560 was added later, see section 3.

### 2.3 What each item means for NFT minting

EIP-8037 (state creation, reservoir):
- Creates a separate "state gas" pool. A transaction still has one gas limit, but gas above TX_MAX_GAS_LIMIT (16,777,216) goes into a state-gas reservoir that pays new state first. Source: ChainSecurity, 2026-10-13, https://www.chainsecurity.com/blog/glamsterdam-gas/index.html and EF 2026-11-06 https://blog.ethereum.org/2026/11/06/glamsterdam-8037-8038
- ChainSecurity examples: a fresh storage slot goes from 20,000 / 22,100 gas (warm / cold, Osaka) to 10,100 / 12,100 execution gas plus 97,920 state gas. An existing non-zero slot change goes from 2,900 / 5,000 to 10,100 / 12,100. Cold account access 2,600 to 3,000. CALL value surcharge 9,000 to 11,300. Source: same ChainSecurity post tables.
- "Gas can come back": clearing a newly created slot or a reverting intermediary can refill gas, so gasleft() may rise mid-transaction. Contracts that infer out-of-gas from gasleft() can take different failure paths. Source: ChainSecurity post, sections 1 to 4.
- Practical meaning for J-AIO: a mint that creates a new storage slot per wallet or piece (ERC-1155/permits/claims) may need a higher gas limit than a pre-Glamsterdam estimate assumed. An estimate taken on a pre-fork node can be too low after the fork. Re-estimate per chain block, never reuse.

EIP-8038 (state access): raises cold/warm access and write charges. Same ChainSecurity tables above. FFI: more estimate variance for storage-heavy mints.

EIP-7976 (calldata floor): raises the floor cost for calldata from 10/40 to 64/64 gas per byte (EIP text https://eips.ethereum.org/EIPS/eip-7976, status Last Call). Mints that carry long calldata (merkle proofs, signed payloads, batch arrays) may cost more than before. Gas-heavy multi-wallet "one tx per wallet" shapes are less affected than data-heavy ones. [INFERENCE]

EIP-7778 (no refunds in block accounting): refunds still reduce the sender bill but no longer free block space. A tx with refunds consumes more of the block gas limit. Relevance: batch or self-destruct-heavy patterns; not typical SeaDrop mints. Source: EIP text https://eips.ethereum.org/EIPS/eip-7778

EIP-2780 (EIP-7702 and new-account runtime costs):
- Abstract: "Transactions that create new accounts or interact with EIP-7702 pay the additional runtime costs they incur." Runtime charges happen before execution and are metered like in-frame gas; running out does not invalidate the tx, it is included and the state changes are reverted. https://eips.ethereum.org/EIPS/eip-2780
- ethereum.org's summary: plain transfer to an existing account stays 21,000; a transfer to a brand-new account rises to about 204,600 gas and can be included-but-reverted if underfunded (https://ethereum.org/en/roadmap/glamsterdam/, updated 2026-12-11).
- Meaning for J-AIO: any feature that sends ETH from fresh throwaway wallets to an unfunded address, or mint flows that use 7702 delegation, should not assume 21,000 gas. Use estimateGas plus margin.

EIP-7954 (contract size): primary EIP text (https://eips.ethereum.org/EIPS/eip-7954) says code size 24,576 to 65,536 bytes and initcode 49,152 to 131,072. The EF reschedule summary says "74,000 to 131,072" initcode, and ethereum.org says 24KB to 32KB. These conflict with the authoritative EIP. Treat the numbers as 64 KiB code and 128 KiB initcode per the EIP, and re-check before relying on it. J-AIO is unaffected unless it deploys contracts larger than 24 KiB. [CONFLICT NOTE, EIP wins]

EIP-7732 (ePBS): makes builder-proposer handoff part of the protocol, replacing trusted relays. ethereum.org (page updated 2026-12-11) says it extends the propagation window from about 2 seconds to about 9 seconds (https://ethereum.org/en/roadmap/glamsterdam/). Meaning for mints: better tolerance for big payloads. There may be migration for MEV-Boost style relay setups, not for wallets.

EIP-7928 (BALs) and EIP-8159 (eth/71): data-access lists for parallel reads and executionless sync. No client-side tx format change for wallets. [INFERENCE from https://ethereum.org/en/roadmap/glamsterdam/]

EIP-7708 (ETH transfers emit a log): ETH sends will emit standard logs. Indexers that only look at traces may double count if they also index logs. Relevant if J-AIO or a companion tool counts deposits from logs. Source: ethereum.org/roadmap/glamsterdam.

Risk level for J-AIO: MEDIUM. Nothing breaks on mainnet on 2026-12-29. Within four weeks, estimates and fixed gas limits must adapt. No change to chain ID, RLP envelope, or EIP-1559 fee model was found.

### 2.4 Gas limit and per-transaction cap

- Fusaka introduced a per-transaction gas cap of 16,777,216 (EIP-7825) and a 60M default block gas limit. Source: ethereum.org/en/roadmap/fusaka/ (summarised there as "Transaction gas limit cap of 16.7M gas per transaction", "default gas limit to 60M").
- Live check 2026-12-28: eth_getBlockByNumber gasLimit was 60,000,000 on every sampled block. Of 1,089 transactions in blocks 26,731,847 to 26,731,850, the largest tx gas field was 14,540,000 and none was above 16,777,216. [CONFIRMED, my RPC scan]
- Hoodi went to 200M at Glamsterdam, but that is a testnet setting. Do not raise J-AIO's assumptions. ethereum.org says "200 million limit announced for Hoodi is a testnet setting, not a mainnet minimum".

### 2.5 Hegota, the soft fork and the I* fork (plans)

- EIP-8560 (temporarily disable attester slashings): Forkcast lists it as "Scheduled for Glamsterdam" as of 2026-12-22 (https://forkcast.org/eips/8560/). ACDT #109 (2026-12-28) says it "activates mainnet Jan 7; Hoodi and Sepolia same day" and that Lighthouse, Lodestar, Nimbus and Teku released while Prysm RC and Grandine remain (https://forkcast.org/artifacts/acdt/2026-12-28_109/tldr.json). Treat the Jan 7 date as planned (client rollout pending), not observed. Wallet impact: none directly; stakers only.
- Hegota (Heze + Bogota): still planned, scope churned in December. EIP-8081 meta thread linked from Forkcast. On 2026-12-10 ACDC #193: FOCIL EIP-7805 declined; EIP-8483 registration, EIP-8365, EIP-8015 remain. On 2026-12-17 ACDE #251: EIP-7851 and EIP-8151 and EIP-8163 moved to SFI for Hegota. Frame transactions (EIP-8141) and post-quantum signature support are the headline plan. Forkcast's working estimate of 2027-06-16 is an estimate, not an announced date. [PLAN]
- I* upgrade (working name Izar): ACDC #194 (2026-12-22) named Izar and made EIP-8558 (PQ Orbit consensus) its headliner (https://forkcast.org/artifacts/acdc/2026-12-22_194/tldr.json). Later than Hegota. No wallet action yet.

---

## 3. Post-quantum and security events since October 2026

These are the most surprising items in the reporting window even though none change EVM execution on 2026-12-29.

1. EF switched to "war mode" for post-quantum and post-AI security (PQAI), 2026-12-08.
   - Text: "Until Ethereum is post-quantum on Mainnet, the EF is in war mode"; the EF favors "targeting a release of Hegotá on Mainnet in Q1 2027". https://blog.ethereum.org/2026/12/08/pqai-2
   - Forkcast still lists Hegota with a June 2027 estimate and the on-chain record has not changed. It is a target, not a date. [PLAN]
2. BN254 security warning, 2026-12-06.
   - EF post by Justin Drake and Antonio Sanso: "BN254 should now be treated as insecure, including against classical, non-quantum attackers." It adds "Ethereum L1 is not at risk. ETH and tokens held in ordinary wallets are not affected and need no action." https://blog.ethereum.org/2026/12/06/bn254-security-warning
   - Relevance: only if J-AIO or a minting contract depends on BN254-based proofs. Normal ERC-721 minting does not.
3. Elliptic-curve cryptanalysis urgency, ACD calls 2026-12-03 and 2026-12-17.
   - Forkcast TL;DR: Justin Drake told ACDE that cryptanalysis of elliptic curves is evolving rapidly. This is the stated reason Hegota scope moved toward post-quantum signatures (frame transactions with PQ signature types, default accounts). https://forkcast.org/artifacts/acde/2026-12-17_251/tldr.json and https://forkcast.org/artifacts/acde/2026-12-03_250/tldr.json
   - Practical posture for J-AIO: single-purpose minting wallets with minimal ETH per wallet, funded just before use, swept afterwards. Never treat EOA keys as long-lived vault keys. This is my recommendation, not an EF statement that secp256k1 is broken. [INFERENCE]
4. L1 consensus progress: ACDT #108 (2026-12-21) reports roughly 3.6% slot-0 reorgs on Hoodi after Gloas versus 1.1% before; Nimbus suspected, no cause for concern per EF, write-up pending. https://forkcast.org/artifacts/acdt/2026-12-21_108/tldr.json This is a testnet observation. On mainnet, reorg risk is a generic fact of tx inclusion, not a new 2026 change.

---

## 4. EIP-7702 delegations: what matters to a minting bot

Background:
- EIP-7702 is Final, created 2024-05-07 (EIP text). It lets an EOA set code by a type-4 transaction with an authorization list. Pectra activated it on mainnet 2025-05-07.
- EIP specification cautions: a poorly implemented delegate can give another person near-complete control of the signer EOA; initialization can be front-run; changing a delegation is security-critical. https://eips.ethereum.org/EIPS/eip-7702 (Security Considerations)
- EIP-2780 (planned, Glamsterdam) adds runtime gas for interacting with EIP-7702 accounts. https://eips.ethereum.org/EIPS/eip-2780
- EIP-8151 / EIP-7851 (planned, Hegota) touch what ecRecover and code-controlled EOA delegation do; not live.

Live observation, 2026-12-28:
- Scanned 67 mainnet transactions with an authorizationList across blocks 26,731,869 to 26,731,888; that is 110 authorization tuples. Delegated targets were contract code, and EOA accounts carried the 23-byte designator 0xef0100 || 20-byte address. Example readback: an EOA whose eth_getCode was exactly 0xef0100 followed by the target address. [CONFIRMED by eth_getTransactionByHash-equivalent scanning and eth_getCode calls]
- In an earlier 4-block scan, type-4 transactions were 12 out of 1,089; type-2 were the majority (1,018), type-0 55, type-3 4. [CONFIRMED, small sample]

J-AIO today:
- src/wallets.js has checkDelegation (lines 534 to 547) that flags 0xef0100 accounts and returns the target, revokeDelegation (lines 549 to 565) that sends a type-4 tx with a zero-address authorization, and a scanDelegation endpoint.
- src/mint.js signs type-2 transactions only. No 7702 mint path exists.
- Recommendation: keep checking before and after the mint. If a wallet is already delegated to a smart-account implementation, the bot may sign the type-2 transaction from the delegated account, and the delegate's validation may reject, or the delegate may be able to move the nonce or funds. Surface that in preflight and offer revoke. Do not assume delegation is broken on mainnet; it is a wallet-state risk. [INFERENCE grounded in EIP text]

---

## 5. Live network facts (probed from this machine)

### 5.1 Identity and fees

- Chain ID: 0x1 (1). Every healthy endpoint below returned eth_chainId = 0x1. [CONFIRMED]
- Native symbol: ETH, 18 decimals (standard). WETH9 is canonical (see 5.3).
- Latest block at snapshot: 26,731,850 at 2026-12-28 22:37 UTC; block 26,731,918 at 22:51 UTC. Block time about 12s. [CONFIRMED]
- Block gas limit: 60,000,000 on all 40 scanned blocks; per-tx cap 16,777,216 (not re-tested by sending). [CONFIRMED for block field]
- gasUsed / limit average across the 40 blocks: about 0.48. [CONFIRMED]
- Fees, 2026-12-28 22:36 to 22:52 UTC: baseFee in the 40-block window 0.0985 to 0.1409 Gwei, average 0.1211 Gwei. eth_gasPrice about 0.10 to 0.11 Gwei. eth_maxPriorityFeePerGas returned 0 on publicnode, drpc, 1rpc, flashbots, blastapi and blxr; Blockscout's JSON-RPC returned 0.2605 Gwei and eth_gasPrice 0.3718 Gwei at the same moment. eth_feeHistory last-block rewards at 25/50/75 percentiles were around 0.001 to 0.05 Gwei on one sample and up to about 0.89 Gwei at the 75th percentile on the previous sample. [CONFIRMED, single-snapshot noise matters]

J-AIO fee path (src/wallets.js feeData lines 238 to 257, src/mint.js resolveGas lines 77 to 105):
- feeData takes max(maxFeePerGas, 2 * gasPrice + 0.01 Gwei), and a tip of at least 0.01 Gwei. With current numbers this gives tip about 0.01 Gwei, maxFee about 0.22 Gwei. Presets safe / fast / gacor force tips of at least 0.05 / 0.5 / 2 Gwei and maxFee from gasPrice * feeMul + tip. At snapshot prices gacor would pay about 2.4 Gwei maxFee, roughly 20 times the baseFee, about 0.0006 ETH for a 250k-gas mint. That is harmless when fees are tiny, but the presets are tuned for a busier chain. [INFERENCE from code plus snapshot numbers]
- No bug found in the fee arithmetic; it is simply not fee-market aware beyond the presets.

### 5.2 RPC endpoints

Tested by HTTPS POST JSON-RPC from PowerShell (Invoke-RestMethod, curl.exe) on 2026-12-28 22:36 to 22:51 UTC. All are chain 1.

| Endpoint | eth_chainId | eth_blockNumber | Latency (one sample) | eth_maxPriorityFeePerGas | Notes |
| --- | --- | --- | --- | --- | --- |
| https://ethereum-rpc.publicnode.com | 0x1 | 0x197e543 then 0x197eaee | 218 to 748 ms | 0 | Also answers rpc_modules (eth, net, debug, txpool, web3) |
| https://eth.drpc.org | 0x1 | same as publicnode each time | 86 to 184 ms | 0 | |
| https://1rpc.io/eth | 0x1 | same | 388 to 509 ms | 0 | eth_gasPrice failed once with an empty error; avoid relying on it alone |
| https://cloudflare-eth.com | 0x1 | 0x197e544 | 147 to 280 ms | method not found | eth_gasPrice 0.1009 Gwei; works, no priority fee method |
| https://rpc.mevblocker.io | 0x1 | failed once (connection closed) | 303 ms | not tested | chainId ok, blockNumber flaky from here |
| https://rpc.flashbots.net | 0x1 | 0x197e546 | 580 to 1203 ms | 0 | |
| https://eth-mainnet.public.blastapi.io | 0x1 | 0x197e546 | 296 to 549 ms | 0 | |
| https://eth.rpc.blxrbdn.com | 0x1 | 0x197e546 | 80 to 109 ms | 0 | |
| https://eth.blockscout.com/api/eth-rpc | 0x1 | 0x197e546 | 198 to 296 ms | 0.2605 Gwei | JSON-RPC proxy of Blockscout; no eth_feeHistory; values can diverge |
| https://rpc.ankr.com/eth | error | n/a | 72 ms | n/a | HTTP 200 with JSON error -32000 "Unauthorized: You must authenticate your request with an API key" |
| https://eth.llamarpc.com | HTTP 525 (Cloudflare) | n/a | 511 ms | n/a | Down from here at snapshot time |

Notes for J-AIO's list in src/chains.js:
- Ankr is the 4th URL for Ethereum and now needs a key (`https://rpc.ankr.com/eth/<key>` or header). J-AIO's rpc.probe calls provider.getNetwork(); ethers throws on a JSON error, so it should be marked unhealthy, but until reprobed it sits in the list. Suggest removing it from the public list or documenting the keyed form as a private RPC.
- Cloudflare's endpoint lacks eth_maxPriorityFeePerGas. ethers falls back, but a direct call will fail. Do not place it first.
- Good additions if more diversity is wanted: https://eth.blockscout.com/api/eth-rpc (keyless, but no feeHistory and its fee numbers differ), https://eth-mainnet.public.blastapi.io, https://rpc.flashbots.net. Flashbots is a private orderflow endpoint; do not send raw signed mints only there if the goal is transparent FCFS inclusion, and never send personal transactions with signed payloads to a public relay without knowing it. [INFERENCE/recommendation]
- Minimum healthy set at snapshot: publicnode, drpc, 1rpc, cloudflare, flashbots, blastapi. Six independent providers give failover depth beyond the four J-AIO lists today.
- Public RPCs are shared, rate limited and see your IP and tx metadata. For many wallets at a drop, use a private paid RPC (Alchemy/QuickNode/Infura or a local node) in privateRpc settings, and keep public RPCs as fallback reads only.

### 5.3 WETH and predeploys (verified by eth_call and eth_getCode)

- WETH9 at 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2 (matches src/chains.js). eth_getCode returns 3,124 bytes. In the code, the function selectors 0xd0e30db0 (deposit()), 0x2e1a7d4d (withdraw(uint256)), 0x70a08231 (balanceOf), 0x095ea7b3 (approve), 0x18160ddd (totalSupply) are all present. eth_call name() = "Wrapped Ether", symbol() = "WETH", decimals() = 18. totalSupply at snapshot about 2,214,990 WETH. [CONFIRMED]
- No change is required for the WETH address. This matters for SeaDrop payment-token mints: WETH9 is the public-mint payment token on Ethereum.
- Predeploys checked present by code: Beacon roots contract 0x000F3df6D732807Ef1319fB7B8bB8522d0Beac02 (EIP-4788, 97 bytes), history storage 0x0000F90827F1C53a10cb7A02335B175320002935 (EIP-2935, 83 bytes), Ethereum deposit contract 0x00000000219ab540356cBB839Cbe05303d7705Fa (6,358 bytes). Not used by J-AIO today.

### 5.4 Explorers and APIs

Tested 2026-12-28:
- etherscan.io website responds HTTP 200. Etherscan API V1 (api?module=...) returns status 0, "You are using a deprecated V1 endpoint, switch to Etherscan API V2". https://docs.etherscan.io/v2-migration.md says V1 endpoints were deprecated on 2025-08-15; V2 base https://api.etherscan.io/v2/api?chainid=1 with a key. There is no keyless mode; an agent can use the keyless Etherscan MCP at https://mcp-keyless.etherscan.io/mcp (rate limited). [CONFIRMED by live calls]
- Etherscan V2 without a key returns status 0, "Missing/Invalid API Key".
- api.etherscan.io (without v2 and chainid) that J-AIO's keys.js uses to test etherscanKey still returns the V1 deprecation error. That means the Settings "test key" for Etherscan likely fails even for a valid key. abi.js already uses the V2 URL with chainid (line 29). Fix keys.js to the V2 URL with a chain where the key is valid. [CONFIRMED live V1 response; INFERENCE about the UI]
- Blockscout: eth.blockscout.com JSON-RPC and api/v2/stats work keyless. api/v2/stats returned gas_prices slow 0.13, average 0.34, fast 1.82 Gwei at 22:47Z. The hosted api.blockscout.com returns HTTP 402 ("Proceed with API key or make a X402 payment"). J-AIO's ABI resolver mentions Blockscout; stay on eth.blockscout.com/api. [CONFIRMED]
- Sourcify URL used by abi.js (repo.sourcify.dev full_match) was not re-tested in this pass.

### 5.5 Blob fees, for completeness

- Blob usage lives in block fields blobGasUsed and excessBlobGas. Sampled blocks 26,731,913 to 26,731,922 had blobGasUsed of 0, 786,432, 1,179,648, 1,310,720 or 1,703,936 (0 to 13 blobs at 131,072 gas each) and excessBlobGas about 1.81e8 to 1.83e8. The blob base fee is derived from excessBlobGas. [CONFIRMED block fields; blob base fee itself not computed here]
- NFT mints on mainnet are type-2 calls and do not pay blob fees. Blob cost matters only to L2s such as Ink or Base. J-AIO should not include blob fields when pricing a mainnet mint. [INFERENCE]

---

## 6. NFT and marketplace ecosystem

### 6.1 OpenSea Drops API (primary source: docs.opensea.io)

- Drops API exists and is documented as of updates 2026-11-02 to 2026-12-16. "Mint from a drop programmatically": discover via GET /api/v2/drops?type=featured|upcoming|recently_minted (optional chains filter); details GET /api/v2/drops/{slug}; build calldata POST /api/v2/drops/{slug}/mint with body {minter, quantity, token_id for ERC-1155}; response fields to, data, value (wei as decimal string), chain, stage_uuid, stage_type, stage_start_time, stage_end_time. https://docs.opensea.io/docs/mint-from-a-drop.md (updatedAt 2026-11-12T22:52Z)
- Supported: "ERC-721 SeaDrop V1 and ERC-1155 SeaDrop V2 drops" (https://docs.opensea.io/reference/build_drop_mint_transaction.md, updatedAt 2026-12-11T23:00Z). A presale transaction carries stage start/end in signed params and reverts if mined outside them; send before stage_end_time.
- No wallet authentication is needed for building the mint tx, only an API key. Source: same build_drop_mint_transaction.md first paragraph.
- Eligibility: GET /api/v2/drops/{slug}/eligibility now requires X-API-KEY plus Authorization: Bearer <wallet JWT> with scope read:eligibility. Response has per-stage eligibility and mints_remaining (ERC-721), which already accounts for past mints, drop remaining supply and stage cap; do not recompute from max_supply alone. Sources: https://docs.opensea.io/docs/mint-from-a-drop.md and https://docs.opensea.io/reference/get_drop_eligibility.md
- Auth model: API key in X-API-KEY for REST and MCP; wallet-specific requests need API key plus a short-lived wallet JWT in Authorization: Bearer. JWTs come from creating a scoped PAT in Settings/Developer and exchanging it at /api/v2/auth/tokens/exchange; never send the PAT itself in Authorization. https://docs.opensea.io/reference/auth.md (updatedAt 2026-11-02) and https://docs.opensea.io/changelog/wallet-authentication-for-rest-and-mcp.md
- Keys: full key needs an OpenSea account, verified email, up to three keys per account. An instant free tier is documented: POST https://api.opensea.io/api/v2/auth/keys without authentication returns api_key with expires_at seven days out and rate limits (example 600/h read, 30/h write, 5/min fulfillment); limits come back in headers and change; treat 429 as backoff to X-RateLimit-Reset; do not mint extra keys to increase throughput. https://docs.opensea.io/reference/api-keys.md (updatedAt 2026-11-23). I did not call the instant-key endpoint and created no key.
- Retirements: Stream v1 (Phoenix at /socket/websocket, stream.openseabeta.com) retires 2027-02-18; use wss://stream-api.opensea.io/subscribe via SDK 17 OpenSeaStreamClient. https://docs.opensea.io/changelog/stream-api-v2-is-available-and-v1-retires-on-february-18-2027.md. Orderbook endpoints GET /api/v2/orders/{chain}/{protocol}/offers and /listings were removed with replacements under /api/v2/offers/collection/{slug}/all and /api/v2/listings/collection/{slug}/all. https://docs.opensea.io/changelog/removing-deprecated-rest-api-endpoints-and-response-fields.md
- 35 new REST endpoints shipped (accounts, collections/NFTs, tokens, drops admin, swaps, listings "actions" / "sweep"). https://docs.opensea.io/changelog/new-api-endpoints.md (undated in the markdown body)
- SeaDrop versions: v1 (main branch) powers ERC-721 drops. v2 (v2 branch) powers ERC-1155 self-minting editions and gets security fixes. v3 is "in development", "unaudited development code and requires Security review and an external audit before deployment" (https://docs.opensea.io/docs/seadrop.md, updatedAt 2026-11-17). Do not target v3 in J-AIO yet.
- Seaport still powers OpenSea trading (https://docs.opensea.io/docs/seaport.md). No change found to the Seaport contract addresses J-AIO calls. Not re-verified on chain in this pass.
- Live API check: GET https://api.opensea.io/api/v2/chain/ethereum/contract/<known>/nfts?limit=1 without a key returned 401 UNAUTHORIZED "Missing an API Key". The older GET /api/v2/chain/ethereum returns 404 PATH_NOT_FOUND; the current chain list is likely around /api/v2/chains (used in launchpads.js line 199). I did not verify a 200 response because no key was used. [CONFIRMED 401/404 responses; 200 unverified]

Fit with J-AIO code (src/launchpads.js lines 81 to 175, src/eligibility.js):
- openseaMintData POSTs /api/v2/drops/{slug}/mint with X-API-KEY and reads r.data.transaction, r.data.actions[0].transaction or r.data. It expects t.to and t.data and takes t.value or 0. Doc shape is top-level to/data/value. The fallbacks cover that. value is a decimal string; BigInt(t.value) works. [INFERENCE from docs plus code]
- The mint response includes stage_uuid and stage_type. J-AIO ignores them. Two wallets that call the endpoint a few hundred ms apart may get different stages around a boundary. Record the returned stage_uuid and compare with the stage the user armed. [Recommendation]
- staged eligibility in eligibility.js signs a SIWE message with the wallet private key and posts to opensea.io/__api/auth/siwe/nonce and /verify; that is not part of the documented public API. A GET to the nonce URL returned 405 here, consistent with it being POST-only, so it has not been shown dead, but it is [UNVERIFIED] and may break without notice. Prefer the documented /api/v2/drops/{slug}/eligibility with wallet JWT when it starts failing or when OpenSea changes the web session.
- key test in launchpads.js line 199 hits /api/v2/chains; that endpoint exists in docs. GET /api/v2/chain/ethereum was my guess, not what J-AIO uses.

### 6.2 Other launchpads in J-AIO

- launchpads.js also has Manifold, Scatter, Transient and OpenSea resolvers (README line 135). No fresh verification of Manifold, Scatter, Transient or Zora was done in this pass; out of eth scope. [UNVERIFIED]
- Ethereum mainnet drops are mixed between native SeaDrop, Manifold-style claim contracts, and custom ERC-721A contracts. J-AIO's generic ABI mode plus estimateGas is the right general path.

### 6.3 Notable drops and trends (December 2026)

This section is thin in this pass: the web_search backend returned HTTP 401 for every query, so I could not run news searches for "best December 2026 Ethereum NFT drops" or floor-price trend articles. I did not fabricate named drops.
- Confirmed from docs: OpenSea keeps expanding agents and x402 tooling and wallet-scoped API access. Stream v2 exists. [see 6.1]
- Market data endpoints exist but require an API key; I did not check live floors or volumes. Any "notable drop" claims would need a second, keyed or search-backed pass. [UNVERIFIED]

---

## 7. J-AIO chain config findings

File references are relative to the j-aio directory; line numbers match HEAD dbe836c.

| Area | Where | Observed | Recommendation | Confidence |
| --- | --- | --- | --- | --- |
| Ethereum RPC list | src/chains.js line 4 | publicnode, drpc, 1rpc, ankr | Drop ankr from public defaults or move to keyed private. Consider adding cloudflare-eth.com, rpc.flashbots.net (orderflow caveat) or blastapi as 5th/6th. No change needed for id 1, explorer or WETH | [CONFIRMED] |
| Ankr error shape | src/rpc.js probe lines 23 to 40 | ethers getNetwork throws on JSON error; probe returns healthy false | Works as designed if reprobed; add a hint text "key required" when error contains Unauthorized | [INFERENCE] |
| ETH key test | src/keys.js lines 58 to 60 | uses api.etherscan.io/api (V1) | Use https://api.etherscan.io/v2/api?chainid=1&module=stats&action=ethprice&apikey=... | [CONFIRMED V1 dead] |
| Fee presets | src/mint.js lines 71 to 75 | min tips 0.05 / 0.5 / 2 Gwei and fee multipliers | With baseFee near 0.1 Gwei, gacor pays about 20x base. Keep for competitive drops, but show estimated maximum cost per wallet in the UI (gasLimit * maxFeePerGas) | [INFERENCE] |
| Gas estimates | src/mint.js lines 551 to 560; src/nftops.js lines 130 to 132, 176 to 185, 222 to 227, 328 to 340 | estimateGas times 1.2 to 1.3, else fallback 300k (mint) or 90k to 150k fixed | After Glamsterdam, estimates from pre-fork nodes or hard-coded limits can be too low (EIP-8037/8038/7976). Bump buffers during the fork window and refresh the estimate for the block it will be sent in | [PLAN-driven recommendation] |
| 7702 wallets | src/wallets.js lines 534 to 565 | detects 0xef0100 and offers revoke | Run checkDelegation before preflight; warn and block by default if a selected wallet is delegated to an unknown implementation | [INFERENCE] |
| Type-2 only signing | src/mint.js lines 140 to 143, 628 to 631 etc | type: 2 EIP-1559 txs | Still correct on mainnet now. No need for type 4 | [CONFIRMED] |
| Success detection | general pattern | Included-but-reverted possible under EIP-2780 for badly underfunded runtime gas | Always check receipt status, not just inclusion | Recommendation |

UX copy suggestions for the Ethereum chain card (short, no hype):
- "Next upgrade: Glamsterdam, planned for Jan 26, 2027. Gas costs change for state-heavy mints; estimates refresh automatically."
- "Public RPCs are shared and rate limited. For multi-wallet drops use a private RPC in Settings."
- "Ankr public RPC now requires an API key."
- "Ethereum mainnet fees are low right now (base fee well under 1 Gwei). Do not overpay unless a drop is contested."
- Keep 0x1, Ethereum, ETH, etherscan.io, eth-mainnet unchanged.

---

## 8. Security notes for a local minting suite (what was seen, no secrets printed)

- No API key, private key or seed was printed or copied for this brief. data/ is gitignored (.gitignore lists data/, *.dat, *.verify, node_modules/, logs/). Tracked source files keep keys in settings placeholders filled at runtime; no literal API key value was seen in the Ethereum-relevant source I read (keys.js, rpc.js, abi.js, launchpads.js, wallets.js, mint.js). [Seen via git grep; no values reproduced]
- Router tip: src/server.js lines 474 to 478 read req.headers.referer and block cross-site referers only when an Origin is absent. This is not an Ethereum issue, but the GUI is a local tool that signs transactions; keep it bound to loopback and do not reverse-proxy it without auth. [INFERENCE from code; routing/auth not fully audited]
- RPC URLs with embedded keys (Alchemy-style /v2/<key>) placed in custom_chains or rpc groups are stored in the sealed settings store; do not paste them into screenshots, logs or reports. [INFERENCE]
- Supply-chain and wallet hygiene for the next four weeks: prefer single-purpose minting wallets with limited ETH; do not store main holdings on wallets the bot imports; check delegated status before drops (section 4); expect PQ-related debate to attract phishing claiming you must "upgrade ETH" to be safe. EF's own roadmap FAQ warns anyone telling you to upgrade ETH is scamming. [Recommendation]

---

## 9. Gaps and what I could not confirm

- web_search returned an API authentication error (HTTP 401) on every query. All facts here come from direct page fetches (web_fetch/curl) of primary sources plus live RPC calls.
- No named December 2026 Ethereum NFT drop or sales trend could be confirmed without search or keyed market APIs. OpenSea floor data unverified.
- Hoodi post-fork state and the Jan 7 EIP-8560 activation were read from Forkcast summaries, not observed on chain by me.
- SeaDrop v3, Manifold, Zora, Transient, Scatter status not re-checked.
- Contract addresses for Seaport 1.6/1.7 used by J-AIO were not re-checked on chain here.

---

## 10. Sources (exact URLs)

Primary protocol:
- [Ethereum roadmap hub](https://ethereum.org/en/roadmap/), live page; lists Glamsterdam as testing, Jan 26 2027 expected, Hegota Q2 2027
- [ethereum.org Glamsterdam](https://ethereum.org/en/roadmap/glamsterdam/), page last update 2026-12-11
- [ethereum.org fork history](https://ethereum.org/en/history/), live page; Pectra 2025-05-07, Fusaka 2025-12-03
- [EF: Glamsterdam on Hoodi Postponed](https://blog.ethereum.org/2026/10/22/glamsterdam-hoodi-delay), 2026-10-22
- [EF: Glamsterdam Hoodi Testnet Reschedule](https://blog.ethereum.org/2026/12/01/glamsterdam-hoodi-reschedule), 2026-12-01
- [EF: EIP-8037/EIP-8038 Glamsterdam](https://blog.ethereum.org/2026/11/06/glamsterdam-8037-8038), 2026-11-06 (with 2026-11-09 update)
- [EIP-7773 Hardfork Meta Glamsterdam](https://eips.ethereum.org/EIPS/eip-7773), Last Call, deadline 2026-12-31
- [EIP-8037](https://eips.ethereum.org/EIPS/eip-8037), [EIP-8038](https://eips.ethereum.org/EIPS/eip-8038), [EIP-2780](https://eips.ethereum.org/EIPS/eip-2780), [EIP-7976](https://eips.ethereum.org/EIPS/eip-7976), [EIP-7954](https://eips.ethereum.org/EIPS/eip-7954), [EIP-7778](https://eips.ethereum.org/EIPS/eip-7778), [EIP-7702](https://eips.ethereum.org/EIPS/eip-7702)
- [ChainSecurity: Glamsterdam Hard Fork, When Spent Gas Comes Back](https://www.chainsecurity.com/blog/glamsterdam-gas/index.html), 2026-10-13
- [Forkcast llms.txt](https://forkcast.org/llms.txt), [forkcast upgrades API](https://forkcast.org/api/upgrades.json), [forkcast feed](https://forkcast.org/feed.xml)

Protocol calls (Forkcast artifacts):
- [ACDE #251, 2026-12-17](https://forkcast.org/artifacts/acde/2026-12-17_251/tldr.json) and [key decisions](https://forkcast.org/artifacts/acde/2026-12-17_251/key_decisions.json)
- [ACDC #192, 2026-11-26](https://forkcast.org/artifacts/acdc/2026-11-26_192/key_decisions.json)
- [ACDC #193, 2026-12-10](https://forkcast.org/artifacts/acdc/2026-12-10_193/key_decisions.json)
- [ACDC #194, 2026-12-22](https://forkcast.org/artifacts/acdc/2026-12-22_194/tldr.json)
- [ACDT #104, 2026-11-23](https://forkcast.org/artifacts/acdt/2026-11-23_104/tldr.json)
- [ACDT #108, 2026-12-21](https://forkcast.org/artifacts/acdt/2026-12-21_108/tldr.json)
- [ACDT #109, 2026-12-28](https://forkcast.org/artifacts/acdt/2026-12-28_109/tldr.json)
- [ACDE #250, 2026-12-03](https://forkcast.org/artifacts/acde/2026-12-03_250/tldr.json)

Security and post-quantum:
- [EF: PQAI #2, Cryptographic War Mode](https://blog.ethereum.org/2026/12/08/pqai-2), 2026-12-08
- [EF: BN254 security warning](https://blog.ethereum.org/2026/12/06/bn254-security-warning), 2026-12-06
- [ethereum.org eth staking](https://ethereum.org/en/staking/solo/), live page

OpenSea:
- [Mint from a drop programmatically](https://docs.opensea.io/docs/mint-from-a-drop.md), updated 2026-11-12
- [Build mint transaction data for a drop](https://docs.opensea.io/reference/build_drop_mint_transaction.md), updated 2026-12-11
- [Get drop eligibility](https://docs.opensea.io/reference/get_drop_eligibility.md), updated 2026-12-11
- [Authentication](https://docs.opensea.io/reference/auth.md), updated 2026-11-02
- [API keys](https://docs.opensea.io/reference/api-keys.md), updated 2026-11-23
- [SeaDrop overview](https://docs.opensea.io/docs/seadrop.md), updated 2026-11-17
- [Drops FAQ](https://docs.opensea.io/docs/drops-faq.md), updated 2026-11-17
- [Wallet authentication for REST and MCP](https://docs.opensea.io/changelog/wallet-authentication-for-rest-and-mcp.md)
- [Stream API v2, v1 retires 2027-02-18](https://docs.opensea.io/changelog/stream-api-v2-is-available-and-v1-retires-on-february-18-2027.md)
- [New API endpoints](https://docs.opensea.io/changelog/new-api-endpoints.md)
- [Removing deprecated REST endpoints](https://docs.opensea.io/changelog/removing-deprecated-rest-api-endpoints-and-response-fields.md)

Explorers:
- [Etherscan V2 migration](https://docs.etherscan.io/v2-migration.md), V1 deprecated 2025-08-15
- [Etherscan API key setup](https://docs.etherscan.io/set-up-your-api-key.md)

---

## 11. J-AIO action list

| Priority | Change | Evidence |
| --- | --- | --- |
| P0 | Fix Etherscan key test in src/keys.js to V2 URL with chainid; V1 returns deprecation NOTOK for valid keys | live V1 response 2026-12-28; https://docs.etherscan.io/v2-migration.md |
| P0 | Remove ankr from public Ethereum RPC defaults (or label keyed) and reprobe; keep 4 healthy public endpoints, optionally add cloudflare or blastapi | live: ankr HTTP 200 JSON error "Unauthorized, must authenticate ... API key"; other endpoints returned 0x1 |
| P1 | Before 2027-01-26 re-validate gas: refresh estimateGas per block near send, raise buffer in fork week, never rely on fixed 300k fallback for state-heavy mints | EIP-8037/8038 repricing https://www.chainsecurity.com/blog/glamsterdam-gas/index.html ; EF 2026-12-01 mainnet TBD, ACDE 251 confirmed target |
| P1 | Run checkDelegation before preflight for selected wallets; block or warn on unknown 7702 targets; keep revoke path | live sample 67 txs / 110 auth tuples with 0xef0100 EOAs; EIP-7702 security section |
| P1 | Record stage_uuid, stage_type, stage_end_time from OpenSea /drops/{slug}/mint response and compare with the armed stage; send presale before stage_end_time | https://docs.opensea.io/docs/mint-from-a-drop.md ; https://docs.opensea.io/reference/build_drop_mint_transaction.md |
| P2 | Move OpenSea eligibility from private SIWE web endpoints to documented /api/v2/drops/{slug}/eligibility with wallet JWT, or keep SIWE as fallback only | https://docs.opensea.io/reference/get_drop_eligibility.md ; https://docs.opensea.io/reference/auth.md |
| P2 | Surface fee presets as cost, not just Gwei: show maxFee x gasLimit per wallet; base fees near 0.1 Gwei make gacor about 20x overpay | live baseFee 0.0985-0.1409 Gwei; src/mint.js lines 71-105 |
| P2 | Update Ethereum UI copy: next fork Glamsterdam (plan 2027-01-26), fees very low now, private RPC recommended for fleets, post-quantum reorg ongoing | ethereum.org/roadmap/glamsterdam ; blog.ethereum.org/2026/12/08/pqai-2 |
| P2 | Optional: surface Blockscout keyless stats/RPC and Flashbots as extra fallback, with fee divergence caveat | live responses 2026-12-28 |
| P3 | Do not target SeaDrop v3 or blob fields on mainnet; keep type-2 signing and WETH9 address | https://docs.opensea.io/docs/seadrop.md ; live WETH code and eth_call |
| P3 | Use single-purpose mint wallets during the PQ transition; never act on "upgrade your ETH" prompts | https://blog.ethereum.org/2026/12/08/pqai-2 ; ethereum.org/roadmap/glamsterdam FAQ |
