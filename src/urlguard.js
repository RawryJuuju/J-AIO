'use strict';

/* Shared outbound-URL guard. Rejects non-HTTP(S), credentials, non-standard
   ports, localhost names and non-public addresses (IPv4, IPv6, mapped v4,
   CGNAT, NAT64, 6to4/Teredo). DNS is resolved and every answer is checked;
   callers should still pin the validated address where practical and always
   set redirect / timeout / response-size limits. */

const net = require('net');
const dns = require('dns').promises;

function isPrivateIp(ip) {
  const value = String(ip || '').trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  if (net.isIPv4(value)) {
    const p = value.split('.').map(Number);
    if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    return p[0] === 0 || p[0] === 10 || p[0] === 127
      || (p[0] === 100 && p[1] >= 64 && p[1] <= 127)            // CGNAT 100.64/10
      || (p[0] === 169 && p[1] === 254)                          // link-local
      || (p[0] === 192 && p[1] === 0 && p[2] === 0)             // IETF protocol assignments
      || (p[0] === 192 && p[1] === 0 && p[2] === 2)             // TEST-NET-1
      || (p[0] === 198 && (p[1] === 18 || p[1] === 19))         // benchmarking
      || (p[0] === 198 && p[1] === 51 && p[2] === 100)          // TEST-NET-2
      || (p[0] === 203 && p[1] === 0 && p[2] === 113)           // TEST-NET-3
      || (p[0] === 172 && p[1] >= 16 && p[1] <= 31)             // private
      || (p[0] === 192 && p[1] === 168)                         // private
      || p[0] >= 224;                                           // multicast + reserved
  }
  if (!net.isIPv6(value)) return true;
  const b = v6Bytes(value);
  if (!b) return true;
  const zero = (a, z) => b.slice(a, z).every((x) => x === 0);
  const v4 = (o) => `${b[o]}.${b[o + 1]}.${b[o + 2]}.${b[o + 3]}`;
  // unspecified :: and loopback ::1
  if (zero(0, 16) || (zero(0, 15) && b[15] === 1)) return true;
  // IPv4-mapped ::ffff:a.b.c.d
  if (zero(0, 10) && b[10] === 0xff && b[11] === 0xff) return isPrivateIp(v4(12));
  // IPv4-compatible ::a.b.c.d (deprecated but still parsed by stacks)
  if (zero(0, 12)) return isPrivateIp(v4(12));
  // NAT64 well-known 64:ff9b::/96 and local-use 64:ff9b:1::/48
  if (b[0] === 0x00 && b[1] === 0x64 && b[2] === 0xff && b[3] === 0x9b) {
    if (zero(4, 12)) return isPrivateIp(v4(12));
    if (b[4] === 0x00 && b[5] === 0x01) return true;
  }
  // 6to4 2002::/16 embeds an IPv4 address in bytes 2..5; Teredo 2001::/32 is
  // tunneled IPv6 with embedded addresses, treat both as non-public.
  if (b[0] === 0x20 && b[1] === 0x02) return isPrivateIp(`${b[2]}.${b[3]}.${b[4]}.${b[5]}`);
  if (b[0] === 0x20 && b[1] === 0x01 && b[2] === 0x00 && b[3] === 0x00) return true;
  // Unique-local fc00::/7, link-local fe80::/10, multicast ff00::/8
  if ((b[0] & 0xfe) === 0xfc || (b[0] === 0xfe && (b[1] & 0xc0) === 0x80) || b[0] === 0xff) return true;
  // Documentation 2001:db8::/32, discard-only 100::/64, benchmarking 2001:2::/48
  if (b[0] === 0x20 && b[1] === 0x01 && b[2] === 0x0d && b[3] === 0xb8) return true;
  if (b[0] === 0x01 && b[1] === 0x00 && zero(2, 8)) return true;
  if (b[0] === 0x20 && b[1] === 0x01 && b[2] === 0x00 && b[3] === 0x02) return true;
  return false;
}

function v6Bytes(ip) {
  let s = ip;
  const tail = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (tail) {
    const p = tail[1].split('.').map(Number);
    if (p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    s = s.slice(0, -tail[1].length) + ((p[0] << 8) | p[1]).toString(16) + ':' + ((p[2] << 8) | p[3]).toString(16);
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  if (halves.length === 1 && left.length !== 8) return null;
  const missing = 8 - left.length - right.length;
  if (missing < 0 || (halves.length === 2 && missing < 1)) return null;
  const parts = [...left, ...Array(missing).fill('0'), ...right];
  if (parts.length !== 8 || parts.some((x) => !/^[0-9a-f]{1,4}$/.test(x))) return null;
  const out = [];
  for (const p of parts) { const n = parseInt(p, 16); out.push((n >> 8) & 0xff, n & 0xff); }
  return out;
}

async function assertPublicUrl(raw) {
  let u;
  try { u = new URL(String(raw)); } catch { throw new Error('invalid URL'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('only http/https URLs are supported');
  if (u.username || u.password) throw new Error('URL credentials are not allowed');
  if (u.port && !((u.protocol === 'https:' && u.port === '443') || (u.protocol === 'http:' && u.port === '80'))) throw new Error('non-standard URL ports are not allowed');
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase().split('%')[0];
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.home.arpa')) throw new Error('local hostnames are not allowed');
  let ips;
  if (net.isIP(host)) ips = [host];
  else {
    try { ips = (await dns.lookup(host, { all: true, verbatim: true })).map((x) => x.address); }
    catch { throw new Error('host could not be resolved'); }
  }
  if (!ips.length) throw new Error('host could not be resolved');
  if (ips.some(isPrivateIp)) throw new Error('private network addresses are not allowed');
  return u;
}

function isDiscordWebhookUrl(raw) {
  try {
    const u = new URL(String(raw));
    const host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && !u.username && !u.password && !u.port
      && ['discord.com', 'ptb.discord.com', 'canary.discord.com'].includes(host)
      && /^\/api\/webhooks\/\d+\/[\w-]+$/.test(u.pathname);
  } catch { return false; }
}

module.exports = { isPrivateIp, assertPublicUrl, isDiscordWebhookUrl };
