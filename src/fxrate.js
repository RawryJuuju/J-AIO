'use strict';
const store = require('./store');

const TTL_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 4000;      // per-endpoint budget; sources are tried in parallel
const RETRY_AFTER_FAIL_MS = 30 * 1000;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let cache = { ethUsd: null, usdIdr: null, at: 0 };
let manual = { ethUsd: null, usdIdr: null };   // seeded operator override from settings
let freshAt = 0;                               // process-local: time of last successful refresh
let lastAttemptAt = 0;                         // process-local: time of last refresh attempt
let inflight = null;

function validRate(v, min, max) {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

async function getJson(url) {
  const headers = { accept: 'application/json', 'user-agent': UA };
  // Installed undici (direct dep) with a per-endpoint AbortSignal timeout.
  const { fetch } = require('undici');
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// Run source functions concurrently; the first one that resolves with a valid
// value wins. All failing -> null (caller keeps last good / manual value).
function firstValid(sources) {
  if (!sources.length) return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false, pending = sources.length;
    const timer = setTimeout(() => { if (!done) { done = true; resolve(null); } }, TIMEOUT_MS + 1200);
    const finish = (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } };
    const settle = (v) => {
      if (done) return;
      if (v != null && Number.isFinite(Number(v)) && Number(v) > 0) return finish(Number(v));
      if (--pending === 0) finish(null);
    };
    sources.forEach((fn) => { Promise.resolve().then(fn).then(settle, () => settle(null)); });
  });
}

// --- ETH/USD sources (raced concurrently; first valid number wins) -----------
const ETH_SOURCES = [
  { name: 'coingecko', fn: async () => {
    const j = await getJson('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
    return validRate(j?.ethereum?.usd, 10, 1e7);
  } },
  { name: 'coinbase', fn: async () => {
    const j = await getJson('https://api.coinbase.com/v2/prices/ETH-USD/spot');
    return validRate(j?.data?.amount, 10, 1e7);
  } },
  { name: 'binance', fn: async () => {
    const j = await getJson('https://api.binance.com/api/v3/ticker/price?symbol=ETHUSDT');
    return validRate(j?.price, 10, 1e7);
  } },
];

// --- USD/IDR sources ---------------------------------------------------------
const IDR_SOURCES = [
  { name: 'coinbase', fn: async () => {
    const j = await getJson('https://api.coinbase.com/v2/prices/USD-IDR/spot');
    return validRate(j?.data?.amount, 1000, 1e6);
  } },
  { name: 'open.er-api', fn: async () => {
    const j = await getJson('https://open.er-api.com/v6/latest/USD');
    if (j?.result && j.result !== 'success') return null;
    return validRate(j?.rates?.IDR, 1000, 1e6);
  } },
  { name: 'frankfurter', fn: async () => {
    const j = await getJson('https://api.frankfurter.app/latest?from=USD&to=IDR');
    return validRate(j?.rates?.IDR, 1000, 1e6);
  } },
  { name: 'exchangerate-api', fn: async () => {
    const j = await getJson('https://api.exchangerate-api.com/v4/latest/USD');
    return validRate(j?.rates?.IDR, 1000, 1e6);
  } },
];

function seed() {
  if (cache.ethUsd != null || cache.usdIdr != null) return;
  let s = {};
  try { s = store.readSettings(); } catch { s = {}; }
  manual.ethUsd = validRate(s.ethUsd, 10, 1e7);
  manual.usdIdr = validRate(s.usdIdr, 1000, 1e6);
  cache.ethUsd = manual.ethUsd;
  cache.usdIdr = manual.usdIdr;
}

function persist() {
  if (store.isLocked && store.isLocked()) return;
  try {
    const cur = store.readSettings();
    store.writeSettings({ ...cur, ethUsd: cache.ethUsd, usdIdr: cache.usdIdr });
  } catch { /* locked mid-write or read-only fs */ }
}

async function fetchRates() {
  const [eth, idr] = await Promise.all([
    firstValid(ETH_SOURCES.map((s) => s.fn)),
    firstValid(IDR_SOURCES.map((s) => s.fn)),
  ]);
  return { eth, idr };
}

// Resolves in all cases. Sources run concurrently; result validated; the last
// good value (or the operator's manual seed) is kept when every source fails.
// `at` is informational only (clock time of last successful refresh); cache
// freshness is process-local so a dead network cannot pin stale rates forever.
async function rates(force) {
  seed();
  const now = Date.now();
  const fresh = freshAt > 0 && now - freshAt < TTL_MS && cache.ethUsd != null && cache.usdIdr != null;
  if (!force && fresh) return { ...cache };
  // Back off briefly after a failed attempt so /api/gas does not wait on dead sources every call.
  if (!force && lastAttemptAt && now - lastAttemptAt < RETRY_AFTER_FAIL_MS && lastAttemptAt > freshAt) return { ...cache };
  if (!inflight) {
    inflight = fetchRates().then(({ eth, idr }) => {
      const got = eth != null || idr != null;
      if (eth != null && eth !== cache.ethUsd) cache.ethUsd = eth;
      if (idr != null && idr !== cache.usdIdr) cache.usdIdr = idr;
      if (cache.ethUsd == null && manual.ethUsd != null) cache.ethUsd = manual.ethUsd;
      if (cache.usdIdr == null && manual.usdIdr != null) cache.usdIdr = manual.usdIdr;
      if (got) {
        cache.at = Date.now();
        freshAt = cache.at;
        persist();
      }
      return { ...cache };
    }).finally(() => { lastAttemptAt = Date.now(); inflight = null; });
  }
  return inflight;
}

function convert(eth, r) {
  const n = Number(eth);
  if (!isFinite(n)) return { usd: null, idr: null };
  const usd = r.ethUsd != null ? n * r.ethUsd : null;
  const idr = usd != null && r.usdIdr != null ? usd * r.usdIdr : null;
  return { usd, idr };
}

async function ethUsd() { return (await rates()).ethUsd; }

module.exports = { rates, convert, ethUsd, TTL_MS };
