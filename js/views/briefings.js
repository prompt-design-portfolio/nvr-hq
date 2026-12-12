// Briefings: what the agents wrote for the owners (the Sunday briefing, plans,
// reminders), newest first. Read only: agents add them, owners read them.
import { h, fill, icon, niceDate } from '../util.js';
import { data } from '../store.js';
import { renderMarkdown } from '../markdown.js';
import { BRIEFING_KINDS } from '../schema.js';

export function briefings() {
  return [...data().briefings].sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || '') || b.path.localeCompare(a.path));
}

// The newest Sunday briefing written in the last eight days, for Today.
export function latestSunday(today) {
  const cut = new Date(today + 'T12:00:00Z'); cut.setUTCDate(cut.getUTCDate() - 8);
  const since = cut.toISOString().slice(0, 10);
  return briefings().find(b => b.kind === 'sunday' && (b.updated_at || '').slice(0, 10) >= since) || null;
}

export const briefingRow = b => h('a.item', { href: `#/briefings/${encodeURIComponent(b.id)}` },
  h('div.main', h('div.title', b.title), h('div.sub', `${BRIEFING_KINDS[b.kind] || b.kind} · ${b.written_by} · ${niceDate((b.updated_at || '').slice(0, 10))}`)));

export function briefingsView(root, ctx, id) {
  const all = briefings();
  if (id) {
    const b = all.find(x => x.id === decodeURIComponent(id));
    if (!b) { location.hash = '#/briefings'; return; }
    fill(root,
      h('div.topbar', h('a.btn.ghost.back', { href: '#/briefings', 'aria-label': 'Back to Briefings' }, icon('back')), h('h1', b.title)),
      h('p.small.muted', `${BRIEFING_KINDS[b.kind] || b.kind}, written by ${b.written_by}, ${niceDate((b.updated_at || '').slice(0, 10), true)}.`),
      h('div.doc', ...renderMarkdown((b.body || '').replace(/^# .*\n/, ''))),
      b.sources?.length ? h('p.small.muted', 'Sources: ' + b.sources.join(', ')) : null);
    return;
  }
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Briefings')),
    all.length ? h('div.list', ...all.map(briefingRow))
      : h('p.muted', 'No briefings yet. The chief of staff writes one every Sunday evening, once the scheduled routines are switched on.'));
}
