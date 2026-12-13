// Small helpers shared by every screen.

// h('div.card', {onclick}, 'text', child) builds an element.
// Long lists show the first 10 and a "Show N more" row (Corey, 12 Dec 2026).
// Once opened, a list stays open until the app is closed.
const shownAll = new Set();
export function capped(key, items, max = 10) {
  items = items.flat(Infinity).filter(Boolean);
  if (items.length <= max || shownAll.has(key)) return items;
  const more = h('button.item.show-more', { type: 'button', 'data-show-more': key, onclick: () => { shownAll.add(key); more.replaceWith(...items.slice(max)); } },
    h('div.main', h('div.title', `Show ${items.length - max} more`)));
  return [...items.slice(0, max), more];
}

export function h(tag, attrs, ...kids) {
  const [nameId, ...classes] = tag.split('.');
  const [name, id] = nameId.split('#');
  const el = document.createElement(name || 'div');
  if (id) el.id = id;
  if (classes.length) el.className = classes.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'style') el.style.cssText = v; // allowed by the page's security policy, unlike a style attribute
    else if (k === 'html') el.innerHTML = v; // only ever used with our own SVG icons
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}

// Replaces an element's content, skipping empty bits and flattening lists.
export function fill(el, ...kids) {
  el.replaceChildren(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false).map(k => k instanceof Node ? k : document.createTextNode(String(k))));
}

// ---- dates (all in the phone's local time) ----
const pad = n => String(n).padStart(2, '0');
export const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoDate(new Date());
export function addDays(iso, n) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDate(d); }
export function daysBetween(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }
export function mondayOf(iso) { const d = new Date(iso + 'T12:00:00'); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return isoDate(d); }
export const sundayOf = iso => addDays(mondayOf(iso), 6);
export function nowStamp() {
  const d = new Date();
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  return `${isoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
}
export function fileStamp() { const d = new Date(); return `${isoDate(d)}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`; }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function niceDate(iso, withDay = false) {
  if (!iso) return '';
  const d = new Date(iso.slice(0, 10) + 'T12:00:00');
  const t = today();
  const diff = daysBetween(t, iso.slice(0, 10));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  const s = `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;
  return withDay || (diff > 1 && diff < 7) ? `${DAYS[d.getDay()]} ${s}` : s;
}
// A plain date with no 'Today' or 'Tomorrow', e.g. "14 Dec".
export function plainDate(iso) { const d = new Date(iso.slice(0, 10) + 'T12:00:00'); return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; }
export function longDate(iso) { const d = new Date(iso + 'T12:00:00'); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; }

// ---- toast with optional undo ----
let toastTimer;
// The update message (see update.js) always carries its Update button.
let updateAction = null;
export function onUpdateMessage(msg, run) { updateAction = { msg, run }; }
export function toast(msg, action) {
  if (!action && updateAction && msg === updateAction.msg) action = { label: 'Update', run: updateAction.run };
  const box = document.getElementById('toast');
  box.replaceChildren(h('div.t', { role: 'status' }, msg, action ? h('button', { onclick: () => { box.replaceChildren(); action.run(); } }, action.label) : null));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.replaceChildren(), action ? 6000 : 3000);
}

// ---- bottom sheet ----
export function sheet(build, { full = false } = {}) {
  const back = h('div.sheet-backdrop');
  const panel = h('div.sheet' + (full ? '.full' : ''), { role: 'dialog', 'aria-modal': 'true' });
  // Leaving the screen (the phone's back gesture, a link) closes the panel too.
  const close = () => { back.remove(); panel.remove(); document.removeEventListener('keydown', esc); window.removeEventListener('hashchange', close); };
  const esc = e => { if (e.key === 'Escape') close(); };
  back.addEventListener('click', close);
  document.addEventListener('keydown', esc);
  window.addEventListener('hashchange', close);
  fill(panel, build(close));
  document.body.append(back, panel);
  const first = panel.querySelector('[autofocus]');
  if (first) setTimeout(() => first.focus(), 50);
  return close;
}

// A row of single-choice chips. Returns { el, get value, set value }.
export function chipGroup(options, value, onchange, { allowNone = false, label } = {}) {
  let current = value;
  const el = h('div.chips', { role: 'group', 'aria-label': label || '' });
  const draw = () => {
    el.replaceChildren(...Object.entries(options).map(([k, text]) => h('button.chip', {
      type: 'button', 'aria-pressed': String(k === current),
      onclick: () => { current = allowNone && current === k ? null : k; draw(); onchange && onchange(current); },
    }, text)));
  };
  draw();
  return { el, get value() { return current; }, set value(v) { current = v; draw(); } };
}

export function esc(s) { return String(s ?? ''); }

// Icons (our own simple line drawings).
const P = {
  today: '<path d="M4 6h16v14H4zM4 10h16M9 3v5M15 3v5"/>',
  crm: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
  tasks: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  visit: '<path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  note: '<path d="M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 17h5"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  sync: '<path d="M20 11A8 8 0 0 0 6 6.3L4 8M4 4v4h4M4 13a8 8 0 0 0 14 4.7l2-1.7M20 20v-4h-4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
};
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = P[name] || '';
  return s;
}

// A photo from the camera or library, made small enough to save quickly.
export async function shrink(file) {
  const MAX = 1600;
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch {
    bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  }
  const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const url = c.toDataURL('image/jpeg', 0.82);
  return url.split(',')[1];
}

// Several photos on one entry: returns the field and the photos to save.
// Each photo is saved under dir as <stamp>-<n>.jpg; existing ones are kept.
export function photoPicker(existing = [], { label = 'Add a photo', photoUrl } = {}) {
  const added = [];
  const shown = h('div.photo-row');
  const draw = () => {
    shown.replaceChildren(
      ...existing.map(p => { const img = h('img.photo-small', { alt: 'Saved photo', loading: 'lazy' }); photoUrl && photoUrl(p).then(u => { if (u) img.src = u; }).catch(() => {}); return img; }),
      ...added.map((b64, i) => h('div.photo-new', h('img.photo-small', { src: `data:image/jpeg;base64,${b64}`, alt: `New photo ${i + 1}` }),
        h('button.ghost.small', { type: 'button', onclick: () => { added.splice(i, 1); draw(); } }, 'Remove'))));
  };
  const msg = h('p.small.muted', { role: 'status' });
  const input = h('input.sr', { type: 'file', accept: 'image/*', 'aria-label': label, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    msg.textContent = 'Preparing photo…';
    try { added.push(await shrink(f)); msg.textContent = ''; draw(); }
    catch { msg.textContent = 'That photo could not be read. Try another.'; }
    e.target.value = '';
  } });
  draw();
  return {
    el: h('div', h('label.btn', { style: 'margin:0;color:var(--white)' }, icon('camera'), label, input), msg, shown),
    // The photos to save with the record, and the record's full list.
    files(dir, stamp) { return added.map((b64, i) => ({ path: `${dir}/${stamp}-${existing.length + i + 1}.jpg`, b64 })); },
  };
}
