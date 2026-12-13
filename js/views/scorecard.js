// Scorecard: one week against the launch plan's targets, the week's numbers
// (typed in by an owner from the store, Instagram and TikTok), and how the
// last eight weeks went. The arithmetic is hub/js/scorecard-core.js, the same
// code the Sunday routine uses. A figure nobody entered shows as "missing",
// never as zero.
import { h, fill, icon, toast, sheet, plainDate } from '../util.js';
import { data, save } from '../store.js';
import { TYPES } from '../schema.js';
import { MISSING, scorecardFrom, trend, withSocial, mondayOf, addDays, marylandToday } from '../scorecard-core.js';

const put = (el, ...kids) => { el.replaceChildren(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false)); return el; };
const strip = r => { const { path, id, pending, ...rec } = r; return rec; };

function brain() {
  const d = data();
  return {
    schedule: d.schedule,
    numbers: d.numbers,
    socialWeeks: d.socialWeeks,
    waitlist: d.waitlist,
    events: d.events,
    contacts: d.contacts.map(c => ({ ...c, logs: c.history })),
    recipes: d.lab.recipes,
    tasks: d.tasks,
    approvals: d.approvals,
    pours: d.pours, packing: d.packing, stockout: d.stockout, deliveries: d.deliveries, orders: d.orders, products: d.products,
  };
}

const missing = () => h('span.missing', 'missing');
const show = (v, fmt = String) => (v === MISSING ? missing() : fmt(v));
const money = v => `$${Number(v).toFixed(2)}`;
const leadNumber = s => { const m = /^\s*(\d[\d,]*)\b/.exec(String(s)); return m ? Number(m[1].replace(/,/g, '')) : null; };

// One launch target: what we have now, the plan's words, and a meter only when
// the plan's target starts with a plain number.
function targetCard(title, have, t, note, { meter = true } = {}) {
  const goal = t && meter ? leadNumber(t.target) : null;
  const pct = typeof have === 'number' && goal ? Math.min(100, Math.round(100 * have / goal)) : null;
  return h('div.target', { 'data-target': title },
    h('div.target-top', h('span.target-name', title), h('strong.target-have', have === MISSING ? missing() : String(have))),
    pct !== null ? h('div.meter', { role: 'img', 'aria-label': `${have} of ${goal}` }, h('span', { style: `width:${Math.max(pct, have > 0 ? 2 : 0)}%` })) : null,
    h('div.small.muted', t ? `Plan: ${t.target}, by ${t.by}` : 'No target in the plan'),
    note ? h('div.small.muted', note) : null);
}

// Trend bars for one figure, oldest week first. Tap a bar to read its value.
function bars(title, series, fmt = String) {
  const vals = series.map(s => s.value).filter(v => typeof v === 'number');
  const max = Math.max(1, ...vals);
  const latest = [...series].reverse().find(s => typeof s.value === 'number');
  const read = h('div.small.readout', { 'aria-live': 'polite' });
  const say = s => put(read, `Week of ${plainDate(s.week)}: `, typeof s.value === 'number' ? h('strong', fmt(s.value)) : missing());
  say(latest || series[series.length - 1]);
  return h('div.chart', { 'data-chart': title },
    h('div.chart-head', h('span', title), read),
    h('div.bars', ...series.map(s => {
      const has = typeof s.value === 'number';
      return h('button.bar', { type: 'button', 'aria-label': `Week of ${plainDate(s.week)}: ${has ? fmt(s.value) : 'missing'}`, onclick: () => say(s), onmouseenter: () => say(s) },
        has ? h('span.fill', { style: `height:${Math.max(2, Math.round(100 * s.value / max))}%` }) : h('span.gap', '?'));
    })),
    h('div.bar-dates', ...series.map((s, i) => h('span', i % 2 === series.length % 2 ? '' : plainDate(s.week).replace(/ \d{4}$/, '')))),
    vals.length ? h('div.small.muted', `Highest: ${fmt(Math.max(...vals))}`) : h('div.small.muted', 'No weeks entered yet.'));
}

export function scorecardView(root, ctx) {
  const today = marylandToday();
  const week = ctx.week || mondayOf(today);
  const b = brain();
  const s = scorecardFrom(b, week, today);
  const T = s.sales;
  const targets = b.schedule.launch_targets || [];
  const find = re => targets.find(t => re.test(t.goal));
  const rec = (b.numbers || []).find(r => r.path === `data/scorecard/${week}.md`) || null;
  const go = n => ctx.go({ week: addDays(week, 7 * n) });
  const isThis = week === mondayOf(today);

  // Waiting list size at the end of each of the last eight weeks.
  const wlTrend = [];
  for (let i = 7; i >= 0; i--) { const m = addDays(week, -7 * i); wlTrend.push({ week: m, value: scorecardFrom(b, m, today).waitlist.total }); }
  const packs = trend(withSocial(b.numbers, b.socialWeeks), 'packs_total', week);

  const row = (label, v) => [h('dt', label), h('dd', v)];
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Scorecard')),
    h('div.weekpick',
      h('button', { type: 'button', 'aria-label': 'Week before', onclick: () => go(-1) }, '‹'),
      h('div.weekname', h('strong', `${plainDate(s.week.from)} to ${plainDate(s.week.to)}`),
        h('div.small.muted', isThis ? 'This week' : (week < mondayOf(today) ? 'A past week' : 'A week ahead'))),
      h('button', { type: 'button', 'aria-label': 'Week after', onclick: () => go(1) }, '›')),
    h('div.card',
      h('div', s.stage ? [h('strong', s.stage.name), h('div.small.muted', s.stage.message)] : h('span.muted', s.plan_position === 'after' ? 'After the launch plan\'s weeks' : 'Before the launch plan\'s weeks start')),
      s.latest_launch ? h('div.small', { style: 'margin-top:6px' }, s.days_to_latest_launch >= 0 ? `${s.days_to_latest_launch} days from this Sunday to the latest launch date, ${plainDate(s.latest_launch)}.` : `The latest launch date was ${plainDate(s.latest_launch)}.`) : null),

    h('h2', 'Against the launch targets'),
    h('div.targets',
      targetCard('Waiting list', s.waitlist.with_email, find(/waiting list/i), `${s.waitlist.total} on the list, ${s.waitlist.with_email} with an email; ${s.waitlist.new_this_week} new this week${s.waitlist.events.length ? '. Events: ' + s.waitlist.events.map(e => `${e.name} ${e.signups} sign-up${e.signups === 1 ? '' : 's'}`).join('; ') : ''}`),
      targetCard('Guides fishing NVR', s.guides.with_baits, find(/guides/i), 'Guides at "Fishing it" or "Posted" in the CRM'),
      targetCard('Shops stocking', s.shops.stocking, find(/shops/i), 'Shops at "Stocked" or "Reordering" in the CRM'),
      targetCard('Packs sold this week', T.packs_total, find(/first-week/i), 'The plan\'s target is for launch week only', { meter: false }),
      targetCard('Stock on hand', T.stock === MISSING ? MISSING : `${T.stock.length} line${T.stock.length === 1 ? '' : 's'}`, find(/stock/i), T.stock === MISSING ? 'Type it in this week\'s numbers, or add stock entries (More, Stock)' : (T.stock_from ? `From ${T.stock_from}: ` : '') + T.stock.join('; '), { meter: false })),
    (() => { const next = (b.schedule.checkpoints || []).find(c => c.date >= s.week.from); return next ? h('p.small', { style: 'margin-top:12px' }, h('strong', `Next checkpoint, ${plainDate(next.date)}: `), next.what) : null; })(),

    h('h2', 'This week\'s numbers'),
    h('p.small.muted', rec ? `From: ${rec.source}. Entered by ${rec.updated_by}.` : 'Nobody has entered this week\'s numbers yet.'),
    h('dl.kv.card.numbers', { 'data-numbers': week },
      row('Packs sold, store', show(T.packs_store)),
      row('Packs sold, shops', show(T.packs_shops)),
      row('Packs sold in all', show(T.packs_total)),
      row('Revenue', show(T.revenue, money)),
      row('Store visitors', show(T.visitors)),
      row('Store orders', show(T.orders)),
      row('Share who buy', show(T.share_who_buy)),
      row('New Instagram followers', show(T.followers_instagram)),
      row('New TikTok followers', show(T.followers_tiktok)),
      row('Best post', show(T.best_post)),
      T.social_from ? row('Instagram figures from', T.social_from) : null,
      row('Ad spend', show(T.ad_spend, money)),
      row('Sales from ads', show(T.ad_sales, money)),
      row('Faulty-bait reports', show(T.faulty_reports)),
      row('Their cause', show(T.faulty_cause)),
      row('Hours pouring', show(T.pouring_hours)),
      row('Pours logged in the Lab', String(s.pours.logged_this_week))),
    week > mondayOf(today) ? h('p.small.muted', 'This week has not started yet, so there are no numbers to enter.')
      : h('button.primary.big.wide', { type: 'button', style: 'margin-top:12px', onclick: () => editNumbers(week, rec, ctx.me) },
        icon('plus'), rec ? 'Change this week\'s numbers' : 'Enter this week\'s numbers'),

    h('h2', 'Last eight weeks'),
    h('div.charts',
      bars('Packs sold', packs),
      bars('Revenue', trend(withSocial(b.numbers, b.socialWeeks), 'revenue', week), money),
      bars('Waiting list', wlTrend),
      bars('New Instagram followers', trend(withSocial(b.numbers, b.socialWeeks), 'followers_instagram', week)),
      bars('New TikTok followers', trend(withSocial(b.numbers, b.socialWeeks), 'followers_tiktok', week))),
    h('p.small.muted', 'A "?" is a week with no figure entered. It is missing, not zero.'),
  );
}

// The form for one week's numbers. An empty box is saved as missing; 0 is
// saved as 0. Where the figures came from is required, so anyone reading the
// scorecard later can check them.
// Counts of things: whole numbers only. Money and hours can have decimals.
const WHOLE = new Set(['packs_store', 'packs_shops', 'orders', 'visitors', 'followers_instagram', 'followers_tiktok', 'faulty_reports']);

export function editNumbers(week, rec, me) {
  const F = TYPES.numbers.fields;
  sheet(close => {
    const f = {};
    const num = k => { const whole = WHOLE.has(k); f[k] = h('input', { type: 'number', inputmode: whole ? 'numeric' : 'decimal', min: '0', step: whole ? '1' : 'any', value: typeof rec?.[k] === 'number' ? String(rec[k]) : '', 'aria-label': F[k].label }); return [h('label', F[k].label), f[k]]; };
    const txt = k => { f[k] = h('input', { value: rec?.[k] || '', 'aria-label': F[k].label }); return [h('label', F[k].label), f[k]]; };
    f.stock = h('textarea', { rows: 3, 'aria-label': F.stock.label, placeholder: 'One line each: colour, size and packs' }, (rec?.stock || []).join('\n'));
    f.source = h('input', { value: rec?.source || '', 'aria-label': F.source.label, placeholder: 'e.g. Shopify analytics, Instagram and TikTok apps' });
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const base = rec ? strip(rec) : null;
      const out = { ...(base || {}), week };
      for (const k of Object.keys(f)) delete out[k];
      for (const [k, el] of Object.entries(f)) {
        if (k === 'stock') { const lines = el.value.split('\n').map(x => x.trim()).filter(Boolean); if (lines.length) out.stock = lines; continue; }
        if (el.validity?.badInput) { err.textContent = `${F[k].label}: that is not a number.`; el.focus(); return; }
        const v = el.value.trim();
        if (v === '') continue;
        if (F[k].type === 'number') {
          const n = Number(v);
          if (!isFinite(n) || n < 0) { err.textContent = `${F[k].label}: give a number, 0 or more.`; el.focus(); return; }
          if (WHOLE.has(k) && !Number.isInteger(n)) { err.textContent = `${F[k].label}: give a whole number.`; el.focus(); return; }
          out[k] = n;
        } else out[k] = v;
      }
      if (!out.source) { err.textContent = 'Say where these figures came from.'; f.source.focus(); return; }
      const errs = await save(`data/scorecard/${week}.md`, out, { base, message: `Scorecard: numbers for the week of ${week}` });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Saved');
    };
    return [h('div.grab'), h('h3', `Numbers for the week of ${plainDate(week)}`),
      h('p.small.muted', 'Leave a box empty if you do not know it: it shows as missing. Type 0 only if it really was none.'),
      // novalidate: the checks below give plain messages instead of the browser's.
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('h4', 'Store (from Shopify)'),
        ...num('packs_store'), ...num('packs_shops'), ...num('revenue'), ...num('orders'), ...num('visitors'),
        h('h4', 'Instagram and TikTok (from each app\'s insights)'),
        ...num('followers_instagram'), ...num('followers_tiktok'), ...txt('best_post'),
        h('h4', 'Ads'),
        ...num('ad_spend'), ...num('ad_sales'),
        h('h4', 'Pouring and quality'),
        ...num('pouring_hours'), ...num('faulty_reports'), ...txt('faulty_cause'),
        h('label', F.stock.label), f.stock,
        h('label', F.source.label), f.source,
        err,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
          h('button.primary.grow', { type: 'submit' }, 'Save')))];
  }, { full: true });
}
