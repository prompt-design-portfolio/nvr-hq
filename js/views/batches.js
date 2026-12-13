// Batch codes (owners, 13 Dec 2026): Stock, Batches. One owners' record per
// batch in data/stock/batches/<code>.md, poured by us or made by a factory.
// Each batch has a QR for its packs, and a public page that shows nothing
// about the batch until an owner taps "Publish batch page".
import { h, icon, toast, sheet, chipGroup, today, niceDate } from '../util.js';
import { state, data, save } from '../store.js';
import { SIZES, STOCK_SOURCES } from '../schema.js';
import { GitHub, CONFIG } from '../github.js';
import { nextCode, qrSvg, batchUrl, publicBatch, MATERIALS } from '../batch-core.js';

const strip = r => { const { path, id, pending, body, ...rec } = r; return rec; };
const n = v => Number(v || 0).toLocaleString('en-US');
const PUBLISHED = 'site/data/batches.json';
const bayRepo = () => new GitHub(state().gh?.token, { ...CONFIG, repo: 'nvr-bay' });

export function batchesSection() {
  const list = [...data().batches].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.code).localeCompare(String(a.code)));
  return [
    h('h2', 'Batches'),
    h('button.wide', { type: 'button', 'data-new-batch': '', onclick: () => editBatch(null) }, icon('plus'), 'New batch code'),
    list.length ? h('div.list', ...list.slice(0, 20).map(b => h('button.item', { type: 'button', 'data-batch': b.code, onclick: () => showBatch(b) },
      h('div.main', h('div.title', b.code), h('div.sub', [`${b.size} ${b.colour}`, `${n(b.quantity)} baits`, STOCK_SOURCES[b.source], niceDate(b.date), b.page === 'published' ? 'page published' : '', b.pending ? 'waiting to send' : ''].filter(Boolean).join(' · '))))))
      : h('p.empty', 'No batch codes yet. Make one for each pour session or factory delivery, before the packs are printed.'),
  ];
}

// prefill: { source, from, date, size, colour, recipe, quantity } from a pour or order.
export function editBatch(prefill) {
  sheet(close => {
    const p = prefill || {};
    const src = chipGroup(STOCK_SOURCES, p.source || 'hand', v => { fromPick.replaceWith(fromPick = pickFrom(v)); country.value = v === 'hand' ? 'United States' : ''; }, { label: 'Made by' });
    const date = h('input', { type: 'date', value: p.date || today(), 'aria-label': 'Date made' });
    const size = chipGroup(Object.fromEntries(SIZES.map(s => [s, s])), p.size || null, null, { label: 'Size' });
    const colour = h('input', { value: p.colour || '', 'aria-label': 'Colour' });
    const quantity = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: p.quantity ?? '', 'aria-label': 'Baits in the batch' });
    const country = h('input', { value: p.country || ((p.source || 'hand') === 'hand' ? 'United States' : ''), 'aria-label': 'Country of origin' });
    const material = chipGroup(MATERIALS, p.material || null, null, { label: 'Material' });
    const pickFrom = s => {
      const opts = s === 'hand'
        ? data().pours.map(x => [x.id, `${niceDate(x.date)}: ${x.size} ${x.colour}, ${n(x.poured - (x.rejected || 0))} good`])
        : data().orders.filter(o => o.kind === 'production').map(o => [o.id, `${o.number}`]);
      return h('select', { 'aria-label': s === 'hand' ? 'Pour session' : 'Order', onchange: e => fill(e.target.value) },
        h('option', { value: '' }, s === 'hand' ? 'Which pour session?' : 'Which order?'), ...opts.map(([v, t]) => h('option', { value: v, selected: p.from === v }, t)));
    };
    let fromPick = pickFrom(p.source || 'hand');
    // Choosing a pour fills in what the pour already says.
    const fill = id => {
      const x = data().pours.find(r => r.id === id);
      if (!x) return;
      date.value = x.date; size.value = x.size; colour.value = x.colour;
      quantity.value = x.poured - (x.rejected || 0);
    };
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      if (!size.value) { err.textContent = 'Choose the size.'; return; }
      if (!colour.value.trim()) { err.textContent = 'Type the colour.'; return; }
      if (!/^\d+$/.test(quantity.value) || Number(quantity.value) < 1) { err.textContent = 'Type how many baits are in the batch.'; return; }
      if (!country.value.trim()) { err.textContent = 'Type the country it was made in.'; return; }
      if (!material.value) { err.textContent = 'Choose the material.'; return; }
      const used = data().batches.map(b => b.code);
      const code = nextCode(date.value, size.value, used);
      if (!code) { err.textContent = 'No code is free for that date and size.'; return; }
      const pour = src.value === 'hand' ? data().pours.find(r => r.id === fromPick.value) : null;
      const rec = { code, date: date.value, source: src.value, ...(fromPick.value ? { from: fromPick.value } : {}), size: size.value, colour: colour.value.trim(),
        ...(pour?.recipe ? { recipe: pour.recipe } : {}), quantity: Number(quantity.value), country: country.value.trim(), material: material.value, page: 'unpublished' };
      const errs = await save(`data/stock/batches/${code}.md`, rec, { message: `Stock: batch code ${code}` });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast(`Batch ${code} saved`);
      showBatch({ ...rec, path: `data/stock/batches/${code}.md` });
    };
    return [h('div.grab'), h('h3', 'New batch code'),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Made by'), src.el, h('label', 'From'), fromPick,
        h('label', 'Date made'), date, h('label', 'Size'), size.el, h('label', 'Colour'), colour,
        h('label', 'Baits in the batch'), quantity, h('label', 'Country of origin'), country, h('label', 'Material'), material.el,
        h('p.small.muted', 'The code is made from the date and size, for example NB-L347-5A: 2026 (L), day 347, 5 inch, the first that day.'),
        err, h('div.row', h('button.ghost', { type: 'button', onclick: close }, 'Cancel'), h('button.primary.grow', { type: 'submit' }, 'Make the code')))];
  }, { full: true });
}

export function download(name, blob) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export async function pngOf(svg, px = 600) {
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await img.decode();
  const c = h('canvas', { width: px, height: px });
  c.getContext('2d').drawImage(img, 0, 0, px, px);
  URL.revokeObjectURL(img.src);
  return new Promise(r => c.toBlob(r, 'image/png'));
}

export function showBatch(b) {
  sheet(close => {
    const url = batchUrl(b.code);
    const { svg } = qrSvg(url, { mm: 20 });
    const qr = h('div.qr', { 'data-qr': b.code, 'aria-label': `QR code for ${b.code}` });
    qr.innerHTML = svg;            // made here from the code alone; no outside text
    const status = h('p', { 'data-page-status': '' }, b.page === 'published' ? 'The batch page is published.' : 'The batch page is not published: the QR opens a page that says only NVR Baits, with a link to the store.');
    const publish = async on => {
      if (on && !confirm(`Publish the page for ${b.code}? Anyone who scans the pack will see: ${Object.values(publicBatch(b)).filter(Boolean).join(', ')}.`)) return;
      try {
        let sha = null, cur = { batches: [] };
        try { const f = await bayRepo().file(PUBLISHED); sha = f.sha; cur = JSON.parse(f.text); } catch (e) { if (e.status !== 404) throw e; }
        const others = (cur.batches || []).filter(x => x.code !== b.code);
        const next = { ...cur, batches: on ? [...others, publicBatch(b)].sort((x, y) => x.code.localeCompare(y.code)) : others };
        await bayRepo().put(PUBLISHED, { text: JSON.stringify(next, null, 2) + '\n', sha, message: `Batch page ${on ? 'published' : 'taken down'}: ${b.code}` });
      } catch (e) {
        toast(e.status === 404 || e.status === 403 ? 'Your access token does not reach nvr-bay yet; add it to your token (setup guide, step 3).' : e.status === 409 ? 'Someone else just changed the batch pages; try again.' : e.message);
        return;
      }
      const errs = await save(b.path, { ...strip(b), page: on ? 'published' : 'unpublished', page_by: data().me, page_at: new Date().toISOString() }, { base: strip(b), message: `Stock: batch page ${on ? 'published' : 'taken down'} ${b.code}` });
      if (errs.length) { toast(errs[0]); return; }
      b.page = on ? 'published' : 'unpublished';
      status.textContent = on ? 'The batch page is published. It shows within a few minutes.' : 'The batch page is taken down.';
      toast(on ? 'Published' : 'Taken down');
    };
    return [h('div.grab'), h('div.row', h('h3.grow', b.code), h('button.ghost', { type: 'button', onclick: close }, 'Close')),
      h('p', `${b.size} ${b.colour}, ${n(b.quantity)} baits, ${STOCK_SOURCES[b.source].toLowerCase()}, made ${niceDate(b.date, true)}. ${b.country}; ${b.material}.`),
      qr,
      h('p.small.muted', `Opens ${url}. Print it at least 2 cm across. A printed QR can never be changed, so settle the address before the first print run.`),
      h('div.row.wrap',
        h('button', { type: 'button', onclick: () => download(`${b.code}-qr.svg`, new Blob([svg], { type: 'image/svg+xml' })) }, 'Save QR (SVG, for the printer)'),
        h('button', { type: 'button', onclick: async () => download(`${b.code}-qr.png`, await pngOf(svg)) }, 'Save QR (PNG)')),
      h('h4', 'Public batch page'), status,
      h('p.small.muted', 'When published it shows only: size, colour, the month made, where it was made, and the material.'),
      h('div.row.wrap',
        h('button.primary', { type: 'button', 'data-publish': '', onclick: () => publish(true) }, 'Publish batch page'),
        h('button', { type: 'button', onclick: () => confirm('Take the page down? The QR will show only NVR Baits again.') && publish(false) }, 'Take it down'))];
  }, { full: true });
}
