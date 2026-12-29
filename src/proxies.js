'use strict';
const net = require('net');
const store = require('./store');
const { assertPublicUrl } = require('./urlguard');
const PROBE_URL = 'https://api.ipify.org?format=json';

const NAME = 'proxies';

function load() { return store.readSealed(NAME, { groups: [] }); }
function save(d) { return store.writeSealed(NAME, d); }
function nid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

function addGroup(name) {
  const d = load();
  const g = { id: nid('pg'), name, proxies: [] };
  d.groups.push(g); save(d); return g;
}

function removeGroup(id) {
  const d = load();
  d.groups = d.groups.filter((g) => g.id !== id);
  save(d); return true;
}

function parseProxy(line) {
  const s = String(line || '').trim();
  if (!s) return null;
  let protocol = 'http'; let host = ''; let port = 0; let user = null; let pass = null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
    let u;
    try { u = new URL(s); } catch { throw new Error('bad proxy URL'); }
    protocol = u.protocol.replace(':', '').toLowerCase();
    if (protocol !== 'http' && protocol !== 'https') throw new Error('only HTTP(S) proxies are supported');
    host = u.hostname.replace(/^\[|\]$/g, '');
    port = Number(u.port || (protocol === 'https' ? 443 : 80));
    user = decodeURIComponent(u.username) || null;
    pass = decodeURIComponent(u.password) || null;
  } else {
    const p = s.split(':');
    if (p.length === 2) { host = p[0]; port = Number(p[1]); }
    else if (p.length === 4) { host = p[0]; port = Number(p[1]); user = p[2]; pass = p[3]; }
    else if (p.length === 5) { protocol = p[0].toLowerCase(); host = p[1]; port = Number(p[2]); user = p[3]; pass = p[4]; }
    else throw new Error('bad proxy format');
    if (protocol !== 'http' && protocol !== 'https') throw new Error('only HTTP(S) proxies are supported');
  }
  if (!host || /\s/.test(host)) throw new Error('bad proxy host');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('bad proxy port');
  return { protocol, host, port, user, pass };
}

function toUrl(p) {
  const auth = p.user ? `${encodeURIComponent(p.user)}:${encodeURIComponent(p.pass || '')}@` : '';
  return `${p.protocol}://${auth}${p.host}:${p.port}`;
}

function scrubError(e) {
  return String((e && e.message) || e)
    .replace(/\/\/[^@\s/]+@/g, '//[redacted]@')
    .replace(/https?:\/\/[^\s"'<>]+/g, '[url]')
    .replace(/[A-Za-z0-9+/=_-]{28,}/g, '[long-token]')
    .slice(0, 90);
}

async function probe(p, testUrl) {
  const { ProxyAgent, fetch } = require('undici');
  let url;
  try {
    const chosen = testUrl || store.readSettings().proxyTestUrl || PROBE_URL;
    url = await assertPublicUrl(chosen);
  } catch (e) {
    return { healthy: false, latency: 0, error: `test URL rejected: ${e.message}` };
  }
  const t0 = Date.now();
  try {
    const agent = new ProxyAgent(toUrl(p));
    const r = await fetch(url.href, { dispatcher: agent, redirect: 'error', signal: AbortSignal.timeout(10000) });
    // Read at most 64 KiB. Only a syntactically valid IP is ever returned;
    // arbitrary response bodies are never echoed back or persisted.
    const reader = r.body && r.body.getReader ? r.body.getReader() : null;
    let size = 0; const chunks = [];
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 64 * 1024) { try { await reader.cancel(); } catch { /* */ } break; }
        chunks.push(Buffer.from(value));
      }
    }
    const body = Buffer.concat(chunks).toString('utf8');
    let ip = null;
    try { const j = JSON.parse(body); if (j && typeof j.ip === 'string' && net.isIP(j.ip)) ip = j.ip; } catch { /* not JSON */ }
    return { healthy: r.ok, latency: Date.now() - t0, ip };
  } catch (e) {
    return { healthy: false, latency: Date.now() - t0, error: scrubError(e) };
  }
}

async function addProxies(groupId, text, testUrl) {
  const d = load();
  const g = d.groups.find((x) => x.id === groupId);
  if (!g) throw new Error('group not found');
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const parsed = [];
  for (const l of lines) {
    try {
      const p = parseProxy(l);
      if (!g.proxies.some((x) => x.host === p.host && x.port === p.port && x.user === p.user)) parsed.push(p);
    } catch { /* skip bad line */ }
  }
  const CONC = 15;
  for (let i = 0; i < parsed.length; i += CONC) {
    const batch = parsed.slice(i, i + CONC);
    const res = await Promise.all(batch.map((p) => probe(p, testUrl)));
    batch.forEach((p, j) => {
      g.proxies.push({ id: nid('px'), ...p, healthy: res[j].healthy, latency: res[j].latency, ip: res[j].ip || null, error: res[j].error || null });
    });
  }
  save(d);
  return { added: parsed.length, total: g.proxies.length };
}

function removeProxy(groupId, proxyId) {
  const d = load();
  const g = d.groups.find((x) => x.id === groupId);
  if (!g) throw new Error('group not found');
  g.proxies = g.proxies.filter((p) => p.id !== proxyId);
  save(d); return true;
}

async function reprobeGroup(groupId, testUrl) {
  const d = load();
  const g = d.groups.find((x) => x.id === groupId);
  if (!g) throw new Error('group not found');
  const CONC = 15;
  for (let i = 0; i < g.proxies.length; i += CONC) {
    const batch = g.proxies.slice(i, i + CONC);
    const res = await Promise.all(batch.map((p) => probe(p, testUrl)));
    batch.forEach((p, j) => { p.healthy = res[j].healthy; p.latency = res[j].latency; p.ip = res[j].ip || null; p.error = res[j].error || null; });
  }
  save(d);
  return g.proxies.map((p) => ({ id: p.id, host: p.host, port: p.port, healthy: p.healthy, latency: p.latency, ip: p.ip }));
}

function listSafe() {
  const d = load();
  return d.groups.map((g) => ({
    id: g.id, name: g.name, count: g.proxies.length,
    healthy: g.proxies.filter((p) => p.healthy).length,
    proxies: g.proxies.map((p) => ({ id: p.id, host: p.host, port: p.port, protocol: p.protocol, hasAuth: !!p.user, healthy: p.healthy, latency: p.latency, ip: p.ip })),
  }));
}

function getById(proxyId) {
  const d = load();
  for (const g of d.groups) {
    const p = g.proxies.find((x) => x.id === proxyId);
    if (p) return p;
  }
  return null;
}

function agentFor(proxyId) {
  if (!proxyId) return undefined;
  const p = getById(proxyId);
  if (!p) return undefined;
  const { ProxyAgent } = require('undici');
  return new ProxyAgent(toUrl(p));
}

let rr = 0;
function pickFromGroup(groupId) {
  const d = load();
  const g = d.groups.find((x) => x.id === groupId);
  if (!g || !g.proxies.length) return null;
  const healthy = g.proxies.filter((p) => p.healthy);
  const pool = healthy.length ? healthy : g.proxies;
  return pool[rr++ % pool.length];
}

module.exports = { load, save, addGroup, removeGroup, addProxies, removeProxy, reprobeGroup, listSafe, getById, agentFor, parseProxy, toUrl, probe, pickFromGroup };
