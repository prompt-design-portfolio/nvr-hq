// Library: every plan, research note, vendor note, drawing, CAD file, brand
// file, photo and video, searchable on a phone.
//
// The catalogue (data/library/index.json, built by tools/build-library.mjs)
// holds each written document's title, headings and text, so search finds
// words inside them with no signal once the catalogue is saved on the phone.
// Other files are listed by name and opened (downloaded) only when tapped.
// Nothing from the brain is ever part of this code: it is all read from the
// private repository after sign-in.
import { h, fill, icon, sheet } from '../util.js';
import { readDoc, fileUrl, state } from '../store.js';
import { renderMarkdown } from '../markdown.js';
import { search, snippet } from '../library-search.js';
import { RESEARCH_DIR, RESEARCH_NOTE } from '../marketing-core.js';

export const INDEX = 'data/library/index.json';
const KIND = { doc: 'Document', pdf: 'PDF', image: 'Picture', model: '3D model', archive: 'Zip archive', video: 'Video', page: 'Web page', text: 'Text', other: 'File' };
const BIG = 15 * 1024 * 1024;
// Lay out parts, leaving out the empty ones.
const put = (el, ...kids) => el.replaceChildren(...kids.flat(2).filter(k => k != null && k !== false));

const size = n => n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
let catalogue = null; // { items, sections, fresh, at }

async function load() {
  const { text, fresh, at } = await readDoc(INDEX);
  const idx = JSON.parse(text);
  catalogue = { items: idx.items || [], sections: idx.sections || [], fresh, at };
  return catalogue;
}

export function libraryView(root, ctx, docPath) {
  if (docPath) return docView(root, decodeURIComponent(docPath));
  const q = ctx.q || '';
  const status = h('p.small.muted', catalogue ? '' : 'Loading the Library…');
  const results = h('div');
  const input = h('input', { type: 'search', placeholder: 'Search plans, drawings, research, vendors…', 'aria-label': 'Search the Library', value: q, autocomplete: 'off' });
  const chips = h('div.scroll-x', { role: 'group', 'aria-label': 'Sections' });
  let section = ctx.section || '';
  const draw = () => {
    if (!catalogue) return;
    const term = input.value.trim();
    const pool = section ? catalogue.items.filter(i => i.section === section) : catalogue.items;
    const found = search(pool, term);
    chips.replaceChildren(
      h('button.chip', { type: 'button', 'aria-pressed': String(!section), onclick: () => { section = ''; ctx.go({ section: '', q: input.value }); } }, 'All'),
      ...catalogue.sections.filter(s => catalogue.items.some(i => i.section === s)).map(s =>
        h('button.chip', { type: 'button', 'aria-pressed': String(section === s), onclick: () => { section = s; ctx.go({ section: s, q: input.value }); } }, s)));
    if (!found.length) { put(results, h('p.empty', term ? `Nothing found for "${term}".` : 'Nothing here.')); return; }
    // A chosen section shows every file; a search across all shows the best 80.
    const shown = section ? found : found.slice(0, 80);
    const list = h('div.list', ...shown.map(it => row(it, term)));
    // With no search, list by section so it reads like a shelf.
    if (!term && !section) {
      put(results, ...catalogue.sections.flatMap(s => {
        const inS = found.filter(i => i.section === s);
        if (!inS.length) return [];
        return [h('h2', `${s} · ${inS.length}`), h('div.list', ...inS.slice(0, 8).map(it => row(it, ''))),
          inS.length > 8 ? h('button.wide.ghost', { type: 'button', onclick: () => { section = s; ctx.go({ section: s }); } }, `Show all ${inS.length}`) : null];
      }));
      return;
    }
    put(results, h('p.small.muted', `${found.length} found${found.length > shown.length ? `, showing the first ${shown.length}` : ''}`), list);
  };
  input.addEventListener('input', () => { ctx.q = input.value; ctx.remember({ q: input.value }); draw(); });
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Library')),
    input, h('div', { style: 'height:10px' }), chips, status, results);
  if (catalogue) draw();
  load().then(() => {
    status.textContent = catalogue.fresh ? '' : `No signal: searching the copy saved on this phone. Files open only with signal.`;
    draw();
  }).catch(e => { status.textContent = `The Library could not be loaded: ${e.message}. Try again with signal.`; });
}

function row(it, term) {
  const sub = `${it.section} · ${KIND[it.kind] || 'File'}${it.kind === 'doc' ? '' : ' · ' + size(it.size)}`;
  const snip = term && it.kind === 'doc' ? snippet(it, term) : '';
  return h('button.item', { type: 'button', 'data-lib': it.path, onclick: () => open(it) },
    h('div.main', h('div.title', it.title), h('div.sub', sub), snip ? h('div.sub.snip', snip) : null));
}

function open(it) {
  if (it.kind === 'doc') { location.hash = `#/library/${encodeURIComponent(it.path)}`; return; }
  if (it.section === '3D viewers' && it.kind === 'page') { location.hash = `#/designs?open=${it.path.split('/').slice(-2).join('/')}`; return; }
  fileSheet(it);
}

// A file: pictures and videos show here; anything else gets Open and Save.
let lastUrl = null;
function fileSheet(it) {
  // Only one downloaded file is held at a time; the last one is let go.
  if (lastUrl) { URL.revokeObjectURL(lastUrl); lastUrl = null; }
  sheet(close => {
    const body = h('div.stack', h('p.small.muted', 'Downloading from the brain…'));
    const go = async () => {
      if (!state().paths[it.path]) { put(body, h('p', 'This file is not on this phone\'s list yet. Sync (More, Sync now) and try again.')); return; }
      try {
        const url = lastUrl = await fileUrl(it.path);
        const name = it.path.split('/').pop();
        put(body, 
          it.kind === 'image' ? h('img.preview', { src: url, alt: it.title }) : null,
          it.kind === 'video' ? h('video.preview', { src: url, controls: true, playsinline: true }) : null,
          h('a.btn.primary.wide', { href: url, target: '_blank', rel: 'noopener' }, 'Open'),
          h('a.btn.wide', { href: url, download: name }, 'Save to this phone'),
          it.kind === 'model' ? h('p.small.muted', 'A 3D model file (STEP, STL or 3MF): send it to a factory, or open it in a CAD or 3D printing app. The 3D viewers under More show the bait and mold on the phone.') : null,
          it.kind === 'archive' ? h('p.small.muted', 'A zip of CAD files, best opened on a computer.') : null);
      } catch (e) {
        put(body, h('p', `It could not be downloaded: ${e.message}`), h('button.wide', { type: 'button', onclick: go }, 'Try again'));
      }
    };
    const start = h('div.stack',
      h('p', `${size(it.size)}. This is a big file: it may take a while and use your data allowance.`),
      it.size > 3 * BIG ? h('p.small.muted', 'Files this size may be too big for a phone to open. If it fails, open it on a computer: sign in at github.com and find it in the NVRBaits repository.') : null,
      h('button.primary.wide', { type: 'button', onclick: () => { start.replaceWith(body); go(); } }, 'Download it'));
    if (it.size <= BIG) go();
    return [h('div.row', h('h3.grow', it.title), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')),
      h('p.small.muted', `${it.section} · ${KIND[it.kind] || 'File'} · ${size(it.size)}`), h('p.small.muted.path', it.path),
      it.size > BIG ? start : body];
  }, { full: true });
}

function docView(root, path) {
  const it = catalogue?.items.find(i => i.path === path);
  const status = h('p.small.muted', 'Loading…');
  const body = h('div.doc');
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/library', 'aria-label': 'Back to the Library' }, icon('back')), h('h1', it?.title || path.split('/').pop())),
    h('p.small.muted.path', path),
    path.startsWith(RESEARCH_DIR) ? h('div.banner', { 'data-research-note': '' }, RESEARCH_NOTE) : null, status, body);
  readDoc(path).then(({ text, fresh, at }) => {
    put(body, ...renderMarkdown(text.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/^\s*# .*\n/, '')));
    status.textContent = fresh ? '' : `No signal: showing the copy saved on this phone${at ? ` (${at.slice(0, 10)})` : ''}.`;
    if (fresh) status.remove();
  }).catch(e => { status.textContent = `It could not be loaded: ${e.message}. Try again with signal.`; });
}
