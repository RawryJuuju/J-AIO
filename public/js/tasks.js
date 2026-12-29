'use strict';

page('tasks', {
  label: 'Tasks', group: 'Minting', icon: 'tools',
  render(el) {
    el.innerHTML = `
      <h2 class="pt">Tasks</h2>
      <p class="ps">Active mints, snipers and automation runs. Stop a single task or halt everything from here.</p>

      <div class="card">
        <h3>Task overview <span class="sub" id="tsCount" role="status" aria-live="polite"></span>
          <div style="margin-left:auto" class="row">
            <button class="btn sm danger" id="tsStopAll" type="button" aria-disabled="true" data-gated="1" title="No active tasks">Stop all tasks</button>
            <button class="btn sm" id="tsRefresh" type="button">${icon('refresh')} Refresh</button>
          </div>
        </h3>
        <div id="tsGrid" aria-live="polite"></div>
      </div>`;

    let lastSig = '';
    let lastActive = 0;

    function renderEmpty() {
      return emptyState({ icon: 'tools', title: 'No active tasks', desc: 'Runs launched from EVM Mint, Quick Mint, WAR Mint or NFT Sniper appear here while they are active.' });
    }
    function setStopAll(active) {
      lastActive = active;
      const b = $('tsStopAll'); if (!b) return;
      b.textContent = active ? `Stop all tasks (${active})` : 'Stop all tasks';
      gate(b, active > 0, 'No active tasks to stop');
    }

    async function poll() {
      let list;
      try { list = await api('/tasks'); } catch { return; }
      const active = (list || []).filter(taskActive);
      setStopAll(active.length);
      $('tsCount').textContent = active.length ? `${active.length} active of ${(list || []).length} task(s)` : `${(list || []).length === 0 ? 'No tasks' : 'All tasks stopped'}`;
      const sig = JSON.stringify(active.map((t) => [t.id, t.kind, t.status || '', t.running || false, t.counts || null, t.buys || 0, t.name || '', t.slug || '', t.chain || '']));
      if (sig === lastSig) return; // avoid replacing the DOM (and losing focus) on identical polls
      lastSig = sig;
      if (!active.length) { $('tsGrid').innerHTML = renderEmpty(); return; }
      $('tsGrid').innerHTML = `<div class="tw"><table><thead><tr>
          <th>Kind</th><th>ID / Target</th><th>Status / Progress</th><th>Detail</th><th class="rt">Action</th>
        </tr></thead><tbody>
        ${active.map((t) => `<tr>
          <td><span class="tag ${t.kind === 'sniper' ? 'warn' : 'ok'}">${esc(t.kind)}</span></td>
          <td class="mono sm"><b>${esc(t.slug || t.name || t.id)}</b>${t.chain ? ` <span class="mut">(${esc(t.chain)})</span>` : ''}</td>
          <td><span class="tag ${t.status === 'running' || t.running ? 'ok' : 'mut'}">${esc(t.status || (t.running ? 'running' : 'done'))}</span></td>
          <td class="sm mut">${t.buys != null ? `${t.buys} buys` : (t.counts ? `${t.counts.sent || 0} sent` : '—')}</td>
          <td class="rt"><button type="button" class="btn xs danger" data-stop="${esc(t.id)}" data-kind="${esc(t.kind)}" aria-label="Stop ${esc(t.kind)} ${esc(t.slug || t.name || t.id)}">Stop</button></td>
        </tr>`).join('')}
        </tbody></table></div>`;

      qa('#tsGrid [data-stop]').forEach((b) => {
        b.onclick = async () => {
          b.disabled = true;
          try {
            await api('/tasks/stop', { id: b.dataset.stop, kind: b.dataset.kind });
            ok('Task stopped'); lastSig = ''; await poll();
          } catch (e) { err('Could not stop task', e.message); b.disabled = false; }
        };
      });
    }

    $('tsRefresh').onclick = () => { lastSig = ''; poll(); };
    $('tsStopAll').onclick = async () => {
      if (!lastActive) return;
      try {
        const r = await api('/tasks/stop-all', {});
        if (r.stopped) ok('All tasks stopped', `${r.stopped} task(s) halted.`); else warn('Nothing to stop', 'All tasks had already finished.');
        lastSig = ''; await poll();
        if (typeof refreshPanic === 'function') refreshPanic();
      } catch (e) { err('Stop failed', e.message); }
    };

    lastSig = '';
    poll();
    let iv = setInterval(poll, 3000);
    el._hide = () => { clearInterval(iv); iv = null; };
    el._show = () => { if (!iv) { poll(); iv = setInterval(poll, 3000); } };
    el._cleanup = el._hide;
  },
});
