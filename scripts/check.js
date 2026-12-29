#!/usr/bin/env node
'use strict';

/* Zero-dependency repository smoke check: syntax, JSON assets, required files
   and a small accidental-secret scan. Run with `npm run check`. */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const problems = [];
let jsChecked = 0;
let jsonChecked = 0;

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'data' || name === 'logs') continue;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function rel(p) { return path.relative(ROOT, p).replace(/\\/g, '/'); }

// 1. JavaScript syntax
for (const base of ['src', 'public/js', 'scripts']) {
  const full = path.join(ROOT, base);
  if (!fs.existsSync(full)) continue;
  for (const file of walk(full, []).filter((f) => f.endsWith('.js'))) {
    jsChecked++;
    const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (r.status !== 0) problems.push(`syntax ${rel(file)}: ${(r.stderr || '').trim().split('\n')[0]}`);
  }
}

// 2. JSON assets
for (const file of ['package.json', 'package-lock.json', 'public/data/chain-briefs.json', 'src/batchSender.artifact.json']) {
  const full = path.join(ROOT, file);
  try { JSON.parse(fs.readFileSync(full, 'utf8')); jsonChecked++; }
  catch (e) { problems.push(`json ${file}: ${e.message}`); }
}

// 3. Required runtime files
const required = [
  'src/server.js', 'src/store.js', 'src/chains.js', 'src/rpc.js',
  'public/index.html', 'public/style.css', 'public/refresh.css',
  'public/js/core.js', 'public/js/shell.js', 'public/js/boot.js', 'public/js/learn.js',
  'public/data/chain-briefs.json',
  'public/fonts/Poppins-Regular.ttf', 'public/fonts/Poppins-Medium.ttf',
  'public/fonts/Poppins-SemiBold.ttf', 'public/fonts/Poppins-Bold.ttf', 'public/fonts/OFL.txt',
  'docs/CHAIN-BRIEF-2026-12.md', 'docs/RELEASE-NOTES-2026-12-29.md', 'README.md',
];
for (const file of required) if (!fs.existsSync(path.join(ROOT, file))) problems.push(`missing ${file}`);

// 4. Accidental secrets / local paths in source and docs (no value is printed)
const SCAN_DIRS = ['src', 'public', 'scripts', 'docs'];
const SKIP_EXT = new Set(['.ttf', '.woff', '.woff2', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico']);
const SECRET_PATTERNS = [
  ['alchemy key URL', /alchemy\.com\/v2\/[A-Za-z0-9_-]{20,}/],
  ['QA password', new RegExp('jaio-test' + '-pass', 'i')],
  ['local Windows user path', /[A-Za-z]:\\\\Users\\\\[A-Za-z0-9._-]+/],
  ['local Unix user path', /\/Users\/[A-Za-z0-9._-]+\//],
  ['private key block', /BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/],
];
let scanned = 0;
for (const base of SCAN_DIRS) {
  const full = path.join(ROOT, base);
  if (!fs.existsSync(full)) continue;
  for (const file of walk(full, [])) {
    if (!['.js', '.html', '.css', '.md', '.json', '.py', '.sol'].includes(path.extname(file).toLowerCase())) continue;
    if (SKIP_EXT.has(path.extname(file).toLowerCase())) continue;
    const text = fs.readFileSync(file, 'utf8');
    scanned++;
    for (const [label, re] of SECRET_PATTERNS) {
      const m = text.match(re);
      if (m) problems.push(`${label} in ${rel(file)} (value redacted)`);
    }
  }
}
// Explicitly ensure package.json and lockfile do not carry mirror-only hosts.
const lock = fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8');
if (!lock.includes('https://registry.npmjs.org/')) problems.push('package-lock.json has no registry.npmjs.org entries');
if (/mirrors\.tencentyun\.com/.test(lock)) problems.push('package-lock.json still points at mirrors.tencentyun.com');

console.log(`J-AIO check: ${jsChecked} JS files, ${jsonChecked} JSON files, ${scanned} text files scanned.`);
if (problems.length) {
  console.error(`FAIL (${problems.length})`);
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}
console.log('PASS');
