// The Pour Recipe Lab and the 3D viewers, opened inside the hub.
//
// Each tool runs exactly as delivered, in a sandboxed frame (frame.html) that
// cannot see this app's storage, token or network. Two small changes are made
// as it is opened, never to the stored file:
//   - three.js and the fonts are not fetched from the internet: three.js is
//     the identical r128 file shipped with the hub; the fonts fall back to
//     the phone's own.
//   - a small bridge (shim below) stands in for the lab's shared notes, so the
//     lab reads and writes its dyes, recipes and photos as files in the brain
//     (data/lab/), through the hub's normal save queue.
import { h, fill, icon, fileStamp, today } from '../util.js';
import { data, state, save, remove, readDoc, photoData, onChange, LAB_HTML } from '../store.js';
import { slugify } from '../schema.js';
import { openFeedback } from './feedback.js';

export const VIEWERS = [
  { group: 'Current: V5.4', items: [['Swimbait V5.4', 'design/viewers/current/swimbait_v54_viewer.html'], ['Mold V5.4', 'design/viewers/current/mold_v54_viewer.html']] },
  { group: 'Older versions', items: [
    ['Swimbait V5.3', 'design/viewers/older/swimbait_v53_viewer.html'], ['Mold V5.3', 'design/viewers/older/mold_v53_viewer.html'],
    ['Swimbait V5', 'design/viewers/older/swimbait_v5_viewer.html'], ['Mold V5', 'design/viewers/older/mold_v5_viewer.html'],
    ['Swimbait V4', 'design/viewers/older/swimbait_v4_viewer.html'], ['Mold V4', 'design/viewers/older/mold_v4_viewer.html']] },
];
const LAB_MODEL = 'design/lab/body.json';
const THREE_CDN = /<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js"><\/script>/;
// Any web-font link (the tools ask a font service on the internet).
const FONT_LINKS = /<link[^>]+href="https:\/\/fonts\.[^>]*>|<link[^>]+rel="preconnect"[^>]*>/g;

// ---- runs inside the sealed frame, before the tool's own scripts ----------
function shim() {
  var P = parent, n = 0, wait = {}, subs = {};
  function call(t, extra) {
    return new Promise(function (res, rej) {
      var rid = ++n; wait[rid] = [res, rej];
      var m = { t: t, rid: rid }; for (var k in extra) m[k] = extra[k];
      P.postMessage(m, '*');
    });
  }
  addEventListener('message', function (e) {
    if (e.source !== P || !e.data) return;
    var m = e.data;
    if (m.t === 'reply' && wait[m.rid]) {
      var w = wait[m.rid]; delete wait[m.rid];
      if (m.error) { var er = new Error(m.error); er.code = 'failed'; w[1](er); } else w[0](m.value);
    } else if (m.t === 'snap') (subs[m.name] || []).forEach(function (cb) { cb(m); });
  });
  var db = {
    collection: function (name) {
      return {
        onSnapshot: function (cb) {
          (subs[name] = subs[name] || []).push(function (m) {
            cb({ docs: m.docs.map(function (d) { return { id: d.id, data: function () { return JSON.parse(JSON.stringify(d.data)); } }; }), metadata: { fromCache: !!m.fromCache } });
          });
          P.postMessage({ t: 'sub', name: name }, '*');
          return function () {};
        },
        doc: function (id) {
          var real = id || null;
          return {
            get id() { return real; },
            set: function (d) { return call('set', { name: name, id: real, data: d }).then(function (v) { real = v; }); },
            delete: function () { return call('del', { name: name, id: real }); },
          };
        },
      };
    },
  };
  var assets = {
    upload: function (blob) {
      return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(blob); })
        .then(function (b64) { return call('upload', { b64: b64 }); }).then(function (id) { return { id: id }; });
    },
  };
  window.claude = { use: function (what) { return Promise.resolve(what === 'db' ? db : what === 'assets' ? assets : null); } };
  // The only file a tool fetches by name is the lab's bait model.
  window.fetch = function (u) {
    var s = String(u && u.url || u);
    if (s === 'body.json') return call('file', { name: s }).then(function (text) { return new Response(text, { headers: { 'Content-Type': 'application/json' } }); });
    return Promise.reject(new TypeError('No network inside NVR HQ tools'));
  };
  // The sealed frame has no storage of its own; the tools keep a draft in
  // localStorage, so give them one that lasts while the tool is open.
  try { window.localStorage; } catch (e) {
    var mem = {};
    var ls = { getItem: function (k) { return k in mem ? mem[k] : null; }, setItem: function (k, v) { mem[k] = String(v); },
      removeItem: function (k) { delete mem[k]; }, clear: function () { mem = {}; }, key: function (i) { return Object.keys(mem)[i] || null; },
      get length() { return Object.keys(mem).length; } };
    try { Object.defineProperty(window, 'localStorage', { value: ls, configurable: true }); } catch (e2) {}
  }
  // Photos: the lab names them photos/x.jpg (in the brain) or /_blob/<id>
  // (just added); the hub supplies each as a data: address. The name is
  // caught before the browser tries to load it from the internet.
  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
  var isPhoto = function (s) { return /^(photos\/|\/_blob\/)/.test(String(s || '')); };
  var desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  var setAttr = Element.prototype.setAttribute;
  function want(img, s) {
    img.dataset.nvrFor = s;
    call('photo', { src: s }).then(function (url) { if (url && img.dataset.nvrFor === s) desc.set.call(img, url); }, function () {});
  }
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: desc.enumerable, get: desc.get,
    set: function (v) { if (isPhoto(v)) { desc.set.call(this, BLANK); want(this, String(v)); } else { delete this.dataset.nvrFor; desc.set.call(this, v); } } });
  Element.prototype.setAttribute = function (k, v) {
    if (this.tagName === 'IMG' && String(k).toLowerCase() === 'src' && isPhoto(v)) { setAttr.call(this, k, BLANK); want(this, String(v)); return; }
    return setAttr.call(this, k, v);
  };
  function fix(img) {
    var s = img.getAttribute('src') || '';
    if (isPhoto(s)) { setAttr.call(img, 'src', BLANK); want(img, s); }
  }
  new MutationObserver(function (list) {
    list.forEach(function (m) {
      if (m.type === 'attributes') { if (m.target.tagName === 'IMG') fix(m.target); return; }
      m.addedNodes.forEach(function (n) { if (n.nodeType !== 1) return; if (n.tagName === 'IMG') fix(n); n.querySelectorAll && n.querySelectorAll('img').forEach(fix); });
    });
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
}

// ---- the hub's side -----------------------------------------------------
let pane = null;

export function closeTool() {
  if (!pane) return;
  window.removeEventListener('message', pane.onMsg);
  pane.off();
  pane.el.remove();
  pane = null;
}

async function toolHtml(path) {
  const [{ text }, three] = await Promise.all([readDoc(path), fetch('vendor/three.min.js').then(r => { if (!r.ok) throw new Error('three.js is missing'); return r.text(); })]);
  if (!THREE_CDN.test(text)) throw new Error('This file does not load three.js the way the hub expects, so it was not opened. Nothing was changed.');
  const html = text.replace(THREE_CDN, () => `<script>${three}</script>`).replace(FONT_LINKS, '');
  const inject = `<script>(${shim.toString()})();</script>`;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + inject) : inject + html;
}

const strip = r => { const { path, pending, ...rec } = r; return rec; };
function uniqueId(kind, base) {
  const taken = p => p in state().files || p in state().paths;
  let id = base || 'item', n = 1;
  while (taken(`data/lab/${kind}/${id}.json`)) id = `${base}-${++n}`;
  return id;
}

// The sealed frame's page comes from the web each time: Chrome and Safari do
// not let the app's offline store serve a sealed frame. So the lab and the
// viewers need signal to open (the files themselves are kept on the phone,
// so opening again downloads only the small frame page).
const NO_SIGNAL = 'No signal. The lab and the 3D viewers need signal to open.';
function openTool({ key, title, path, back, lab, note = '' }) {
  if (pane?.key === key) return;
  closeTool();
  if (!navigator.onLine) {
    const el = h('div.toolpane', { 'data-tool': key },
      h('div.toolbar', h('a.btn.ghost.back', { href: back, 'aria-label': 'Back' }, icon('back')), h('strong', title)),
      h('p.banner', { role: 'status', style: 'margin:16px' }, NO_SIGNAL));
    document.body.append(el);
    pane = { key: 'offline:' + key, el, onMsg: () => {}, off: () => {} };
    return;
  }
  const iframe = h('iframe', { src: 'frame.html', title, sandbox: 'allow-scripts allow-forms allow-modals allow-downloads', allow: 'fullscreen' });
  const status = h('span.small.muted', { role: 'status' }, 'Opening…');
  const el = h('div.toolpane', { 'data-tool': key },
    h('div.toolbar', h('a.btn.ghost.back', { href: back, 'aria-label': 'Back' }, icon('back')), h('strong', title), status,
      h('button.ghost.small', { type: 'button', 'data-feedback': '', 'aria-label': 'Send feedback about this screen', onclick: () => openFeedback({ screen: key === 'lab' ? 'lab' : 'designs' }) }, 'Feedback')),
    iframe);
  document.body.append(el);
  const subs = new Set(), sent = {}, uploads = new Map();
  const post = m => iframe.contentWindow?.postMessage(m, '*');
  const snap = name => {
    const docs = (data().lab[name] || []).map(r => ({ id: r.id, data: strip(r) }));
    const msg = { t: 'snap', name, docs, fromCache: state().error === 'offline' };
    const s = JSON.stringify(msg);
    if (sent[name] === s) return;
    sent[name] = s; post(msg);
  };
  const off = lab ? onChange(() => subs.forEach(snap)) : () => {};

  const onMsg = async e => {
    if (!pane || e.source !== iframe.contentWindow) return;
    const m = e.data || {};
    const reply = (value, error) => post({ t: 'reply', rid: m.rid, value, error });
    try {
      if (m.t === 'frame-ready') {
        const html = await toolHtml(path);
        post({ t: 'load', html });
        status.textContent = note;
        return;
      }
      if (!lab) return reply(null, 'Not available here');
      if (m.t === 'sub' && ['dyes', 'recipes'].includes(m.name)) { subs.add(m.name); delete sent[m.name]; snap(m.name); return; }
      if (m.t === 'file') {
        if (m.name !== 'body.json') return reply(null, 'Not found');
        return reply((await readDoc(LAB_MODEL)).text);
      }
      if (m.t === 'photo') {
        if (m.src.startsWith('/_blob/')) { const u = uploads.get(m.src.slice(7)); return reply(u ? `data:image/jpeg;base64,${u.b64}` : null); }
        return reply(await photoData('data/lab/' + m.src));
      }
      if (m.t === 'upload') {
        const id = `${fileStamp()}-${Math.random().toString(36).slice(2, 6)}.jpg`;
        uploads.set(id, { path: `data/lab/photos/${id}`, b64: m.b64 });
        return reply(id);
      }
      if (m.t === 'set' && ['dyes', 'recipes'].includes(m.name)) {
        const rec = JSON.parse(JSON.stringify(m.data || {}));
        delete rec.id;
        const existing = m.id ? data().lab[m.name].find(r => r.id === m.id) : null;
        const id = m.id && /^[a-z0-9][a-z0-9-]*$/.test(m.id) ? m.id
          : uniqueId(m.name, m.name === 'recipes' ? `${slugify(rec.name || 'recipe').slice(0, 40)}-${rec.date || today()}` : slugify(rec.name || 'dye').slice(0, 50));
        const photos = [];
        if (Array.isArray(rec.photos)) rec.photos = rec.photos.map(p => {
          const u = p && p.id && uploads.get(p.id);
          if (!u) return p;
          photos.push({ path: u.path, b64: u.b64 });
          return { src: 'photos/' + p.id };
        });
        const path = `data/lab/${m.name}/${id}.json`;
        // Fields the lab does not show are kept, never dropped by an edit.
        const full = existing ? { ...strip(existing), ...rec, id } : { id, ...rec };
        delete full.updated_by; delete full.updated_at;
        const errs = await save(path, full, { base: existing ? strip(existing) : null, photos,
          message: `Pour Lab: ${existing ? 'update' : 'add'} ${m.name === 'dyes' ? 'dye' : 'recipe'} ${rec.name || id}` });
        if (errs.length) return reply(null, errs[0]);
        return reply(id);
      }
      if (m.t === 'del' && ['dyes', 'recipes'].includes(m.name) && /^[a-z0-9][a-z0-9-]*$/.test(m.id || '')) {
        const r = data().lab[m.name].find(x => x.id === m.id);
        const errs = await remove(`data/lab/${m.name}/${m.id}.json`, { message: `Pour Lab: delete ${m.name === 'dyes' ? 'dye' : 'recipe'} ${r?.name || m.id}` });
        return errs.length ? reply(null, errs[0]) : reply(true);
      }
      reply(null, 'Not allowed');
    } catch (err) {
      if (m.t === 'frame-ready') status.textContent = err.message.includes('No connection') ? 'No signal, and this file is not saved on the phone yet.' : err.message;
      else reply(null, err.message);
    }
  };
  window.addEventListener('message', onMsg);
  const slow = setTimeout(() => { if (status.textContent === 'Opening…') status.textContent = navigator.onLine ? 'Still opening…' : NO_SIGNAL; }, 10000);
  pane = { key, el, onMsg, off: () => { clearTimeout(slow); off(); } };
}

export function labView(main) {
  const d = data().lab;
  const photos = Object.keys(state().paths).filter(p => /^data\/lab\/photos\/.+\.(jpe?g|png|webp)$/i.test(p)).length;
  fill(main, h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Pour Recipe Lab')),
    h('p.small.muted', `${d.dyes.length} dyes · ${d.recipes.length} recipes · ${photos} photos`));
  openTool({ key: 'lab', title: 'Pour Recipe Lab', path: LAB_HTML, back: '#/more', lab: true, note: `${d.dyes.length} dyes · ${d.recipes.length} recipes · ${photos} photos` });
}

export function designsView(main, ctx) {
  const all = VIEWERS.flatMap(g => g.items);
  const pick = ctx.open && all.find(([, p]) => p.split('/').slice(-2).join('/') === ctx.open);
  if (pick) {
    fill(main, h('div.topbar', h('h1', pick[0])));
    openTool({ key: 'view:' + pick[1], title: pick[0], path: pick[1], back: '#/designs', lab: false });
    return;
  }
  closeTool();
  const have = state().paths;
  fill(main,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', '3D viewers')),
    h('p.small.muted', `${all.filter(([, p]) => p in have).length} of ${all.length} viewers in the brain. Each opens inside NVR HQ; drag to turn, pinch to zoom.`),
    ...VIEWERS.flatMap(g => [h('h2', g.group), h('div.list', ...g.items.map(([name, p]) =>
      h('a.item', { href: `#/designs?open=${p.split('/').slice(-2).join('/')}`, 'data-viewer': name },
        h('div.main', h('div.title', name), h('div.sub', p in have ? p.split('/').pop() : 'Not in the brain')))))]));
}
