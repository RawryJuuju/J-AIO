'use strict';
const store = require('./store');

const cursor = new Map();      // field -> next index
const penalty = new Map();     // key string -> epoch ms until usable again

const PENALTY_MS = 60 * 1000;

function listFor(field) {
  const s = store.readSettings();
  const single = s[field] ? [String(s[field]).trim()] : [];
  const many = String(s[field + 's'] || '').split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
  return [...new Set([...single, ...many])];
}

function usable(field) {
  const all = listFor(field);
  const now = Date.now();
  const free = all.filter((k) => (penalty.get(k) || 0) <= now);
  return free.length ? free : all;
}

function count(field) { return listFor(field).length; }

function next(field) {
  const pool = usable(field);
  if (!pool.length) return null;
  const i = (cursor.get(field) || 0) % pool.length;
  cursor.set(field, i + 1);
  return pool[i];
}

function require_(field, label) {
  const k = next(field);
  if (!k) throw new Error(`${label || field} required in Settings`);
  return k;
}

function penalise(key, ms) {
  if (!key) return;
  penalty.set(key, Date.now() + (ms || PENALTY_MS));
}

function status(field) {
  const all = listFor(field);
  const now = Date.now();
  return {
    total: all.length,
    cooling: all.filter((k) => (penalty.get(k) || 0) > now).length,
  };
}

const PROBES = {
  openseaKey: (k) => ({
    url: 'https://api.opensea.io/api/v2/collections?limit=1',
    headers: { 'X-API-KEY': k, Accept: 'application/json' },
  }),
  etherscanKey: (k) => ({
    // Etherscan V2 requires chainid; V1 is retired (returns status 0 / deprecated notice).
    url: `https://api.etherscan.io/v2/api?chainid=1&module=stats&action=ethprice&apikey=${encodeURIComponent(k)}`,
  }),
  heliusKey: (k) => ({
    url: `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(k)}`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getHealth' }),
  }),
  alchemyKey: (k) => ({
    url: `https://eth-mainnet.g.alchemy.com/v2/${encodeURIComponent(k)}`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber' }),
  }),
};

function mask(k) {
  const s = String(k);
  return s.length <= 10 ? s.slice(0, 3) + '…' : s.slice(0, 5) + '…' + s.slice(-4);
}

async function probeOne(field, key) {
  const mk = PROBES[field];
  if (!mk) return { key: mask(key), state: 'unknown', ms: null, note: 'no probe for this provider' };
  const spec = mk(key);
  const { url, method, headers, body } = spec;
  const opt = { method: method || 'GET', headers, body };
  const t0 = Date.now();
  try {
    const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(12000) });
    const ms = Date.now() - t0;
    const body = await r.text();
    if (r.status === 401 || r.status === 403) return { key: mask(key), state: 'bad', ms, note: `auth ${r.status}` };
    if (r.status === 429) return { key: mask(key), state: 'limited', ms, note: 'rate limited' };
    if (!r.ok) return { key: mask(key), state: 'bad', ms, note: `HTTP ${r.status}` };
    let j = null;
    try { j = JSON.parse(body); } catch { /* non-JSON body */ }

    // Etherscan V2: { status: "1", message: "OK", result: { ethusd, ethbtc, ... } }
    // Bad key / plan / query errors: status "0", message "NOTOK", result "<reason>".
    if (field === 'etherscanKey' && j && typeof j === 'object') {
      const res = j.result;
      if (j.status === '1' && j.message === 'OK' && res && typeof res === 'object' && Number(res.ethusd) > 0) {
        return { key: mask(key), state: ms < 600 ? 'good' : 'slow', ms, note: null };
      }
      if (j.status === '0' || j.message === 'NOTOK') {
        const reason = (typeof res === 'string' ? res : (res?.message || JSON.stringify(res || ''))).slice(0, 120);
        if (/rate limit|too many requests|max(imum)? calls/i.test(reason)) return { key: mask(key), state: 'limited', ms, note: 'rate limited' };
        if (/invalid api key|missing api key|api_key_invalid|unauthori[sz]ed|forbidden/i.test(reason)) return { key: mask(key), state: 'bad', ms, note: 'invalid API key' };
        if (/chain.*not support|plan/i.test(reason)) return { key: mask(key), state: 'bad', ms, note: reason.slice(0, 80) };
        return { key: mask(key), state: 'bad', ms, note: reason.slice(0, 80) || 'etherscan error' };
      }
      return { key: mask(key), state: 'unknown', ms, note: 'unexpected etherscan response' };
    }

    if (/"status"\s*:\s*"0"/.test(body) && /Invalid API Key/i.test(body)) {
      return { key: mask(key), state: 'bad', ms, note: 'invalid API key' };
    }
    if (/"error"\s*:\s*\{/.test(body) && !/"result"/.test(body)) {
      const msg = j && j.error && typeof j.error === 'object' ? String(j.error.message || j.error.code || '') : '';
      const state = /rate limit|too many/i.test(msg) ? 'limited' : 'bad';
      return { key: mask(key), state, ms, note: state === 'limited' ? 'rate limited' : 'rpc error' };
    }
    return { key: mask(key), state: ms < 600 ? 'good' : 'slow', ms, note: null };
  } catch (e) {
    const cause = e?.cause?.code || e?.cause?.message || '';
    return { key: mask(key), state: 'dead', ms: Date.now() - t0, note: `${String(e.message).slice(0, 60)}${cause ? ' (' + String(cause).slice(0, 30) + ')' : ''}`.slice(0, 100) };
  }
}

async function probe(fields) {
  const want = (fields && fields.length ? fields : Object.keys(PROBES)).filter((f) => Object.prototype.hasOwnProperty.call(PROBES, f));
  if (!want.length) throw new Error('no valid provider fields');
  const out = {};
  await Promise.all(want.map(async (f) => {
    const all = listFor(f);
    const now = Date.now();
    const results = await Promise.all(all.map((k) => probeOne(f, k)));
    out[f] = {
      total: all.length,
      cooling: all.filter((k) => (penalty.get(k) || 0) > now).length,
      keys: results,
      best: results.filter((r) => r.ms != null && r.state === 'good').sort((a, b) => a.ms - b.ms)[0] || null,
    };
  }));
  return out;
}

module.exports = {
  next, require: require_, count, penalise, status, listFor, probe, probeOne, mask,
  FIELDS: Object.keys(PROBES),
};

