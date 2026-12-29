'use strict';

const mint = require('./mint');
const sniper = require('./sniper');

function listAllTasks() {
  const mintRuns = mint.list().map((r) => ({ ...r, kind: 'evm-mint' }));
  const snipers = sniper.listSnipers().map((s) => ({ ...s, kind: 'sniper' }));
  return [...mintRuns, ...snipers];
}

function stopTask(id, kind) {
  if (kind === 'evm-mint') return mint.stop(id);
  if (kind === 'sniper') return sniper.stopSniper(id);
  return false;
}

function stopAllTasks() {
  let stopped = 0;
  try { stopped += mint.stopAll() || 0; } catch { /* mint module unavailable */ }
  try {
    for (const s of sniper.listSnipers()) {
      if (s.running && sniper.stopSniper(s.id)) stopped += 1;
    }
  } catch { /* sniper module unavailable */ }
  try {
    const xm = require('./xmodule');
    for (const r of xm.list()) {
      if (['running', 'armed', 'starting'].includes(r.status) && xm.stop(r.id)) stopped += 1;
    }
  } catch { /* x module optional */ }
  return stopped;
}

module.exports = { listAllTasks, stopTask, stopAllTasks };
