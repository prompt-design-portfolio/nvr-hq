// More: who is signed in, sync, lock, sign out.
import { h, fill, icon, niceDate } from '../util.js';
import { state, sync, flush, data, save } from '../store.js';
import { CONFIG } from '../github.js';
import { wipe } from '../vault.js';
import { VERSION } from '../version.js';

export function moreView(root, ctx) {
  const S = state();
  const waiting = S.queue.length;
  fill(root, 
    h('div.topbar', h('h1', 'More')),
    h('div.list',
      h('a.item', { href: '#/scorecard' }, h('div.main', h('div.title', 'Scorecard'), h('div.sub', 'This week against the launch targets; enter the week\'s numbers'))),
      h('a.item', { href: '#/money' }, h('div.main', h('div.title', 'Money'), h('div.sub', 'Expenses, money in, the 50/50 split, CSV for the accountant'))),
      h('a.item', { href: '#/stock' }, h('div.main', h('div.title', 'Stock'), h('div.sub', 'Pouring, packing, stock on hand and on order, cost per pack'))),
      h('a.item', { href: '#/mfg' }, h('div.main', h('div.title', 'Manufacturing'), h('div.sub', 'Quotes as given, samples, orders and receiving'))),
      h('a.item', { href: '#/library' }, h('div.main', h('div.title', 'Library'), h('div.sub', 'Search plans, research, vendors, drawings, CAD and brand files'))),
      (n => h('a.item', { href: '#/approvals' }, h('div.main', h('div.title', 'Approvals'), h('div.sub', 'Drafts waiting for a yes or no')), n ? h('span.badge.gold', String(n)) : null))(data().approvals.filter(a => a.status === 'awaiting').length),
      h('a.item', { href: '#/muse' }, h('div.main', h('div.title', 'Muse'), h('div.sub', 'Muse\'s switches and drafts waiting'))),
      h('a.item', { href: '#/briefings' }, h('div.main', h('div.title', 'Briefings'), h('div.sub', 'The Sunday briefing and other notes from the agents'))),
      h('a.item', { href: '#/waitlist' }, h('div.main', h('div.title', 'Waiting list'), h('div.sub', 'People waiting for baits, and store sign-ups'))),
      h('a.item', { href: '#/drops' }, h('div.main', h('div.title', 'Drops'), h('div.sub', 'Limited releases, early access and announcements'))),
      h('a.item', { href: '#/lab' }, h('div.main', h('div.title', 'Pour Recipe Lab'), h('div.sub', 'Dye shelf, colour mixer, pour log with photos'))),
      h('a.item', { href: '#/designs' }, h('div.main', h('div.title', '3D viewers'), h('div.sub', 'Bait and mold, V5.4 first, older versions kept'))),
      h('a.item', { href: '#/guide' }, h('div.main', h('div.title', 'User guide'), h('div.sub', 'How to use every feature'))),
      h('a.item', { href: '#/captures' }, h('div.main', h('div.title', 'Captures'), h('div.sub', 'Notes and photos waiting to be filed'))),
      h('a.item', { href: '#/products' }, h('div.main', h('div.title', 'Price and colours'), h('div.sub', 'Set the price and launch colours for each size')))),
    digestCard(S.me, ctx),
    h('h2', 'This phone'),
    h('dl.kv.card',
      h('dt', 'Signed in as'), h('dd', `${S.me} (GitHub: ${S.login})`),
      h('dt', 'Brain'), h('dd', `${CONFIG.owner}/${CONFIG.repo}, ${CONFIG.branch}`),
      h('dt', 'Last synced'), h('dd', S.syncedAt ? `${niceDate(S.syncedAt)} ${S.syncedAt.slice(11, 16)}` : 'Never'),
      h('dt', 'Waiting to send'), h('dd', String(waiting)),
      S.error ? [h('dt', 'Problem'), h('dd.late', S.error === 'offline' ? 'No signal' : S.error)] : null,
      h('dt', 'Version'), h('dd', VERSION)),
    h('div.stack', { style: 'margin-top:14px' },
      h('button.wide', { onclick: async () => { await flush(); await sync(); ctx.redraw(); } }, icon('sync'), S.syncing ? 'Syncing…' : 'Sync now'),
      h('button.wide', { onclick: () => location.reload() }, 'Lock now'),
      h('button.wide.danger', { onclick: async () => {
        const warn = waiting ? `${waiting} save(s) have not been sent yet and will be lost. ` : '';
        if (confirm(`${warn}Sign this phone out of NVR HQ? You will need your token again.`)) { await wipe(); location.reload(); }
      } }, 'Sign out this phone')),
    h('p.small.muted', { style: 'margin-top:18px' }, 'If this phone is lost: sign in to github.com on any device, go to Settings → Developer settings → Personal access tokens, and delete the NVR HQ token. The hub on the lost phone stops working at once.'),
  );
}

// Morning digest (owners' decision, 11 Dec 2026): each owner turns their own
// email on or off. data/settings/<owner>.md; on unless it says off.
function digestCard(me, ctx) {
  if (me !== 'Corey' && me !== 'James') return null;
  const path = `data/settings/${me.toLowerCase()}.md`;
  const rec = data().settings.find(r => r.path === path);
  const on = !rec || rec.digest !== 'off';
  const flip = async () => {
    const base = rec ? (({ path: _p, id: _i, pending: _x, body: _b, ...f }) => f)(rec) : null;
    await save(path, { owner: me, digest: on ? 'off' : 'on' }, { base, message: `${me}: morning digest ${on ? 'off' : 'on'}` });
    ctx.redraw();
  };
  return [h('h2', 'Morning digest'),
    h('div.card',
      h('div.row', { style: 'align-items:center' },
        h('div.grow', h('div', h('strong', on ? 'On' : 'Off')),
          h('div.small.muted', on ? `Each morning about 7 am, "${me}: NVR digest" comes to the company mailbox: your tasks, CRM next steps, approvals waiting, tasks with no owner and dates.` : 'No digest email for you. James and Corey each have their own switch.')),
        h('button', { role: 'switch', 'aria-checked': String(on), 'aria-label': 'Morning digest email', 'data-digest-switch': '', onclick: flip }, on ? 'Turn off' : 'Turn on')))];
}
