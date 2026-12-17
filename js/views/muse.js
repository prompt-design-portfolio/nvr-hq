// Meta Muse, NVR's social media agent and secretary (owners, 12 Dec 2026).
// This screen holds Muse's four switches. All are off unless an owner turns
// one on here (a switch missing from the file is off); each shows who changed
// it and when. They live in one file,
// data/settings/muse.md, which Muse reads. Muse's rules are docs/muse.md.
import { h, fill, icon, niceDate, nowStamp, toast } from '../util.js';
import { data, save } from '../store.js';
import { MUSE_SWITCHES, MUSE_SWITCH_HELP } from '../schema.js';
import { isMarketing, MARKETING_APPROVALS } from './approvals.js';

const PATH = 'data/settings/muse.md';
const when = s => s ? `${niceDate(s, true)} ${s.slice(11, 16)}` : '';

// The switches, as cards. Also shown in Marketing, Muse.
export function museSwitches(ctx) {
  const me = data().me;
  const rec = data().muse;
  const base = rec ? (({ path: _p, id: _i, pending: _x, body: _b, ...f }) => f)(rec) : null;
  const flip = async k => {
    const cur = Object.fromEntries(Object.keys(MUSE_SWITCHES).flatMap(s => [[s, rec?.[s] === 'on' ? 'on' : 'off'], [`${s}_by`, rec?.[`${s}_by`]], [`${s}_at`, rec?.[`${s}_at`]]]));
    const on = cur[k] === 'on';
    const next = { ...cur, [k]: on ? 'off' : 'on', [`${k}_by`]: me, [`${k}_at`]: nowStamp() };
    for (const f of Object.keys(next)) if (next[f] == null) delete next[f];
    const errs = await save(PATH, next, { base, message: `Muse switch ${on ? 'off' : 'on'}: ${MUSE_SWITCHES[k]}` });
    if (errs.length) { toast(errs[0]); return; }
    toast(on ? 'Turned off' : 'Turned on');
    ctx.redraw();
  };
  return [h('p.small.muted', 'Off means Muse does not do it. Only a switch turned on here counts.'),
    ...Object.entries(MUSE_SWITCHES).map(([k, label]) => {
      const on = rec?.[k] === 'on';
      const by = rec?.[`${k}_by`];
      return h('div.card', { 'data-muse-switch': k },
        h('div.row', { style: 'align-items:center' },
          h('div.grow', h('div', h('strong', label)),
            h('div.small.muted', `${on ? 'On' : 'Off'}${by ? `, changed by ${by} ${when(rec[`${k}_at`])}` : ', never changed'}`),
            MUSE_SWITCH_HELP[k] ? h('div.small', { 'data-switch-help': k, style: 'margin-top:4px' }, MUSE_SWITCH_HELP[k]) : null),
          h('button', { role: 'switch', 'aria-checked': String(on), 'aria-label': label, onclick: () => flip(k) }, on ? 'Turn off' : 'Turn on')));
    })];
}

export function museView(root, ctx) {
  const drafts = data().approvals.filter(a => a.drafted_by === 'Muse' && a.status === 'awaiting' && isMarketing(a)).length;
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Muse')),
    h('p.small.muted', 'Meta Muse drafts posts, emails, messages, invites and content ideas, files your voice captures, and posts to Instagram only what one of you approves in Approvals. With "Send approved outbound DMs" on, it also sends an Instagram message you approved, when you tell it which one. Its rules: docs/muse.md (Library).'),
    h('div.list',
      h('a.item', { href: MARKETING_APPROVALS }, h('div.main', h('div.title', 'Muse\'s drafts waiting'), h('div.sub', 'Approve, edit or reject them in Marketing, Approvals')), drafts ? h('span.badge.gold', String(drafts)) : h('span.badge', '0'))),
    h('h2', 'Switches'),
    ...museSwitches(ctx));
}
