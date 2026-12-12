// System status (Corey, 12 Dec 2026): More, System status, and the one line
// on Today. Everything comes from what this phone last synced: the schedule
// (data/system/schedule.yaml), the routines' run records, the digest copies,
// approvals and Muse's files. The logic is in ../status-core.js, shared with
// the morning digest, so the phone and the email never disagree.
import { h, fill } from '../util.js';
import { state, data, sync, flush } from '../store.js';
import { VERSION } from '../version.js';
import { systemStatus, when, ago } from '../status-core.js';

// The newest version on the live site, checked past the app's own cache.
let newest = null, checking = null;
export function checkVersion() {
  if (checking) return checking;
  checking = fetch('js/version.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : '')
    .then(t => { const m = t.match(/VERSION = '([^']+)'/); newest = m ? m[1] : newest; })
    .catch(() => {}).finally(() => { checking = null; });
  return checking;
}

function phone() {
  const S = state();
  const stuck = S.queue.find(o => o.conflict || o.error);
  return {
    version: VERSION,
    newer: newest && newest !== VERSION ? newest : null,
    syncedAt: S.syncedAt,
    waiting: S.queue.length,
    problem: stuck ? (stuck.conflict ? 'two changes clashed on Today' : `a save could not be sent (${stuck.error})`) : null,
  };
}

export function currentStatus(now = Date.now()) {
  const d = data();
  return systemStatus({ ...d, system: d.system || {} }, { now, phone: phone() });
}

const LABEL = { green: 'OK', amber: 'Needs a look', red: 'Needs a look now', grey: 'Paused' };

// The line on Today.
export function statusLine() {
  const st = currentStatus();
  const colour = st.red ? 'red' : st.needs ? 'amber' : 'green';
  return h('a.status-line', { href: '#/status', 'data-status': colour },
    h('span.dot', { 'aria-hidden': 'true' }), h('span', st.line), h('span.small.muted', ' · System status'));
}

export function statusView(root, ctx) {
  const S = state();
  const now = Date.now();
  const st = currentStatus(now);
  const offline = S.error === 'offline' || (typeof navigator !== 'undefined' && navigator.onLine === false);
  fill(root,
    h('div.topbar', h('a.ghost', { href: '#/more', 'aria-label': 'Back to More' }, '‹ More'), h('h1', 'System status')),
    h('p.small.muted', { 'data-age': '' }, S.syncedAt
      ? `From this phone's copy, synced ${when(Date.parse(S.syncedAt), now)} (${ago(Date.parse(S.syncedAt), now)}).${offline ? ' No signal: this may be out of date.' : ''}`
      : 'This phone has not synced yet, so there is nothing to show.'),
    h('p', { 'data-summary': '' }, h('strong', st.line + '.')),
    ...st.cards.map(c => h('section.card.status', { 'data-card': c.id, 'data-colour': c.colour },
      h('div.row', h('h3', c.title), h(`span.badge.st-${c.colour}`, c.colour === 'grey' && !c.lines.some(l => /paused/i.test(l)) ? 'Nothing yet' : LABEL[c.colour])),
      ...c.lines.map(l => h(l.startsWith('- ') ? 'p.small.indent' : 'p.small', l)),
      c.next ? h('p.next', h('strong', 'What to do: '), c.next) : null)),
    h('details.card', { style: 'margin-top:14px' }, h('summary', 'What the colours mean'),
      h('p.small', 'Green: working as it should.'),
      h('p.small', 'Amber: late or worth a look; the card says what to do.'),
      h('p.small', 'Red: failed, or missed twice in a row; do what the card says.'),
      h('p.small', 'Grey: paused by an owner, or nothing has run yet. Nothing to do.')),
    h('div.stack', { style: 'margin-top:14px' },
      h('button.wide', { onclick: async () => { await flush(); await sync(); await checkVersion(); ctx.redraw(); } }, S.syncing ? 'Syncing…' : 'Sync now')));
  // Check for a newer version once per visit; redraw only if it found one.
  if (!offline && !ctx.checked) { ctx.remember({ checked: true }); const before = newest; checkVersion().then(() => { if (newest !== before && location.hash.startsWith('#/status')) ctx.redraw(); }); }
}
