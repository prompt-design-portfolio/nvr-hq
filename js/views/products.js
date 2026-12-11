// Price and colours: the owners' open product decisions, editable from the
// phone. Each stays "open" until an owner marks it decided.
import { h, fill, toast, sheet, chipGroup, niceDate } from '../util.js';
import { data, save } from '../store.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const money = n => `$${Number(n).toFixed(2)}`;
const STATUS = { open: 'Still open', decided: 'Decided' };

export function productsView(root, ctx) {
  const products = data().products;
  fill(root,
    h('div.topbar', h('h1', 'Price and colours')),
    h('p.small.muted', 'Tap a size to set its price and launch colours. Mark each one decided when you both agree.'),
    products.length ? h('div.list', ...products.map(p => h('button.item', { type: 'button', 'data-product': p.id, onclick: () => editProduct(p) },
      h('div.main', h('div.title', p.name),
        h('div.sub', `${p.pack} per pack · `, p.price_status === 'decided' ? money(p.price) : h('span.late', p.price ? `price open (${money(p.price)} pencilled in)` : 'price open')),
        h('div.sub', p.colours_status === 'decided' ? `${p.colours.length} colours: ${p.colours.join(', ')}` : h('span.late', (p.colours || []).length ? `colours open (${p.colours.length} pencilled in)` : 'colours open'))),
      p.pending ? h('span.end', 'waiting to send') : null)))
      : h('p.empty', 'No product records yet (data/products/).'),
  );
}

export function editProduct(p) {
  sheet(close => {
    const base = strip(p);
    const priceIn = h('input#price', { type: 'text', inputmode: 'decimal', value: p.price ? String(p.price) : '', placeholder: 'e.g. 9.99', 'aria-label': 'Price per pack in dollars' });
    const quick = (p.price_options || []).map(o => h('button.chip', { type: 'button', onclick: () => { priceIn.value = o; } }, `$${o}`));
    const priceStatus = chipGroup(STATUS, p.price_status, null, { label: 'Price status' });
    const coloursIn = h('textarea#colours', { rows: 7, 'aria-label': 'Launch colours, one per line', placeholder: 'One colour per line' }, (p.colours || []).join('\n'));
    const fillWith = (label, list) => list?.length ? h('button.chip', { type: 'button', onclick: () => { coloursIn.value = list.join('\n'); } }, label) : null;
    const colourStatus = chipGroup(STATUS, p.colours_status, null, { label: 'Colours status' });
    const err = h('p.field-error', { role: 'alert' });
    return [h('div.grab'), h('h3', p.name),
      h('p.small.muted', `${p.size} · ${p.pack} per pack`),
      h('label', 'Price per pack ($)'), priceIn,
      quick.length ? h('div.chips', { style: 'margin-top:8px' }, ...quick) : null,
      h('p.small.muted', { style: 'margin:10px 0 4px' }, 'The price is'), priceStatus.el,
      h('label', 'Launch colours (one per line)'),
      h('div.chips', { style: 'margin-bottom:8px' }, fillWith(`Launch plan list (${(p.colours_plan || []).length})`, p.colours_plan), fillWith(`Store names (${(p.colours_store || []).length})`, p.colours_store)),
      coloursIn, h('p.small.muted', { style: 'margin:10px 0 4px' }, 'The colours are'), colourStatus.el,
      p.body ? h('p.small.muted', { style: 'margin-top:14px;white-space:pre-line' }, p.body.replace(/([^\n])\n(?!\n)/g, '$1 ')) : null,
      h('p.small.muted', `Last changed by ${p.updated_by}, ${niceDate(p.updated_at)}`),
      err,
      h('div.sheet-actions.row',
        h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
        h('button.primary.grow', { type: 'button', onclick: async () => {
          const raw = priceIn.value.replace(/[$\s,]/g, '');
          if (raw && !/^\d+(\.\d{1,2})?$/.test(raw)) { err.textContent = 'Price must be a number like 9.99'; return; }
          const colours = coloursIn.value.split('\n').map(x => x.trim()).filter(Boolean);
          const rec = { ...base, price: raw ? Number(raw) : undefined, price_status: priceStatus.value, colours: colours.length ? colours : undefined, colours_status: colourStatus.value };
          const errs = await save(p.path, rec, { base, message: `Price and colours: ${p.name}` });
          if (errs.length) { err.textContent = errs.join('; '); return; }
          close(); toast('Saved');
        } }, 'Save'))];
  });
}
