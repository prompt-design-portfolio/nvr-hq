// One search across the phone's copy of the brain (Corey, 13 Dec 2026):
// contacts (with their visit notes), tasks, approvals, captures and the
// Library catalogue. Plain functions, so the tests can run them too.
import { words, search as searchLibrary } from './library-search.js';

const hay = (...parts) => parts.flat(2).filter(x => x != null && x !== '').map(String).join(' \n ').toLowerCase();
const matches = (text, ws) => ws.every(w => text.includes(w));
// A short line around the first word found, for the result's second line.
function around(text, ws) {
  const low = text.toLowerCase();
  const at = Math.min(...ws.map(w => low.indexOf(w)).filter(i => i >= 0));
  if (!isFinite(at)) return '';
  const from = Math.max(0, at - 40);
  return (from ? '… ' : '') + text.slice(from, at + 80).replace(/\s+/g, ' ').trim() + (at + 80 < text.length ? ' …' : '');
}

export function searchAll(d, libraryItems, q) {
  const ws = words(q);
  if (!ws.length) return [];
  const groups = [];
  const contacts = (d.contacts || []).map(c => {
    const notes = (c.history || []).map(l => l.body || '').join('\n');
    const text = hay(c.name, c.person, c.town, c.type, c.email, c.phone, c.instagram, c.website, c.tags, c.body, c.nextStep, notes);
    if (!matches(text, ws)) return null;
    const name = String(c.name || '').toLowerCase();
    return { kind: 'contact', id: c.id, title: c.name, sub: [c.town, c.currentStage].filter(Boolean).join(' · '), line: ws.every(w => name.includes(w)) ? '' : around([c.body, c.nextStep, notes].filter(Boolean).join(' '), ws), score: ws.filter(w => name.includes(w)).length };
  }).filter(Boolean).sort((a, b) => b.score - a.score || String(a.title).localeCompare(String(b.title)));
  if (contacts.length) groups.push(['Contacts', contacts]);
  const tasks = (d.tasks || []).filter(t => matches(hay(t.title, t.body, t.owner, t.workstream), ws))
    .sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.due || '9999').localeCompare(b.due || '9999'))
    .map(t => ({ kind: 'task', path: t.path, title: t.title, sub: [t.status === 'done' ? 'Done' : t.due ? `Due ${t.due}` : 'No date', t.owner === 'Unassigned' ? 'No owner yet' : t.owner].join(' · ') }));
  if (tasks.length) groups.push(['Tasks', tasks]);
  const approvals = (d.approvals || []).filter(a => matches(hay(a.title, a.to, a.subject, a.body, a.new_contact?.name, a.new_contact?.town), ws))
    .sort((a, b) => (a.status !== 'awaiting') - (b.status !== 'awaiting') || String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
    .map(a => ({ kind: 'approval', path: a.path, title: a.title, sub: a.status === 'awaiting' ? 'Waiting for a decision' : a.status }));
  if (approvals.length) groups.push(['Approvals', approvals]);
  const captures = (d.captures || []).filter(c => matches(hay(c.body, c.by), ws))
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
    .map(c => ({ kind: 'capture', path: c.path, title: String(c.body || '(photo)').split('\n')[0].slice(0, 90), sub: `${c.by} · ${String(c.at || '').slice(0, 10)}` }));
  if (captures.length) groups.push(['Captures', captures]);
  const lib = searchLibrary(libraryItems || [], q).map(it => ({ kind: 'library', path: it.path, doc: it.kind === 'doc', title: it.title, sub: it.section }));
  if (lib.length) groups.push(['Library', lib]);
  return groups;
}
