// The user guide, read from the private brain (docs/guides/user-guide.md), so
// it stays private and any update to the guide shows here without
// republishing the app. The phone keeps a copy for use with no signal.
// A search box (Corey, 13 Dec 2026) shows only the parts that match.
import { h, fill, icon, niceDate } from '../util.js';
import { readDoc } from '../store.js';
import { renderMarkdown } from '../markdown.js';
import { words } from '../library-search.js';

export const GUIDE = 'docs/guides/user-guide.md';

// The guide in parts: the opening, then one part per "## " heading.
export function guideParts(text) {
  const parts = text.replace(/^# .*\n/, '').split(/^(?=## )/m);
  return parts.map(p => ({ title: (/^## (.+)$/m.exec(p) || [])[1] || '', text: p }));
}
// The parts that contain every word searched for; within a long part, only
// its "### " sub-parts that match, under the part's heading.
export function guideMatches(text, q) {
  const ws = words(q);
  if (!ws.length) return null;
  const has = s => { const low = s.toLowerCase(); return ws.every(w => low.includes(w)); };
  const out = [];
  for (const p of guideParts(text)) {
    if (!has(p.text)) continue;
    const subs = p.text.split(/^(?=### )/m);
    const hit = subs.length > 1 ? subs.slice(1).filter(has) : [];
    out.push(hit.length && !has(subs[0].replace(/^## .*$/m, '')) ? `## ${p.title}\n\n${hit.join('\n')}` : p.text);
  }
  return out;
}

export function guideView(root) {
  const status = h('p.small.muted', 'Loading the guide…');
  const body = h('div.doc', { 'data-guide': '' });
  const found = h('p.small.muted', { 'data-guide-found': '' });
  const box = h('input', { type: 'search', placeholder: 'Search the guide', 'aria-label': 'Search the guide', autocomplete: 'off', enterkeyhint: 'search' });
  let text = '';
  const draw = () => {
    const hits = guideMatches(text, box.value);
    if (!hits) { found.textContent = ''; body.replaceChildren(...renderMarkdown(text.replace(/^# .*\n/, ''))); return; }
    found.textContent = hits.length ? `${hits.length} part${hits.length === 1 ? '' : 's'} of the guide match.` : 'Nothing in the guide matches. Try fewer words.';
    body.replaceChildren(...renderMarkdown(hits.join('\n\n---\n\n')));
  };
  box.addEventListener('input', draw);
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'User guide')),
    box, found, status, body);
  readDoc(GUIDE).then(r => {
    text = r.text;
    draw();
    status.textContent = r.fresh ? '' : `No signal: showing the copy saved on this phone${r.at ? ` (${niceDate(r.at)} ${r.at.slice(11, 16)})` : ''}.`;
    if (r.fresh) status.remove();
  }).catch(e => {
    status.textContent = `The guide could not be loaded: ${e.message}. Try again with signal.`;
  });
}
