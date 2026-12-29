'use strict';

/* ==========================================================================
   Shell: theme, navigation drawer, command palette, global shortcuts.
   Loaded after core.js and before page modules. Functions that depend on page
   modules resolve them at call time.
   ========================================================================== */

const HIDDEN_PAGES = new Set(['eligible', 'nftinv', 'pnl']);
const NAV_ORDER = ['Minting', 'NFT', 'Wallets', 'Identity', 'Research', 'Infra'];
const PAGE_ORDER = ['quick', 'mint', 'war', 'tasks', 'nftview', 'sniper', 'wlcheck', 'projects', 'autoaccept', 'wallets', 'deleg', 'accounts', 'xmod', 'learn', 'proxies', 'rpc', 'chains', 'settings', 'logs'];
const PAGE_KEYWORDS = {
  quick: 'paste contract link detect mint start simple',
  mint: 'advanced evm calldata abi gas preset wallet fcfs signature raw hex seadrop ethereum ink robinhood chain',
  war: 'fcfs battle war mint parallel wallets spam',
  tasks: 'queue active runs jobs scheduler',
  nftview: 'collection manager floor rarity listing pnl portfolio holdings',
  sniper: 'watch listing floor alert auto buy',
  wlcheck: 'whitelist allowlist eligibility checker phases',
  projects: 'saved whitelist projects phases',
  autoaccept: 'offers accept collection bid',
  wallets: 'vault keys generate import export groups balance disperse consolidate',
  deleg: 'delegation eip 7702 revoke approvals scan',
  accounts: 'x twitter google discord proxy tokens identity',
  xmod: 'engagement follow like retweet reply tweet twitter',
  learn: 'research article chain briefs news ethereum eth ink robinhood chain updates',
  proxies: 'proxy pool group test',
  rpc: 'endpoints rpc latency health alchemy',
  chains: 'networks chain id explorer weth custom',
  settings: 'preferences api keys theme appearance vault security',
  logs: 'log output audit security',
};

const PALETTE_ACTION_KEYWORDS = {
  gas: 'calculator profit budget fee',
  theme: 'dark light appearance night',
  lock: 'security vault sign out',
};

/* ---------------- Theme ---------------- */
function syncThemeButtons() {
  const light = currentTheme() === 'light';
  const next = light ? 'night' : 'light';
  const title = light ? 'Switch to night theme' : 'Switch to light theme';
  ['themeBtn', 'lockThemeBtn'].forEach((id) => {
    const b = $(id);
    if (!b) return;
    b.innerHTML = icon(light ? 'moon' : 'sun');
    b.setAttribute('aria-label', title);
    b.title = title;
    b.setAttribute('aria-pressed', String(light));
  });
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', light ? 'light dark' : 'dark light');
}
function setTheme(t, persist) {
  if (t !== 'light' && t !== 'night') t = 'night';
  applyTheme(t);
  syncThemeButtons();
  document.dispatchEvent(new CustomEvent('jaio:theme', { detail: { theme: t } }));
  if (persist !== false && typeof S !== 'undefined' && !S.locked) {
    api('/settings', { theme: t }).catch(() => { /* local preference still saved */ });
  }
}
function toggleTheme() { setTheme(currentTheme() === 'light' ? 'night' : 'light'); }

/* ---------------- Mobile navigation drawer ---------------- */
function navIsMobile() { return window.matchMedia('(max-width: 900px)').matches; }
function setNavOpen(open, opts) {
  const nav = $('nav'), scrim = $('navScrim'), toggle = $('navToggle');
  if (!nav || !toggle) return;
  const mobile = navIsMobile();
  if (open && !mobile) open = false;
  nav.classList.toggle('open', open);
  if (scrim) scrim.classList.toggle('on', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  nav.inert = mobile && !open;
  if (nav.inert) nav.setAttribute('aria-hidden', 'true'); else nav.removeAttribute('aria-hidden');
  if (open) {
    const first = nav.querySelector('button');
    if (first) setTimeout(() => first.focus(), 40);
  } else if (opts && opts.restoreFocus) {
    toggle.focus();
  }
}
function closeNav(opts) { setNavOpen(false, opts); }
function syncNavInert() {
  const nav = $('nav');
  if (!nav) return;
  if (!navIsMobile()) { closeNav(); nav.inert = false; nav.removeAttribute('aria-hidden'); }
  else {
    const open = nav.classList.contains('open');
    nav.inert = !open;
    if (nav.inert) nav.setAttribute('aria-hidden', 'true'); else nav.removeAttribute('aria-hidden');
  }
}

/* ---------------- Command palette ---------------- */
let paletteItems = [];
let paletteFiltered = [];
let paletteIndex = 0;
let palettePrevFocus = null;
let paletteIds = 0;

const EXTRA_CMDS = [
  { id: 'act:gas', kind: 'action', label: 'Gas Profit Calculator', group: 'Actions', icon: 'gas', hint: 'Estimate budget and potential profit', keywords: PALETTE_ACTION_KEYWORDS.gas, run: () => { const b = $('gasCalcBtn'); if (b) b.click(); } },
  { id: 'act:theme', kind: 'action', label: 'Switch theme', group: 'Actions', icon: 'sun', hint: 'Toggle between night and light', keywords: PALETTE_ACTION_KEYWORDS.theme, run: () => toggleTheme() },
  { id: 'act:lock', kind: 'action', label: 'Lock vault', group: 'Actions', icon: 'shield', hint: 'Clear decrypted keys from memory', keywords: PALETTE_ACTION_KEYWORDS.lock, run: () => { const b = $('lockBtn'); if (b) b.click(); } },
];

function buildPaletteItems() {
  const pages = [];
  NAV_ORDER.forEach((group) => {
    Object.entries(PAGES)
      .filter(([k, p]) => p.group === group && !HIDDEN_PAGES.has(k))
      .sort(([a], [b]) => {
        const ai = PAGE_ORDER.indexOf(a), bi = PAGE_ORDER.indexOf(b);
        return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
      })
      .forEach(([k, p]) => {
        pages.push({
          id: 'page:' + k, kind: 'page', key: k, label: p.label, group: p.group, icon: p.icon,
          hint: `Open ${group} page`,
          keywords: `${k} ${group} ${PAGE_KEYWORDS[k] || ''}`,
          run: () => { if (typeof go === 'function') go(k, { focus: true }); },
        });
      });
  });
  return [...pages, ...EXTRA_CMDS];
}

function paletteScore(item, query) {
  if (!query) return item.kind === 'page' ? 10 : 40;
  const q = query.toLowerCase().trim();
  const label = item.label.toLowerCase();
  const hay = `${label} ${item.group.toLowerCase()} ${item.keywords || ''}`.toLowerCase();
  if (label === q) return 0;
  if (label.startsWith(q)) return 1;
  if (label.includes(q)) return 2;
  if (item.group.toLowerCase().startsWith(q)) return 4;
  const tokens = q.split(/\s+/).filter(Boolean);
  const words = hay.split(/[^a-z0-9]+/).filter(Boolean);
  if (tokens.every((t) => words.some((w) => w.startsWith(t)))) return 5;
  // loose subsequence match on the label
  let i = 0;
  for (const ch of label) { if (ch === q[i]) i++; if (i === q.length) return 9; }
  return 99;
}

function renderPalette() {
  const list = $('paletteList');
  if (!list) return;
  const q = ($('paletteInput') || {}).value || '';
  paletteFiltered = paletteItems
    .map((it) => ({ it, score: paletteScore(it, q) }))
    .filter((x) => x.score < 99)
    .sort((a, b) => a.score - b.score || (a.it.kind === b.it.kind ? 0 : a.it.kind === 'page' ? -1 : 1))
    .map((x) => x.it);
  if (paletteIndex >= paletteFiltered.length) paletteIndex = Math.max(0, paletteFiltered.length - 1);
  if (!paletteFiltered.length) {
    list.innerHTML = `<div class="cmdk-empty">${icon('search')}<b>No results</b><span>Try "mint", "wallet", "ink", or "theme".</span></div>`;
    $('paletteInput').removeAttribute('aria-activedescendant');
    return;
  }
  let html = '';
  let lastGroup = '';
  paletteFiltered.forEach((it, idx) => {
    const group = it.kind === 'action' ? 'Actions' : it.group;
    if (group !== lastGroup) { html += `<div class="cmdk-group" role="presentation">${esc(group)}</div>`; lastGroup = group; }
    html += `<div class="cmdk-item${idx === paletteIndex ? ' on' : ''}" id="pal-opt-${idx}" role="option" aria-selected="${idx === paletteIndex}" data-idx="${idx}">
      <span class="cmdk-ic">${icon(it.icon || 'arrow')}</span>
      <span class="cmdk-txt"><b>${esc(it.label)}</b><small>${esc(it.hint || '')}</small></span>
      ${it.kind === 'page' ? '<span class="cmdk-kind">PAGE</span>' : '<span class="cmdk-kind act">ACTION</span>'}
      <span class="cmdk-go">${icon('arrow')}</span>
    </div>`;
  });
  list.innerHTML = html;
  const active = list.querySelector('.cmdk-item.on');
  if (active) {
    $('paletteInput').setAttribute('aria-activedescendant', active.id);
    active.scrollIntoView({ block: 'nearest' });
  }
}

function movePalette(delta) {
  if (!paletteFiltered.length) return;
  paletteIndex = (paletteIndex + delta + paletteFiltered.length) % paletteFiltered.length;
  renderPalette();
}
function runPaletteSelection() {
  const it = paletteFiltered[paletteIndex];
  if (!it) return;
  closePalette(false);
  setTimeout(() => { try { it.run(); } catch { /* */ } }, 10);
}
function openPalette() {
  if (typeof S !== 'undefined' && S.locked) return;
  const p = $('palette');
  if (!p) return;
  palettePrevFocus = document.activeElement;
  paletteItems = buildPaletteItems();
  paletteFiltered = paletteItems.slice();
  paletteIndex = 0;
  const input = $('paletteInput');
  input.value = '';
  p.classList.add('on');
  p.setAttribute('aria-hidden', 'false');
  const app = $('app'); if (app) app.inert = true;
  closeNav();
  renderPalette();
  setTimeout(() => { input.focus(); input.select(); }, 20);
}
function closePalette(restoreFocus) {
  const p = $('palette');
  if (!p || !p.classList.contains('on')) return;
  p.classList.remove('on');
  p.setAttribute('aria-hidden', 'true');
  const app = $('app'); if (app) app.inert = false;
  if (restoreFocus !== false) {
    const target = palettePrevFocus && palettePrevFocus.isConnected ? palettePrevFocus : $('paletteBtn');
    if (target) try { target.focus({ preventScroll: true }); } catch { /* */ }
  }
  palettePrevFocus = null;
}
function paletteIsOpen() { const p = $('palette'); return !!(p && p.classList.contains('on')); }

function initPalette() {
  const p = $('palette'); if (!p) return;
  const input = $('paletteInput'); const list = $('paletteList');
  const btn = $('paletteBtn');
  if (btn) btn.onclick = () => (paletteIsOpen() ? closePalette() : openPalette());
  p.addEventListener('click', (e) => { if (e.target === p) closePalette(); });
  input.addEventListener('input', () => { paletteIndex = 0; renderPalette(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); movePalette(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); movePalette(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); runPaletteSelection(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePalette(); }
    else if (e.key === 'Tab') { e.preventDefault(); input.focus(); }
  });
  list.addEventListener('mousemove', (e) => {
    const row = e.target.closest && e.target.closest('.cmdk-item');
    if (!row) return;
    const idx = Number(row.dataset.idx);
    if (Number.isFinite(idx) && idx !== paletteIndex) { paletteIndex = idx; renderPalette(); }
  });
  list.addEventListener('click', (e) => {
    const row = e.target.closest && e.target.closest('.cmdk-item');
    if (!row) return;
    paletteIndex = Number(row.dataset.idx) || 0;
    runPaletteSelection();
  });
}

function initShell() {
  syncThemeButtons();
  const t1 = $('themeBtn'), t2 = $('lockThemeBtn');
  if (t1) t1.onclick = toggleTheme;
  if (t2) t2.onclick = toggleTheme;

  const toggle = $('navToggle'), scrim = $('navScrim'), nav = $('nav');
  if (toggle) toggle.onclick = () => setNavOpen(!(nav && nav.classList.contains('open')));
  if (scrim) scrim.onclick = () => closeNav({ restoreFocus: true });
  syncNavInert();
  window.addEventListener('resize', syncNavInert);
  const brand = $('brandHome');
  if (brand) brand.addEventListener('click', (e) => {
    e.preventDefault();
    if (typeof go === 'function') go('quick', { focus: true });
  });

  initPalette();

  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (paletteIsOpen()) closePalette(); else openPalette();
      return;
    }
    if (e.key === 'Escape') {
      if (paletteIsOpen()) { e.preventDefault(); closePalette(); return; }
      const modal = $('modal');
      if (modal && modal.classList.contains('on')) return; // core handles modal Escape
      if (navIsMobile() && nav && nav.classList.contains('open')) { e.preventDefault(); closeNav({ restoreFocus: true }); }
      return;
    }
    if (e.key === 'Tab' && navIsMobile() && nav && nav.classList.contains('open')) {
      const f = [...nav.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])')].filter((el) => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initShell, { once: true });
else initShell();
