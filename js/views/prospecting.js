// Prospecting settings (Corey, 12 Dec 2026): what the prospecting skill looks
// for when an owner asks Claude to find new guides, charter captains and
// tackle shops. One file, data/settings/prospecting.md. The skill reads it;
// only an owner's save here changes it.
import { h, fill, icon, niceDate, toast } from '../util.js';
import { data, save } from '../store.js';

const PATH = 'data/settings/prospecting.md';

export function prospectingView(root, ctx) {
  const rec = data().prospecting;
  const base = rec ? (({ path: _p, id: _i, pending: _x, body: _b, ...f }) => f)(rec) : null;
  const num = (name, label, v, max) => h('div', h('label', { for: `p-${name}` }, label),
    h(`input#p-${name}`, { type: 'number', inputmode: 'numeric', min: '0', max: String(max), value: v ?? '', 'data-field': name }));
  const txt = (name, label, v, attrs = {}) => h('div', h('label', { for: `p-${name}` }, label),
    h(`input#p-${name}`, { type: 'text', value: v ?? '', 'data-field': name, ...attrs }));
  const areas = h('textarea#p-regions', { rows: '4', 'data-field': 'regions', placeholder: 'One area per line, up to 4' }, (rec?.regions || []).join('\n'));
  const msg = h('p.small', { role: 'status' });

  const collect = () => {
    const v = id => root.querySelector(`#p-${id}`).value.trim();
    const n = id => v(id) === '' ? undefined : Number(v(id));
    const out = {
      guides: n('guides') ?? 0, shops: n('shops') ?? 0,
      state: v('state'), state_abbr: v('state_abbr').toUpperCase(),
      waters: v('waters') || undefined,
      regions: areas.value.split('\n').map(x => x.trim()).filter(Boolean),
      species: v('species') || undefined, guide_style: v('guide_style') || undefined,
      exclude: v('exclude') || undefined, extra: n('extra'),
    };
    if (!out.regions.length) delete out.regions;
    for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
    return out;
  };
  const go = async () => {
    const rec2 = collect();
    const res = await save(PATH, rec2, { base, message: `Prospecting settings: ${rec2.guides} guides, ${rec2.shops} shops` });
    if (res.length) { msg.textContent = res[0]; msg.className = 'small late'; return; }
    toast('Saved');
    ctx.redraw();
  };

  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Prospecting')),
    h('p.small.muted', 'What Claude looks for when one of you asks it to find new guides, charter captains and tackle shops. Every find comes to Approvals as a draft with its sources; nobody is contacted.'),
    h('div.card.stack', { 'data-prospecting': '' },
      h('div.row', num('guides', 'Guides and captains', rec?.guides, 40), num('shops', 'Tackle shops', rec?.shops, 40)),
      h('div.row', txt('state', 'State', rec?.state), txt('state_abbr', 'Abbreviation', rec?.state_abbr, { maxlength: '2', autocapitalize: 'characters' })),
      txt('waters', 'Where in the state', rec?.waters),
      h('div', h('label', { for: 'p-regions' }, 'Areas, one per line (each is searched side by side)'), areas),
      txt('species', 'Fish the guides should target', rec?.species),
      txt('guide_style', 'What kind of guide', rec?.guide_style),
      txt('exclude', 'Shops to leave out', rec?.exclude),
      num('extra', 'Ask for this % more (some get dropped)', rec?.extra ?? 20, 100),
      h('button.primary.big.wide', { type: 'button', 'data-save-prospecting': '', onclick: go }, 'Save settings'),
      msg),
    rec ? h('p.small.muted', `Last changed by ${rec.updated_by}${rec.updated_at ? `, ${niceDate(rec.updated_at.slice(0, 10), true)} ${rec.updated_at.slice(11, 16)}` : ''}.`) : null,
    h('h2', 'How to run it'),
    h('ol.small',
      h('li', 'Open Claude Code on the NVRBaits repository (your phone, the web or a computer).'),
      h('li', 'Say "run prospecting". To change something for one run only, say it: "find 5 guides on the Eastern Shore".'),
      h('li', 'Claude shows the plan and waits for your go. The search takes about 15 to 40 minutes.'),
      h('li', 'The finds arrive in Approvals. Approve to add one to the CRM; reject to drop it.')),
  );
}
