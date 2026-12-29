'use strict';
const { ethers } = require('ethers');
const store = require('./store');
const chains = require('./chains');

const NAME = 'rpc';

function load() { return store.readSealed(NAME, { groups: [] }); }
function save(d) { return store.writeSealed(NAME, d); }

function addGroup(name, chainKey) {
  const d = load();
  const g = { id: 'g' + Date.now().toString(36), name, chain: chainKey, rpcs: [] };
  d.groups.push(g); save(d); return g;
}

function removeGroup(id) {
  const d = load();
  d.groups = d.groups.filter((g) => g.id !== id);
  save(d); return true;
}

async function probe(url, expectChainId) {
  const t0 = Date.now();
  // Single raw JSON-RPC POST: dead or rate-limited endpoints fail fast here.
  try {
    const { fetch } = require('undici');
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }),
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });
    const text = await r.text();
    let j = null;
    try { j = JSON.parse(text); } catch { /* non-JSON */ }
    const latency = Date.now() - t0;
    if (r.status === 429) return { healthy: false, latency, error: 'rate limited (HTTP 429)' };
    if (!r.ok) {
      const detail = j?.error?.message ? `: ${String(j.error.message).slice(0, 90)}` : '';
      return { healthy: false, latency, error: `HTTP ${r.status}${detail}` };
    }
    if (j?.error) return { healthy: false, latency, error: `rpc error: ${String(j.error.message || j.error.code || '').slice(0, 100)}` };
    if (!j || typeof j.result !== 'string' || !/^0x[0-9a-f]+$/i.test(j.result)) {
      return { healthy: false, latency, error: 'unexpected response' };
    }
    const id = Number(BigInt(j.result));
    if (expectChainId && id !== Number(expectChainId)) {
      return { healthy: false, latency, chainId: id, error: `chainId ${id} != ${expectChainId}` };
    }
    return { healthy: true, latency, chainId: id };
  } catch (e) {
    const latency = Date.now() - t0;
    const cause = e?.cause?.code || e?.cause?.message || '';
    const raw = `${String(e.message || e).slice(0, 90)}${cause ? ' (' + String(cause).slice(0, 40) + ')' : ''}`.slice(0, 150);
    return { healthy: false, latency, error: raw };
  }
}

function sameUrl(a, b) { return String(a || '').replace(/\/+$/, '') === String(b || '').replace(/\/+$/, ''); }

async function addRpcs(groupId, input) {
  const d = load();
  const g = d.groups.find((x) => x.id === groupId);
  if (!g) throw new Error('group not found');
  const c = chains.chain(g.chain);
  const urls = Array.isArray(input) ? input : String(input || '').split(/[\s,]+/);
  const clean = urls.map((u) => u.trim()).filter(Boolean).filter((u) => /^(https?):\/\//i.test(u)).filter((u) => !g.rpcs.some((r) => sameUrl(r.url, u)));
  if (!clean.length) return g.rpcs;
  // Probe with bounded concurrency so a burst of dead endpoints cannot hang the request.
  const results = new Array(clean.length);
  let next = 0;
  const worker = async () => {
    while (next < clean.length) {
      const i = next++;
      results[i] = await probe(clean[i], c.id);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, clean.length) }, worker));
  clean.forEach((u, i) => {
    g.rpcs.push({ url: u, healthy: results[i].healthy, latency: results[i].latency, error: results[i].error || null, added: Date.now() });
  });
  save(d);
  return g.rpcs;
}

function removeRpc(groupId, url) {
  const d = load();
  const g = d.groups.find((x) => x.id === groupId);
  if (!g) throw new Error('group not found');
  g.rpcs = g.rpcs.filter((r) => r.url !== url);
  save(d); return true;
}

async function reprobeGroup(groupId) {
  const d = load();
  const g = d.groups.find((x) => x.id === groupId);
  if (!g) throw new Error('group not found');
  const c = chains.chain(g.chain);
  const res = new Array(g.rpcs.length);
  let next = 0;
  const worker = async () => {
    while (next < g.rpcs.length) {
      const i = next++;
      res[i] = await probe(g.rpcs[i].url, c.id);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, g.rpcs.length) }, worker));
  g.rpcs.forEach((r, i) => { r.healthy = res[i].healthy; r.latency = res[i].latency; r.error = res[i].error || null; });
  save(d); return g.rpcs;
}

function privateUrls(chainKey) {
  try {
    const s = store.readSettings();
    return (s.privateRpc || {})[String(chainKey).toLowerCase()] || [];
  } catch { return []; }
}

function urlsFor(chainKey, opts = {}) {
  const c = chains.chain(chainKey);
  let user = [];
  try {
    const d = load();
    user = d.groups.filter((g) => g.chain === c.key)
      .flatMap((g) => g.rpcs)
      .filter((r) => opts.includeUnhealthy || r.healthy)
      .sort((a, b) => (a.latency || 9e9) - (b.latency || 9e9))
      .map((r) => r.url);
  } catch { /* locked — public only */ }
  const settings = store.readSettings();
  const override = (settings.publicRpcOverride || {})[c.key];
  const raw = Array.isArray(override) ? override : String(override || '').split(/[\s,]+/).filter(Boolean);
  const pub = [...raw.filter((u) => /^https?:\/\//i.test(u)), ...c.rpcs];
  const seen = new Set();
  return [...privateUrls(c.key), ...user, ...pub].filter((u) => !seen.has(u) && seen.add(u));
}

function publicUrls(chainKey) {
  const c = chains.chain(chainKey);
  let settings = {};
  try { settings = store.readSettings(); } catch { /* locked */ }
  const override = (settings.publicRpcOverride || {})[c.key];
  const raw = Array.isArray(override) ? override : String(override || '').split(/[\s,]+/).filter(Boolean);
  const extras = raw.filter((u) => /^https?:\/\//i.test(u) && !c.rpcs.includes(u));
  return [...extras, ...c.rpcs];
}

function readUrls(chainKey) {
  let s = {};
  try { s = store.readSettings(); } catch { /* locked */ }
  // Default to the built-in public list (no vault needed); private/user RPCs only when explicitly opted in.
  if (s.publicRpcOnly === false) return urlsFor(chainKey);
  return publicUrls(chainKey);
}

// Per-endpoint timeout for read helpers (probe() keeps its own 8s budget).
const READ_TIMEOUT_MS = Number(process.env.JAIO_RPC_TIMEOUT_MS) > 0 ? Number(process.env.JAIO_RPC_TIMEOUT_MS) : 6000;

function timedFetch(ms) {
  return (url, init) => fetch(url, { ...(init || {}), signal: AbortSignal.timeout(ms) });
}
function errText(e) {
  return String(e?.shortMessage || e?.info?.error?.message || e?.cause?.code || e?.message || e || 'error').slice(0, 160);
}

const providerCache = new Map();
function provider(url, chainId) {
  const k = url + '|' + chainId;
  if (!providerCache.has(k)) {
    providerCache.set(k, new ethers.JsonRpcProvider(url, chainId, { staticNetwork: true, batchMaxCount: 1, fetch: timedFetch(READ_TIMEOUT_MS) }));
  }
  return providerCache.get(k);
}

function providersFor(chainKey, urls) {
  const c = chains.chain(chainKey);
  return (urls && urls.length ? urls : urlsFor(chainKey)).map((u) => provider(u, c.id));
}

// Sequential failover: try each endpoint in order, never abort the batch on one
// TLS/DNS/HTTP/RPC failure, and give each attempt its own timeout budget.
async function readAny(chainKey, fn, urls) {
  const c = chains.chain(chainKey);
  const list = urls && urls.length ? urls : urlsFor(chainKey);
  if (!list.length) throw new Error(`no RPC configured for ${c.key}`);  // fail fast when nothing is configured
  let lastErr;
  for (const u of list) {
    let timer;
    try {
      const p = provider(u, c.id);
      const v = await Promise.race([
        Promise.resolve().then(() => fn(p)),
        new Promise((_, rj) => { timer = setTimeout(() => rj(new Error('timeout')), READ_TIMEOUT_MS + 500); }),
      ]);
      clearTimeout(timer);
      return v;
    } catch (e) {
      clearTimeout(timer);
      lastErr = e;
      try { providerCache.delete(u + '|' + c.id); } catch { /* ignore */ }
    }
  }
  throw new Error(`all RPCs failed for ${c.key}: ${errText(lastErr)}`);
}

// Parallel race: first fulfilled result wins; per-endpoint timeouts prevent a
// hung or dead RPC from keeping the whole batch pending forever.
async function readRace(chainKey, fn, urls) {
  const c = chains.chain(chainKey);
  const list = urls && urls.length ? urls : urlsFor(chainKey);
  if (!list.length) throw new Error(`no RPC configured for ${c.key}`);
  return new Promise((resolve, reject) => {
    let fails = 0, done = false;
    const timer = setTimeout(() => { if (!done) { done = true; reject(new Error(`all RPCs timed out for ${c.key}`)); } }, READ_TIMEOUT_MS + 500);
    list.forEach((u) => {
      Promise.resolve().then(() => fn(provider(u, c.id))).then((v) => {
        if (!done) { done = true; clearTimeout(timer); resolve(v); }
      }).catch((e) => {
        if (done) return;
        fails++;
        if (fails === list.length) { done = true; clearTimeout(timer); reject(e); }
      });
    });
  });
}

const TRANSPORT_NOISE = /missing response|timeout|fetch failed|ETIMEDOUT|ECONNRESET|ENOTFOUND|socket hang up|502|503|504|429/i;

function bestBroadcastError(errors) {
  if (!errors.length) return 'broadcast failed';
  const real = errors.find((e) => !TRANSPORT_NOISE.test(e));
  return real || errors[0];
}

async function broadcast(chainKey, rawTx, urls) {
  const all = [...privateUrls(chainKey), ...(urls && urls.length ? urls : urlsFor(chainKey))]
    .filter((u, i, a) => a.indexOf(u) === i);
  const ps = providersFor(chainKey, all);
  if (!ps.length) throw new Error('no RPC');
  const errors = [];
  // Real nodes answer quickly; don't let one stalled endpoint hold the batch forever.
  const perEndpoint = Math.max(Number(process.env.JAIO_BROADCAST_TIMEOUT_MS) > 0 ? Number(process.env.JAIO_BROADCAST_TIMEOUT_MS) : 8000, READ_TIMEOUT_MS);
  return new Promise((resolve, reject) => {
    let settled = false, pending = ps.length;
    const guard = setTimeout(() => {
      if (!settled) { settled = true; reject(new Error(bestBroadcastError(errors.length ? errors : ['broadcast timeout']))); }
    }, perEndpoint + 1500);
    const finish = (fn, arg) => { if (settled) return; settled = true; clearTimeout(guard); fn(arg); };
    ps.forEach((p) => {
      p.send('eth_sendRawTransaction', [rawTx])
        .then((hash) => {
          finish(resolve, { hash, rpc: p._getConnection().url });
        })
        .catch((e) => {
          const detail = e?.info?.error?.message || e?.error?.message || e.shortMessage || e.message || String(e);
          errors.push(String(detail).slice(0, 200));
        })
        .finally(() => {
          if (--pending === 0 && !settled) finish(reject, new Error(bestBroadcastError(errors)));
        });
    });
  });
}

function listSafe() {
  const d = load();
  return d.groups.map((g) => ({
    id: g.id, name: g.name, chain: g.chain,
    count: g.rpcs.length, healthy: g.rpcs.filter((r) => r.healthy).length,
    rpcs: g.rpcs.map((r) => ({ url: r.url, healthy: r.healthy, latency: r.latency, error: r.error })),
  }));
}

async function seedDefaults() {
  const d = load();
  let created = 0, added = 0;
  for (const c of chains.list()) {
    if (!c.rpcs || !c.rpcs.length) continue;
    let g = d.groups.find((x) => x.chain === c.key && x.name === `${c.name} public`);
    if (!g) {
      g = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: `${c.name} public`, chain: c.key, rpcs: [] };
      d.groups.push(g); created++;
    }
    for (const u of c.rpcs) {
      if (!g.rpcs.some((r) => r.url === u)) { g.rpcs.push({ url: u, healthy: null, latency: null, error: null, added: Date.now() }); added++; }
    }
  }
  save(d);
  return { created, added, groups: listSafe() };
}

module.exports = {
  load, save, addGroup, removeGroup, addRpcs, removeRpc, reprobeGroup, probeGroup: reprobeGroup, probe,
  urlsFor, provider, providersFor, readAny, readRace, broadcast, listSafe, seedDefaults,
  privateUrls, publicUrls, readUrls,
};
