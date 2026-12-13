// Search (Corey, 13 Dec 2026): one box across contacts, tasks, approvals,
// captures and the Library, from what this phone holds, so it works with no
// signal. Opened from the Search button on every screen.
import { h, fill, icon, capped } from '../util.js';
import { data, readDoc } from '../store.js';
import { searchAll } from '../search-core.js';
import { openTask } from './tasks.js';
import { openApproval } from './approvals.js';

let library = null;
const loadLibrary = () => library || readDoc('data/library/index.json').then(r => (library = JSON.parse(r.text).items || [])).catch(() => []);

export const searchButton = () => h('a.search-fab', { href: '#/search', 'data-search-open': '', 'aria-label': 'Search everything' }, icon('search'), 'Search');

export function searchView(root, ctx) {
  const box = h('input', { type: 'search', placeholder: 'Contacts, tasks, approvals, captures, Library', 'aria-label': 'Search everything', value: ctx.q || '', autocomplete: 'off', enterkeyhint: 'search' });
  const results = h('div', { 'data-search-results': '' });
  const note = h('p.small.muted');
  let lib = Array.isArray(library) ? library : [];
  const draw = () => {
    const q = box.value.trim();
    history.replaceState(null, '', `#/search${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    const groups = searchAll(data(), lib, q);
    const n = groups.reduce((s, [, l]) => s + l.length, 0);
    note.textContent = !q ? 'Searches what this phone holds, so it works with no signal.' : n ? `${n} found` : 'Nothing found. Try fewer words.';
    results.replaceChildren(...groups.flatMap(([name, list]) => [h('h2', `${name} · ${list.length}`), h('div.list', ...capped(`search:${name}:${q}`, list.map(row)))]));
  };
  const row = r => h('button.item', { type: 'button', 'data-hit': `${r.kind}:${r.path || r.id}`, onclick: () => open(r) },
    h('div.main', h('div.title', r.title), r.sub ? h('div.sub', r.sub) : null, r.line ? h('div.sub.muted', r.line) : null));
  const open = r => {
    if (r.kind === 'contact') location.hash = `#/crm/${r.id}`;
    else if (r.kind === 'task') { const t = data().tasks.find(x => x.path === r.path); if (t) openTask(t); }
    else if (r.kind === 'approval') { const a = data().approvals.find(x => x.path === r.path); if (a) openApproval(a); }
    else if (r.kind === 'capture') location.hash = '#/captures';
    else location.hash = r.doc ? `#/library/${encodeURIComponent(r.path)}` : `#/library?q=${encodeURIComponent(r.title)}`;
  };
  box.addEventListener('input', draw);
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/today', 'aria-label': 'Back to Today', onclick: e => { if (history.length > 1) { e.preventDefault(); history.back(); } } }, icon('back')), h('h1', 'Search')),
    box, note, results);
  draw();
  loadLibrary().then(items => { lib = items; if (box.isConnected) draw(); });
  setTimeout(() => { if (!ctx.q) box.focus(); }, 50);
}
