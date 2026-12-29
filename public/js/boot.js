'use strict';

async function stopRun(id, isSol) {
  try {
    await api(isSol ? '/sol/stop' : '/mint/stop', { runId: id });
    warn('Stopped', id);
  } catch (e) { err('Stop failed', e.message); }
}

const PAGE_ELS = {};
let gasTimer = null;
let clockTimer = null;
let tasksTimer = null;
let idleTimer = null;
let lastUserActivity = Date.now();
let idleBound = false;
let lockCountdownTimer = null;

/* ---------------- navigation ---------------- */
function renderNav() {
  const nav = $('nav');
  if (!nav) return;
  const groups = {};
  Object.entries(PAGES).filter(([k]) => !HIDDEN_PAGES.has(k)).forEach(([k, p]) => {
    (groups[p.group] = groups[p.group] || []).push([k, p]);
  });
  const item = ([k, p]) => `<button type="button" data-p="${esc(k)}" title="${esc(p.label)}"${S.page === k ? ' class="on" aria-current="page"' : ''}>
    <span class="ic">${icon(p.icon || 'arrow')}</span><span class="nl">${esc(p.label)}</span>${k === 'learn' ? '<span class="nnew">NEW</span>' : ''}
  </button>`;
  const sections = NAV_ORDER.filter((g) => groups[g]).map((g) => {
    const items = groups[g].slice().sort(([a], [b]) => {
      const ai = PAGE_ORDER.indexOf(a), bi = PAGE_ORDER.indexOf(b);
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    });
    const label = `<div class="grp"><span>${esc(g)}</span></div>`;
    return `<section class="nav-sec" aria-label="${esc(g)}">${label}${items.map(item).join('')}</section>`;
  }).join('');

  nav.innerHTML = `<div class="nav-mobile-head">
      <span>Navigation</span>
      <button type="button" class="icon-btn" id="navClose" aria-label="Close navigation">${icon('close')}</button>
    </div>
    <div class="nav-scroll">${sections}</div>
    <div class="nav-foot">
      <span class="nav-shield" aria-hidden="true">${icon('shield')}</span>
      <div><b>Local workspace</b><small>Loopback only &middot; v${esc(S.version || '1.0.0')}</small></div>
    </div>`;

  qa('nav button[data-p]').forEach((b) => {
    b.onclick = () => { go(b.dataset.p, { focus: true }); closeNav(); };
  });
  const nc = $('navClose'); if (nc) nc.onclick = () => closeNav({ restoreFocus: true });
  if (typeof syncNavInert === 'function') syncNavInert();
}

function hidePage(el) {
  // Pages are kept alive, so only run the cheap hide hook here. _cleanup is
  // reserved for full teardown (lock / session expiry) when timers must stop.
  const h = el._hide;
  if (h) { try { h(); } catch { /* ignore */ } }
}
function showPage(el) {
  if (el._show) { try { el._show(); } catch { /* ignore */ } }
}

function normaliseHash() {
  return location.hash.replace(/^#\/?/, '');
}

function go(key, opts) {
  opts = opts || {};
  if (!PAGES[key] || HIDDEN_PAGES.has(key)) return false;
  const main = $('main');
  if (!main) return false;
  const prevKey = S.page;
  if (prevKey && prevKey !== key && PAGE_ELS[prevKey]) {
    hidePage(PAGE_ELS[prevKey]);
    PAGE_ELS[prevKey].classList.add('off');
    PAGE_ELS[prevKey].style.display = 'none';
  }
  S.page = key;
  qa('#nav button[data-p]').forEach((b) => {
    const on = b.dataset.p === key;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });

  let el = PAGE_ELS[key];
  if (!el) {
    el = document.createElement('div');
    el.className = 'page on';
    el.dataset.page = key;
    el.dataset.group = PAGES[key].group || '';
    main.appendChild(el);
    try { PAGES[key].render(el); associateLabels(el); markPageHeading(el); }
    catch (e) {
      el.innerHTML = `<div class="failbox">${icon('warn')} <div><b>This page failed to render.</b><br>${esc(e.message)}</div></div>`;
      console.error(e);
    }
    PAGE_ELS[key] = el;
  } else {
    el.classList.remove('off');
    el.style.display = '';
    showPage(el);
  }
  main.classList.toggle('has-selbar', !!el.querySelector('.selbar:not(.hide)'));
  main.setAttribute('aria-label', `${PAGES[key].label} page`);
  document.title = `${PAGES[key].label} | J-AIO`;
  if (prevKey !== key) main.scrollTop = 0;
  if (opts.replaceHash) {
    try { history.replaceState(null, '', '#' + key); } catch { /* file mode */ }
  } else if (normaliseHash() !== key) {
    location.hash = key;
  }
  if (opts.focus) requestAnimationFrame(() => { try { main.focus({ preventScroll: true }); } catch { /* */ } });
  return true;
}

window.addEventListener('hashchange', () => {
  if (S.locked) return;
  const h = normaliseHash();
  if (h && PAGES[h] && !HIDDEN_PAGES.has(h)) { if (h !== S.page) go(h); }
  else if (h) { warn('Page not found', h); go('quick', { replaceHash: true }); }
});

/* ---------------- data loading ---------------- */
async function loadAll() {
  const [st, we, ws, wb, ac, px, rp] = await Promise.all([
    api('/state'), api('/wallets?kind=evm'), api('/wallets?kind=sol'), api('/wallets?kind=btc'),
    api('/accounts'), api('/proxies'), api('/rpc'),
  ]);
  S.chains = st.chains || []; S.settings = st.settings || {}; S.version = st.version || S.version;
  S.wallets.evm = we.wallets || []; S.wgroups.evm = we.groups || [];
  S.wallets.sol = ws.wallets || []; S.wgroups.sol = ws.groups || [];
  S.wallets.btc = wb.wallets || []; S.wgroups.btc = wb.groups || [];
  S.accounts = ac.accounts || []; S.agroups = ac.groups || [];
  S.proxies = px || []; S.rpcs = rp || [];
  S.idleLockMinutes = st.idleLockMinutes == null ? 15 : Number(st.idleLockMinutes);
}

/* ---------------- header telemetry ---------------- */
async function tickGas() {
  try {
    const chain = ($('hChain') && $('hChain').value) || 'ethereum';
    const g = await api('/gas', { chain, gasLimit: 200000, nftCount: 1, pricePerNft: 0 });
    $('hGwei').textContent = fx(g.currentGwei, 2);
    if (g.ethUsd) { S.ethUsd = g.ethUsd; $('hEth').textContent = '$' + num(g.ethUsd, 0); }
    if (g.usdIdr) S.usdIdr = g.usdIdr;
  } catch { /* offline or transient; keep previous */ }
}

function initGasChain() {
  const hc = $('hChain');
  if (!hc || !S.chains.length) return;
  const featured = ['ethereum', 'ink', 'robinhood'];
  const visible = S.chains.filter((c) => !c.hidden || featured.includes(c.key));
  const ordered = [
    ...featured.map((k) => visible.find((c) => c.key === k)).filter(Boolean),
    ...visible.filter((c) => !featured.includes(c.key)),
  ];
  hc.innerHTML = ordered.map((c) => `<option value="${esc(c.key)}">${esc(c.name)}</option>`).join('');
  const saved = localStorage.getItem('jaio-hchain');
  if (saved && [...hc.options].some((o) => o.value === saved)) hc.value = saved;
  hc.onchange = () => { localStorage.setItem('jaio-hchain', hc.value); tickGas(); };
}

function tickClock() {
  const el = $('hClock');
  if (el) {
    try {
      el.textContent = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
      }).format(new Date());
    } catch { el.textContent = new Date().toLocaleTimeString('en-GB', { hour12: false }); }
  }
}

async function refreshPanic() {
  const b = $('panicBtn'); if (!b) return;
  try {
    const list = await api('/tasks');
    const active = (list || []).filter(taskActive).length;
    gate(b, active > 0, 'No active runs');
    b.title = active > 0 ? `${active} active run(s). Stop everything.` : 'No active runs';
  } catch { /* keep previous state on transient errors */ }
}

function markUserActivity() {
  if (!S.locked) lastUserActivity = Date.now();
}
function startIdleWatch() {
  if (idleTimer) { clearInterval(idleTimer); idleTimer = null; }
  const minutes = Number(S.idleLockMinutes || 0);
  if (!idleBound) {
    idleBound = true;
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) => {
      document.addEventListener(ev, markUserActivity, { passive: true, capture: true });
    });
  }
  lastUserActivity = Date.now();
  if (minutes <= 0) return;
  const limit = minutes * 60 * 1000;
  idleTimer = setInterval(() => {
    if (S.locked || Date.now() - lastUserActivity < limit) return;
    if (typeof lockVault === 'function') lockVault('Vault locked after inactivity. Enter your master password to resume.');
  }, 5000);
}

function startTimers() {
  stopTimers();
  tickGas();
  tickClock();
  refreshPanic();
  startIdleWatch();
  gasTimer = setInterval(tickGas, 30000);
  tasksTimer = setInterval(refreshPanic, 15000);
  clockTimer = setInterval(tickClock, 1000);
}
function stopTimers() {
  if (gasTimer) { clearInterval(gasTimer); gasTimer = null; }
  if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
  if (tasksTimer) { clearInterval(tasksTimer); tasksTimer = null; }
  if (idleTimer) { clearInterval(idleTimer); idleTimer = null; }
  if (lockCountdownTimer) { clearInterval(lockCountdownTimer); lockCountdownTimer = null; }
}

/* ---------------- session lifecycle ---------------- */
function setFirstRun(first) {
  const cw = $('confirmWrap'); if (cw) cw.hidden = !first;
  const lbl = $('unlockLabel'); if (lbl) lbl.textContent = first ? 'Create vault' : 'Unlock vault';
  const title = $('lockTitle'); if (title) title.textContent = first ? 'Create your vault' : 'Unlock your vault';
  const sub = document.querySelector('.lock-card-sub');
  if (sub) sub.textContent = first ? 'Choose a strong password. It encrypts every key and token on this machine.' : 'Your password decrypts keys for this session only.';
  const pw = $('mpw');
  if (pw) {
    pw.autocomplete = first ? 'new-password' : 'current-password';
    pw.placeholder = first ? 'At least 8 characters' : 'Enter master password';
  }
  const pw2 = $('mpw2');
  if (pw2) pw2.autocomplete = 'new-password';
}

function teardownApp() {
  stopTimers();
  if (typeof stopSSE === 'function') stopSSE();
  if (typeof closeModal === 'function') closeModal();
  if (typeof closePalette === 'function') closePalette(false);
  if (typeof closeNav === 'function') closeNav();
  if (typeof SSE_SUBS !== 'undefined') SSE_SUBS.clear();
  Object.keys(PAGE_ELS).forEach((k) => {
    const el = PAGE_ELS[k];
    try { if (el._hide) el._hide(); } catch { /* ignore */ }
    try { if (el._cleanup) el._cleanup(); } catch { /* ignore */ }
    delete PAGE_ELS[k];
  });
  const main = $('main'); if (main) main.innerHTML = '';
  const toasts = $('toasts'); if (toasts) toasts.innerHTML = '';
  S.page = null;
  const app = $('app'); if (app) app.classList.remove('on', 'has-selbar');
}

function onSessionExpired(reason) {
  S.locked = true;
  const lockEl = $('lock');
  const app = $('app');
  if (lockEl && lockEl.style.display === 'flex' && app && !app.classList.contains('on')) return; // already on lock screen
  teardownApp();
  setFirstRun(false);
  showLock(reason === 'vault locked' ? 'Vault locked. Enter your master password to continue.' : 'Session ended. Enter your master password to continue.');
}

async function lockVault(reason) {
  let failed = null;
  try { await api('/lock', {}); }
  catch (e) { if (!/session|locked|401/i.test(String(e.message || ''))) failed = e; }
  if (failed) { err('Lock failed', failed.message); return false; }
  sessionStorage.removeItem('jaio-session');
  S.locked = true;
  S.initialized = true;
  teardownApp();
  setFirstRun(false);
  showLock(reason || 'Vault locked. Enter your master password to continue.');
  return true;
}
window.lockVault = lockVault;
window.onSessionExpired = onSessionExpired;

async function afterUnlock() {
  S.locked = false;
  hideLock();
  await loadAll();
  setFirstRun(false);
  renderNav();
  initGasChain();
  startSSE();
  startTimers();
  initGasCalculator();
  if (typeof syncThemeButtons === 'function') syncThemeButtons();
  const h = normaliseHash();
  if (h && PAGES[h] && !HIDDEN_PAGES.has(h)) go(h, { replaceHash: true, focus: true });
  else go('quick', { replaceHash: true, focus: true });
}

async function boot() {
  let st;
  try { st = await api('/state'); }
  catch (e) {
    $('lockHint').textContent = 'Server unreachable. Start J-AIO, then refresh this page.';
    const b = $('unlockBtn'); if (b) b.disabled = true;
    return;
  }
  S.chains = st.chains || []; S.settings = st.settings || {}; S.version = st.version || '1.0.0';
  S.initialized = !!st.initialized;
  const ver = $('lockVer'); if (ver) ver.textContent = S.version;

  if (!st.initialized) {
    S.locked = true;
    setFirstRun(true);
    showLock('');
    $('lockHint').innerHTML = 'First run. Pick a master password (at least 8 characters). It encrypts every key and token with AES-256-GCM. There is no recovery if you lose it.';
    setTimeout(() => { const p = $('mpw'); if (p) p.focus(); }, 40);
    return;
  }

  setFirstRun(false);
  if (!st.locked) {
    const tok = sessionStorage.getItem('jaio-session');
    if (tok) {
      try { await api('/session/check', {}); await afterUnlock(); return; }
      catch (e) { sessionStorage.removeItem('jaio-session'); /* fall through to lock */ }
    }
    showLock('Vault is open on this server. Enter your master password to start a session in this tab.');
  } else {
    showLock('Enter your master password to decrypt the vault.');
  }
  setTimeout(() => { const p = $('mpw'); if (p) p.focus(); }, 40);
}

/* ---------------- lock screen events ---------------- */
const unlockForm = $('unlockForm');
if (unlockForm) {
  unlockForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const first = !S.initialized;
    const pw = $('mpw').value;
    const errEl = $('lockErr'); const pwEl = $('mpw');
    errEl.textContent = ''; pwEl.removeAttribute('aria-invalid');
    if (!pw) { errEl.textContent = 'Enter your master password.'; pwEl.setAttribute('aria-invalid', 'true'); pwEl.focus(); return; }
    if (first && pw.length < 8) { errEl.textContent = 'Use at least 8 characters for your master password.'; pwEl.setAttribute('aria-invalid', 'true'); pwEl.focus(); return; }
    if (first && pw !== $('mpw2').value) { errEl.textContent = 'Passwords do not match. Re-enter the confirmation.'; $('mpw2').setAttribute('aria-invalid', 'true'); $('mpw2').focus(); return; }
    const b = $('unlockBtn');
    const label = $('unlockLabel');
    b.disabled = true; b.setAttribute('aria-busy', 'true');
    if (label) label.textContent = first ? 'Creating vault...' : 'Unlocking...';
    let lockoutSec = 0;
    try {
      const unlockResult = await api('/unlock', { password: pw });
      if (unlockResult.sessionToken) sessionStorage.setItem('jaio-session', unlockResult.sessionToken);
      $('mpw').value = ''; const p2 = $('mpw2'); if (p2) p2.value = '';
      S.initialized = true;
      setFirstRun(false);
      await afterUnlock();
      ok(first ? 'Vault created' : 'Vault unlocked', first ? 'Encrypted vault ready. Add wallets to begin.' : 'Session started for this tab.');
    } catch (err2) {
      const msg = String(err2.message || 'Unlock failed.');
      const m = msg.match(/(?:try again in|wait)\s*(\d+)\s*s/i);
      if (m) lockoutSec = Math.max(1, Number(m[1]));
      pwEl.setAttribute('aria-invalid', 'true');
      errEl.textContent = lockoutSec ? `Too many failed attempts. Try again in ${lockoutSec}s.` : msg;
      if (!lockoutSec) pwEl.select();
    } finally {
      b.removeAttribute('aria-busy');
      if (lockoutSec > 0) {
        let left = lockoutSec;
        if (lockCountdownTimer) clearInterval(lockCountdownTimer);
        b.disabled = true;
        if (label) label.textContent = `Try again in ${left}s`;
        lockCountdownTimer = setInterval(() => {
          left -= 1;
          if (left <= 0) {
            clearInterval(lockCountdownTimer); lockCountdownTimer = null;
            b.disabled = false;
            if (label) label.textContent = S.initialized ? 'Unlock vault' : 'Create vault';
            errEl.textContent = '';
            pwEl.removeAttribute('aria-invalid'); pwEl.focus();
          } else {
            if (label) label.textContent = `Try again in ${left}s`;
            errEl.textContent = `Too many failed attempts. Try again in ${left}s.`;
          }
        }, 1000);
      } else {
        b.disabled = false;
        if (label) label.textContent = S.initialized ? 'Unlock vault' : 'Create vault';
        if (first && S.initialized) setFirstRun(false);
      }
    }
  });
  const pwInput = $('mpw'), pw2Input = $('mpw2');
  if (pwInput) pwInput.addEventListener('input', () => { pwInput.removeAttribute('aria-invalid'); const e = $('lockErr'); if (e) e.textContent = ''; });
  if (pw2Input) pw2Input.addEventListener('input', () => { pw2Input.removeAttribute('aria-invalid'); const e = $('lockErr'); if (e) e.textContent = ''; });
}

const eyeBtn = $('eyeBtn');
if (eyeBtn) eyeBtn.onclick = () => {
  const i = $('mpw'); if (!i) return;
  const on = i.type === 'password';
  i.type = on ? 'text' : 'password';
  const i2 = $('mpw2'); if (i2) i2.type = i.type;
  eyeBtn.setAttribute('aria-label', on ? 'Hide password' : 'Show password');
  eyeBtn.setAttribute('aria-pressed', String(on));
  eyeBtn.title = on ? 'Hide password' : 'Show password';
  i.focus();
};

const lockBtn = $('lockBtn');
if (lockBtn) lockBtn.onclick = () => { lockVault().then((okLock) => { if (okLock) ok('Vault locked', 'Decrypted keys cleared from memory.'); }); };

const panicBtn = $('panicBtn');
if (panicBtn) panicBtn.onclick = () => confirmBox('Stop all runs?',
  'Every active mint, sniper, X and automation run will be halted. Transactions already broadcast cannot be recalled.',
  async () => {
    try {
      const r = await api('/tasks/stop-all', {});
      if (r.stopped) warn('Stopped', `${r.stopped} task(s) halted.`); else warn('Nothing to stop', 'All runs had already finished.');
      await refreshPanic();
    } catch (e) { err('Stop failed', e.message); }
  }, 'Stop everything');

boot();
