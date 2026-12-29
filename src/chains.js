'use strict';

// Public RPC policy (verified 2026-12-29 from this machine):
// - Ordered by observed reliability; rpc.js fails over top-to-bottom.
// - No third-party API-key URLs are hard-coded here. Bring your own key via
//   Settings (private RPC) or the per-chain env vars below.
//   JAIO_RPC_ETHEREUM, JAIO_RPC_INK, JAIO_RPC_ROBINHOOD, JAIO_RPC_ARC
//   (comma/space separated URLs, prepended to the public list).
const ENV_RPC = {
  ethereum: 'JAIO_RPC_ETHEREUM',
  ink: 'JAIO_RPC_INK',
  robinhood: 'JAIO_RPC_ROBINHOOD',
  arc: 'JAIO_RPC_ARC',
};
function envRpc(key) {
  const name = ENV_RPC[key];
  const raw = name ? process.env[name] : '';
  return String(raw || '').split(/[\s,]+/).map((u) => u.trim()).filter((u) => /^https:\/\//i.test(u));
}

const CHAINS = {
  ethereum:  { id: 1,        name: 'Ethereum',   symbol: 'ETH',  explorer: 'https://etherscan.io',              alchemy: 'eth-mainnet',      osSlug: 'ethereum',  weth: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', rpcs: ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org', 'https://eth.meowrpc.com', 'https://rpc.flashbots.net'] },
  base:      { id: 8453,     name: 'Base',       symbol: 'ETH',  explorer: 'https://basescan.org',               alchemy: 'base-mainnet',     osSlug: 'base',      weth: '0x4200000000000000000000000000000000000006', rpcs: ['https://base-rpc.publicnode.com', 'https://base.drpc.org', 'https://mainnet.base.org', 'https://1rpc.io/base'] },
  robinhood: { id: 4663,     name: 'Robinhood',  symbol: 'ETH',  explorer: 'https://robinhoodchain.blockscout.com', alchemy: 'robinhood-mainnet', osSlug: 'robinhood', weth: '0x0bd7d308f8e1639fab988df18a8011f41eacad73', rpcs: ['https://robinhood.drpc.org', 'https://4663.rpc.thirdweb.com', 'https://robinhood-rpc.publicnode.com', 'https://robinhood.api.pocket.network', 'https://rpc.mainnet.chain.robinhood.com'], conduit: null },
  arbitrum:  { id: 42161,    name: 'Arbitrum',   symbol: 'ETH',  explorer: 'https://arbiscan.io',                alchemy: 'arb-mainnet',      osSlug: 'arbitrum',  weth: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', rpcs: ['https://arbitrum-one-rpc.publicnode.com', 'https://arbitrum.drpc.org', 'https://arb1.arbitrum.io/rpc'] },
  optimism:  { id: 10,       name: 'Optimism',   symbol: 'ETH',  explorer: 'https://optimistic.etherscan.io',    alchemy: 'opt-mainnet',      osSlug: 'optimism',  weth: '0x4200000000000000000000000000000000000006', rpcs: ['https://optimism-rpc.publicnode.com', 'https://optimism.drpc.org', 'https://mainnet.optimism.io'] },
  polygon:   { id: 137,      name: 'Polygon',    symbol: 'POL',  explorer: 'https://polygonscan.com',            alchemy: 'polygon-mainnet',  osSlug: 'matic',     weth: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270', rpcs: ['https://polygon-bor-rpc.publicnode.com', 'https://polygon.drpc.org', 'https://polygon-rpc.com'] },
  bsc:       { id: 56,       name: 'BSC',        symbol: 'BNB',  explorer: 'https://bscscan.com',                alchemy: 'bnb-mainnet',      osSlug: 'bsc',       weth: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', rpcs: ['https://bsc-rpc.publicnode.com', 'https://bsc.drpc.org', 'https://bsc-dataseed.binance.org'] },
  apechain:  { id: 33139,    name: 'Apechain',   symbol: 'APE',  explorer: 'https://apescan.io',                 alchemy: 'apechain-mainnet', osSlug: 'ape_chain', weth: '0xcF800F4948D16F23333508191B1B1591daF70438', rpcs: ['https://rpc.apechain.com', 'https://apechain.drpc.org'] },
  abstract:  { id: 2741,     name: 'Abstract',   symbol: 'ETH',  explorer: 'https://abscan.org',                 alchemy: 'abstract-mainnet', osSlug: 'abstract',  weth: '0x3439153EB7AF838Ad19d56E1571FBD09333C2809', rpcs: ['https://api.mainnet.abs.xyz'] },
  zora:      { id: 7777777,  name: 'Zora',       symbol: 'ETH',  explorer: 'https://explorer.zora.energy',      alchemy: 'zora-mainnet',     osSlug: 'zora',      weth: '0x4200000000000000000000000000000000000006', rpcs: ['https://rpc.zora.energy'] },
  ink:       { id: 57073,    name: 'Ink',        symbol: 'ETH',  explorer: 'https://explorer.inkonchain.com',    alchemy: 'ink-mainnet',      osSlug: 'ink',       weth: '0x4200000000000000000000000000000000000006', rpcs: ['https://ink.drpc.org', 'https://rpc-gel.inkonchain.com', 'https://rpc-qnd.inkonchain.com', 'https://rpc-ten.inkonchain.com'] },
  arc:       { id: 5042,     name: 'Arc',        symbol: 'USDC', explorer: 'https://arcscan.app',                 alchemy: null,               osSlug: 'arc',       weth: null, rpcs: ['https://rpc.mainnet.arc.io', 'https://arc.drpc.org'] },
  monad:     { id: 143,      name: 'Monad',      symbol: 'MON',  explorer: 'https://monadexplorer.com',         alchemy: 'monad-mainnet',    osSlug: null,        weth: '0x3bd359C1119dA7Da1D913D1C4D2B7c461115433A', rpcs: ['https://rpc.monad.xyz'] },
  linea:     { id: 59144,    name: 'Linea',      symbol: 'ETH',  explorer: 'https://lineascan.build',            alchemy: 'linea-mainnet',    osSlug: 'linea',     weth: '0xe5D7C2a44FfDDf6b295A15c148167daaAf5Cf34f', rpcs: ['https://linea-rpc.publicnode.com', 'https://linea.drpc.org', 'https://rpc.linea.build'], hidden: true },
  avalanche: { id: 43114,    name: 'Avalanche',  symbol: 'AVAX', explorer: 'https://snowtrace.io',               alchemy: 'avax-mainnet',     osSlug: 'avalanche', weth: '0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7', rpcs: ['https://avalanche-c-chain-rpc.publicnode.com', 'https://avalanche.drpc.org'], hidden: true },
  opbnb:     { id: 204,      name: 'opBNB',      symbol: 'BNB',  explorer: 'https://opbnbscan.com',              alchemy: 'opbnb-mainnet',    osSlug: 'opbnb',     weth: '0x4200000000000000000000000000000000000006', rpcs: ['https://opbnb-rpc.publicnode.com', 'https://opbnb-mainnet-rpc.bnbchain.org'], hidden: true },
  shape:     { id: 360,      name: 'Shape',      symbol: 'ETH',  explorer: 'https://shapescan.xyz',              alchemy: 'shape-mainnet',    osSlug: 'shape',     weth: '0x4200000000000000000000000000000000000006', rpcs: ['https://mainnet.shape.network'], hidden: true },
  hyperevm:  { id: 999,      name: 'HyperEVM',   symbol: 'HYPE', explorer: 'https://hyperevmscan.io',           alchemy: null,               osSlug: 'hyperevm',  weth: '0x5555555555555555555555555555555555555555', rpcs: ['https://rpc.hyperliquid.xyz/evm'], hidden: true },
  megaeth:   { id: 4326,     name: 'MegaETH',    symbol: 'ETH',  explorer: 'https://megaeth.blockscout.com',    alchemy: null,               osSlug: 'megaeth',   weth: '0x4200000000000000000000000000000000000006', rpcs: ['https://mainnet.megaeth.com/rpc'], hidden: true },
  bittensor: { id: 964,      name: 'Bittensor',  symbol: 'TAO',  explorer: 'https://evm.taostats.io',           alchemy: null,               osSlug: null,        weth: null,                                       rpcs: ['https://lite.chain.opentensor.ai'], hidden: true },
  sepolia:   { id: 11155111, name: 'Sepolia',    symbol: 'ETH',  explorer: 'https://sepolia.etherscan.io',      alchemy: 'eth-sepolia',      osSlug: 'sepolia',   weth: '0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14', rpcs: ['https://ethereum-sepolia-rpc.publicnode.com'], hidden: true, testnet: true },
};
for (const k of Object.keys(CHAINS)) {
  const extra = envRpc(k).filter((u) => !CHAINS[k].rpcs.includes(u));
  if (extra.length) CHAINS[k].rpcs = [...extra, ...CHAINS[k].rpcs];
}

function customChains() {
  try {
    const store = require('./store');
    const d = store.readPlain('custom_chains', { items: [] });
    const out = {};
    for (const c of d.items || []) {
      if (!c.key || !c.id) continue;
      out[String(c.key).toLowerCase()] = {
        id: Number(c.id), name: c.name || c.key, symbol: c.symbol || 'ETH',
        explorer: c.explorer || null, alchemy: null, osSlug: c.osSlug || null,
        weth: c.weth || null, rpcs: Array.isArray(c.rpcs) ? c.rpcs : String(c.rpcs || '').split(/[\s,]+/).filter(Boolean),
        custom: true,
      };
    }
    return out;
  } catch { return {}; }
}

function all() { return { ...CHAINS, ...customChains() }; }

function addCustom(c) {
  const store = require('./store');
  if (!c || !c.key || !c.id) throw new Error('key and id required');
  const key = String(c.key).toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (CHAINS[key]) throw new Error(`${key} is a built-in chain`);
  const rpcs = Array.isArray(c.rpcs) ? c.rpcs : String(c.rpcs || '').split(/[\s,]+/).filter(Boolean);
  if (!rpcs.length) throw new Error('at least one RPC URL required');
  const d = store.readPlain('custom_chains', { items: [] });
  d.items = (d.items || []).filter((x) => String(x.key).toLowerCase() !== key);
  d.items.push({ ...c, key, id: Number(c.id), rpcs });
  store.writePlain('custom_chains', d);
  return chain(key);
}

function removeCustom(key) {
  const store = require('./store');
  const d = store.readPlain('custom_chains', { items: [] });
  d.items = (d.items || []).filter((x) => String(x.key).toLowerCase() !== String(key).toLowerCase());
  store.writePlain('custom_chains', d);
  return true;
}

function chain(key) {
  const c = all()[String(key || '').toLowerCase()];
  if (!c) throw new Error(`unknown chain: ${key}`);
  return { key: String(key).toLowerCase(), ...c };
}

function byId(id) {
  const a = all();
  const k = Object.keys(a).find((k) => a[k].id === Number(id));
  return k ? chain(k) : null;
}

// Public list responses never include custom RPC URLs (they may embed provider
// keys). Internal chain()/all()/byId() keep the full list for minting/gas.
// Custom chain definitions are still stored in data/custom_chains.json.
function list() {
  return Object.keys(all()).map((k) => {
    const c = chain(k);
    if (!c.custom) return c;
    const rpcCount = Array.isArray(c.rpcs) ? c.rpcs.length : 0;
    return { ...c, rpcs: [], rpcCount };
  });
}

module.exports = { CHAINS, chain, byId, list, addCustom, removeCustom, all };
