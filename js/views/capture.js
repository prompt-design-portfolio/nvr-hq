// Quick capture: a line of text (typed or spoken through the keyboard mic)
// and an optional photo. The chief-of-staff agent files it later.
import { h, fill, icon, toast, sheet, nowStamp, fileStamp, niceDate } from '../util.js';
import { data, save, photoUrl, state } from '../store.js';

async function shrink(file) {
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

export function capture(me) {
  sheet(close => {
    const text = h('textarea', { placeholder: 'What do you want to remember? Tap the mic on your keyboard to talk.', 'aria-label': 'Capture', autofocus: true, rows: 5 });
    let photo = null;
    const preview = h('div');
    const file = h('input.sr', { type: 'file', accept: 'image/*', 'aria-label': 'Add a photo', onchange: async e => {
      const f = e.target.files[0]; if (!f) return;
      preview.replaceChildren(h('p.small.muted', 'Preparing photo…'));
      try {
        photo = await shrink(f);
        preview.replaceChildren(h('img.photo-thumb', { src: `data:image/jpeg;base64,${photo}`, alt: 'Photo to attach' }),
          h('button.ghost', { type: 'button', onclick: () => { photo = null; preview.replaceChildren(); } }, 'Remove photo'));
      } catch { preview.replaceChildren(h('p.field-error', 'That photo could not be read. Try another.')); }
    } });
    const err = h('p.field-error', { role: 'alert' });
    const btn = h('button.primary.big.grow', { type: 'button', onclick: async () => {
      if (!text.value.trim() && !photo) { err.textContent = 'Type something or add a photo.'; return; }
      btn.disabled = true;
      const stamp = `${fileStamp()}-${me.toLowerCase()}`;
      const rec = { by: me, at: nowStamp(), status: 'new', body: text.value.trim() };
      let ph = null;
      if (photo) { rec.photo = `data/captures/photos/${stamp}.jpg`; ph = { path: rec.photo, b64: photo }; }
      const errs = await save(`data/captures/${stamp}.md`, rec, { message: `Quick capture`, photo: ph });
      if (errs.length) { err.textContent = errs.join('; '); btn.disabled = false; return; }
      close();
      toast(state().error === 'offline' ? 'Captured on this phone; it will send when you have signal.' : 'Captured');
    } }, 'Save');
    return [h('div.grab'), h('h3', 'Quick capture'), h('div', { style: 'height:10px' }), text, preview, err,
      h('div.sheet-actions.row',
        h('label.btn', { style: 'margin:0;color:var(--white)' }, icon('camera'), 'Photo', file),
        btn)];
  });
}

export function capturesView(root, ctx) {
  const list = [...data().captures].sort((a, b) => b.at.localeCompare(a.at));
  fill(root, 
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back' }, icon('back')), h('h1', 'Captures'),
      h('button.primary', { onclick: () => capture(ctx.me) }, icon('plus'), 'New')),
    h('p.small.muted', 'New captures are filed by the chief-of-staff agent three times a day (from Phase 3). Until then they wait here, safe.'),
    list.length ? h('div.list', ...list.map(c => {
      const img = c.photo ? h('img.photo-thumb', { alt: 'Captured photo', loading: 'lazy' }) : null;
      if (img) photoUrl(c.photo).then(u => { if (u) img.src = u; }).catch(() => {});
      return h('div.item', h('div.main',
        h('div.title', c.body || '(photo)'),
        h('div.sub', `${c.by} · ${niceDate(c.at)} ${c.at.slice(11, 16)} · ${c.status === 'new' ? 'waiting to be filed' : 'filed' + (c.filed_to ? ' to ' + c.filed_to.join(', ') : '')}${c.pending ? ' · waiting to send' : ''}`),
        img));
    })) : h('p.empty', 'No captures yet.'));
}
