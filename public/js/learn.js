'use strict';

/* Chain briefs: a small research reader inside J-AIO. Content lives in
   public/data/chain-briefs.json so it can be updated without touching code. */

page('learn', {
  label: 'Chain Briefs', group: 'Research', icon: 'learn',
  render(el) {
    el.innerHTML = `
      <div class="learn-head">
        <div class="learn-head-main">
          <div class="eyebrow">RESEARCH DESK <span class="sep">/</span> <span id="learnEdition">DECEMBER 2026</span></div>
          <h2 class="pt">Chain briefs</h2>
          <p class="ps">What changed on Ethereum, Ink and Robinhood Chain, why it matters for your next mint, and what J-AIO now handles for you.</p>
        </div>
        <div class="learn-meta" id="learnMeta" aria-live="polite"></div>
      </div>
      <div class="learn-tabs" id="learnTabs" role="tablist" aria-label="Chain briefs"></div>
      <div id="learnPanel" class="learn-panel" role="tabpanel" tabindex="0"></div>
      <div class="learn-foot" id="learnFoot"></div>`;

    let DATA = null;
    let active = 'ethereum';
    const gas = {};
    const LOAD_ERR = (msg) => `<div class="failbox">${icon('warn')}<div><b>Chain briefs are unavailable.</b><br>${esc(msg)}</div></div>`;

    function chainByKey(k) { return (DATA && DATA.chains || []).find((c) => c.key === k); }
    function chainColor(key) {
      return key === 'ethereum' ? '#8ea2ff' : key === 'ink' ? '#9b8cff' : key === 'robinhood' ? '#4fe0ab' : 'var(--accent)';
    }
    function externalLink(href, label, cls) {
      return `<a class="${cls || 'ext-link'}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('external')}</a>`;
    }
    function renderInline(s) {
      // Minimal inline markup for authored copy: **bold**, `code`, [label](url).
      return esc(s)
        .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    }
    function renderBlocks(sec) {
      let html = '';
      (sec.paragraphs || []).forEach((p) => { html += `<p>${renderInline(p)}</p>`; });
      if (sec.bullets && sec.bullets.length) {
        html += `<ul class="brief-list">${sec.bullets.map((b) => `<li>${renderInline(b)}</li>`).join('')}</ul>`;
      }
      if (sec.note) {
        const k = sec.note.kind || 'info';
        html += `<div class="${k === 'warn' ? 'warnbox' : k === 'ok' ? 'okbox' : 'infobox'} brief-note">${icon(k === 'warn' ? 'warn' : k === 'ok' ? 'check' : 'info')}<div>${renderInline(sec.note.text || noteText(sec.note))}</div></div>`;
      }
      return html;
    }
    function noteText(n) { return typeof n === 'string' ? n : ''; }

    function gasLabel(key) {
      const g = gas[key];
      if (!g) return '<span class="mut">checking</span>';
      if (g.error) return '<span class="mut">live feed unavailable</span>';
      return `${fx(g.currentGwei, 2)} <small>gwei</small>`;
    }

    function renderTabs() {
      const tabs = $('learnTabs');
      tabs.innerHTML = (DATA.chains || []).map((c) => {
        const on = c.key === active;
        return `<button type="button" role="tab" id="learnTab-${esc(c.key)}" aria-controls="learnPanel" aria-selected="${on}" tabindex="${on ? '0' : '-1'}" data-chain="${esc(c.key)}" class="${on ? 'on' : ''}" style="--chain:${chainColor(c.key)}">
          <span class="chain-sigil ${esc(c.key === 'ethereum' ? 'eth' : c.key === 'ink' ? 'ink' : 'rh')}" aria-hidden="true"></span>
          <span class="lt-main"><b>${esc(c.short || c.name)}</b><small>${esc(c.kicker || '')}</small></span>
          <span class="lt-gas" data-gas="${esc(c.key)}">${gasLabel(c.key)}</span>
        </button>`;
      }).join('');
      qa('#learnTabs button').forEach((b) => {
        b.onclick = () => { active = b.dataset.chain; renderTabs(); renderChain(); };
        b.onkeydown = (e) => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          e.preventDefault();
          const list = DATA.chains || [];
          let i = list.findIndex((c) => c.key === active);
          i = (i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length;
          active = list[i].key;
          renderTabs(); renderChain();
          const nb = $('learnTab-' + active); if (nb) nb.focus();
        };
      });
    }

    function renderChain() {
      const c = chainByKey(active);
      const panel = $('learnPanel');
      if (!c) { panel.innerHTML = ''; return; }
      const tldr = (c.tldr || []).map((t) => `<li>${renderInline(t)}</li>`).join('');
      const sections = (c.sections || []).map((sec) => `<section class="brief-sec">
        <h3>${esc(sec.title)}</h3>${renderBlocks(sec)}</section>`).join('');
      const snap = (c.snapshot || []).map((row) => `<div class="snap-row"><span>${esc(row.k)}</span><b class="${row.mono ? 'mono' : ''}">${row.copy ? `<button type="button" class="copyval" data-copy="${esc(row.v)}" title="Copy ${esc(row.k)}"><span class="sr">Copy </span>${esc(row.v)}${icon('copy')}</button>` : (row.url ? externalLink(row.url, row.v, 'snap-link') : esc(row.v))}</b></div>`).join('');
      const sources = (c.sources || []).map((s) => `<li>${externalLink(s.url, s.title)}<span class="src-meta">${esc(s.publisher || '')}${s.date ? ` &middot; ${esc(s.date)}` : ''}</span></li>`).join('');
      const shipped = (c.j_aio || []).map((x) => `<li>${renderInline(x)}</li>`).join('');
      const watch = (c.watch || []).length ? `<section class="brief-sec"><h3>Dates to watch</h3><div class="watch-list">${c.watch.map((w) => `<div class="watch-row"><span class="watch-date">${esc(w.when || 'TBD')}</span><div><b>${esc(w.what)}</b>${w.note ? `<small>${esc(w.note)}</small>` : ''}</div></div>`).join('')}</div></section>` : '';

      panel.innerHTML = `
        <div class="brief-layout">
          <article class="brief-main">
            <div class="brief-hero">
              <div class="brief-hero-top">
                <span class="brief-sigil" style="--chain:${chainColor(c.key)}"><span class="chain-sigil ${esc(c.key === 'ethereum' ? 'eth' : c.key === 'ink' ? 'ink' : 'rh')}" aria-hidden="true"></span></span>
                <div class="brief-hero-txt">
                  <div class="eyebrow">${esc((c.kicker || '').toUpperCase())}</div>
                  <h3>${esc(c.headline || c.name)}</h3>
                </div>
                <span class="verified-badge" title="Chain facts and endpoints verified on this date">${icon('shield')} Verified ${esc(c.verified || DATA.updated || '')}</span>
              </div>
              <p class="brief-standfirst">${renderInline(c.standfirst || '')}</p>
              <div class="brief-actions">
                <button type="button" class="btn sm pri" data-gomint="${esc(c.key)}">${icon('mint')} Open EVM Mint on ${esc(c.short || c.name)}</button>
                ${c.explorer ? externalLink(c.explorer, 'Open explorer', 'btn sm ghost') : ''}
                ${c.docs ? externalLink(c.docs, 'Official docs', 'btn sm ghost') : ''}
              </div>
            </div>
            <div class="tldr">
              <div class="tldr-label">${icon('bolt')} Operator's take</div>
              <ul>${tldr}</ul>
            </div>
            ${sections}
            ${watch}
            ${shipped ? `<section class="brief-sec brief-shipped"><h3>${icon('spark')} What J-AIO does with this</h3><ul class="brief-list">${shipped}</ul></section>` : ''}
            <section class="brief-sec brief-sources-sec">
              <h3>Sources <span class="src-count">${(c.sources || []).length}</span></h3>
              <ol class="brief-sources">${sources}</ol>
            </section>
          </article>
          <aside class="brief-aside" aria-label="Chain snapshot">
            <div class="snap-card">
              <div class="snap-head"><span>Network snapshot</span><span class="live-pill"><span class="pulse-dot"></span> Live</span></div>
              <div class="snap-gas"><div><span>Gas right now</span><small>200k limit estimate</small></div><b id="learnGasNow" data-gas="${esc(c.key)}">${gasLabel(c.key)}</b></div>
              <div class="snap-body">${snap}</div>
            </div>
            <div class="snap-card snap-note">
              <h4>${icon('info')} How to read this brief</h4>
              <p>Each brief separates confirmed network facts from operator context. Dates are in WIB. Always re-check the chain ID and contract address before broadcasting a mint.</p>
            </div>
            <div class="snap-card snap-note">
              <h4>${icon('shield')} Research hygiene</h4>
              <p>Links go to primary sources. Nothing here is financial advice. Verify a contract on the explorer before you send funds.</p>
            </div>
          </aside>
        </div>`;

      qa('#learnPanel [data-gomint]').forEach((b) => {
        b.onclick = () => {
          const key = b.dataset.gomint;
          if (typeof go !== 'function') return;
          go('mint');
          const sel = $('mChain');
          if (sel) {
            if (sel.value !== key) {
              sel.value = key;
              sel.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
        };
      });
      qa('#learnPanel [data-copy]').forEach((b) => { b.onclick = () => copy(b.dataset.copy); });
      if (typeof markPageHeading === 'function') markPageHeading(el);
    }

    function paintGas() {
      qa('#learnTabs [data-gas]').forEach((n) => { n.innerHTML = gasLabel(n.dataset.gas); });
      const now = $('learnGasNow'); if (now) now.innerHTML = gasLabel(now.dataset.gas);
    }

    function refreshGas(keys) {
      (keys || ['ethereum', 'ink', 'robinhood']).forEach((key) => {
        gas[key] = gas[key] || {};
        api('/gas', { chain: key, gasLimit: 200000, nftCount: 1, pricePerNft: 0 })
          .then((r) => { gas[key] = { currentGwei: r.currentGwei, ethUsd: r.ethUsd }; paintGas(); })
          .catch(() => { gas[key] = { error: true }; paintGas(); });
      });
    }

    async function load() {
      try {
        const r = await fetch('data/chain-briefs.json', { cache: 'no-store' });
        if (!r.ok) throw new Error(`brief data returned HTTP ${r.status}`);
        DATA = await r.json();
      } catch (e) {
        $('learnMeta').innerHTML = '';
        $('learnTabs').innerHTML = '';
        $('learnPanel').innerHTML = LOAD_ERR(e.message || 'Could not read data/chain-briefs.json.');
        return;
      }
      const ed = $('learnEdition'); if (ed) ed.textContent = DATA.edition || DATA.updated || '';
      const count = (DATA.chains || []).length;
      const srcTotal = (DATA.chains || []).reduce((n, c) => n + (c.sources || []).length, 0);
      $('learnMeta').innerHTML = `<div class="meta-pill">${icon('clock')} Updated <b>${esc(DATA.updatedLong || DATA.updated || '')}</b></div>
        <div class="meta-pill">${icon('learn')} <b>${count}</b> chain briefs</div>
        <div class="meta-pill">${icon('link')} <b>${srcTotal}</b> sources</div>`;
      $('learnFoot').textContent = DATA.disclaimer || '';
      active = DATA.chains && DATA.chains[0] ? DATA.chains[0].key : 'ethereum';
      renderTabs();
      renderChain();
      refreshGas((DATA.chains || []).map((c) => c.key));
    }

    load();
  },
});
