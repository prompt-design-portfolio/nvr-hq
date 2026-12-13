// The weekly scorecard's arithmetic, shared by the hub (Scorecard screen) and
// tools/scorecard.mjs (the Sunday routine), so the two can never disagree.
// It reads plain records already loaded into a "brain" object and never
// estimates: a figure nobody entered is MISSING, never zero.
//
// brain = {
//   schedule,                         data/launch/schedule.yaml, parsed
//   numbers:   [{ path, ...record }], data/scorecard/<monday>.md
//   waitlist:  [{ path, ...record }],
//   contacts:  [{ id, path, ...contact, logs: [{ path, ...log }] }],
//   recipes:   [{ ...json }],         data/lab/recipes/*.json
//   tasks:     [{ path, ...record }],
//   approvals: [{ path, ...record }],
//   pours, packing, stockout, deliveries, orders, products: stock entries (optional)
// }
import { STAGES, STAGE_LABELS, WAIT_SOURCES, STOCK_SOURCES } from './schema.js';
import { productionFigures, stockOnHand } from './mfg-core.js';
import { eventsInWeek } from './show-core.js';

export const MISSING = 'missing';

export function marylandToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
}
export const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export function mondayOf(d) {
  const day = new Date(d + 'T12:00:00Z').getUTCDay();
  return addDays(d, -((day + 6) % 7));
}
const day = v => (typeof v === 'string' ? v.slice(0, 10) : '');
const byDateThenPath = (a, b) => (day(a.date) + (a.path || '')).localeCompare(day(b.date) + (b.path || ''));

// Muse's weekly figures (data/social/weekly/<Monday>-<platform>.md) fill the
// week's Instagram figures so nobody types them. A figure Muse gave wins; one
// it did not give falls back to what an owner typed, or stays missing.
export function withSocial(numbers = [], socialWeeks = []) {
  const out = numbers.map(r => ({ ...r }));
  for (const w of socialWeeks) {
    if (w.platform !== 'instagram' || !w.week) continue;
    const path = `data/scorecard/${w.week}.md`;
    let r = out.find(x => x.path === path);
    if (!r) { r = { path, week: w.week, source: `Muse (${w.path})` }; out.push(r); }
    const took = [];
    if (typeof w.new_followers === 'number') { r.followers_instagram = w.new_followers; took.push('new Instagram followers'); }
    if (w.best_post) { r.best_post = w.best_post; took.push('best post'); }
    if (took.length) r.social_from = `${took.join(' and ')} from Muse, ${w.path} (${w.source})`;
  }
  return out;
}

// The figures an owner types in for one week, with missing ones marked.
export function weekFigures(n) {
  const get = k => (n && typeof n[k] === 'number' ? n[k] : MISSING);
  const sold = [get('packs_store'), get('packs_shops')];
  const orders = get('orders'), visitors = get('visitors');
  return {
    packs_store: get('packs_store'),
    packs_shops: get('packs_shops'),
    packs_total: sold.includes(MISSING) ? MISSING : sold[0] + sold[1],
    revenue: get('revenue'),
    orders,
    visitors,
    // Worked out, not entered: orders divided by visitors, only when both exist.
    share_who_buy: (typeof orders === 'number' && typeof visitors === 'number' && visitors > 0)
      ? `${(100 * orders / visitors).toFixed(1)}% (worked out: orders ÷ visitors)` : MISSING,
    followers_instagram: get('followers_instagram'),
    followers_tiktok: get('followers_tiktok'),
    best_post: (n && n.best_post) || MISSING,
    ad_spend: get('ad_spend'),
    ad_sales: get('ad_sales'),
    faulty_reports: get('faulty_reports'),
    faulty_cause: (n && n.faulty_cause) || (get('faulty_reports') === 0 ? 'none reported' : MISSING),
    pouring_hours: get('pouring_hours'),
    stock: (n && Array.isArray(n.stock) && n.stock.length) ? n.stock : MISSING,
  };
}

export function scorecardFrom(brain, anyDate, today = marylandToday()) {
  const monday = mondayOf(anyDate);
  const sunday = addDays(monday, 6);
  // "Late" means due before today (CLAUDE.md). For a past week, today is its
  // Sunday; for a week not yet started, its Monday.
  const asOf = today < monday ? monday : today > sunday ? sunday : today;
  const nextMon = addDays(monday, 7), nextSun = addDays(monday, 13);
  const sched = brain.schedule || {};
  const out = { week: { from: monday, to: sunday }, as_of: asOf, latest_launch: sched.launch_latest, sources: ['data/launch/schedule.yaml'] };

  // Where the launch plan is this week.
  // The latest stage the week touches: the week of 29 March 2027 is launch
  // week, though it starts in Count down.
  const stages = sched.stages || [];
  const stage = stages.filter(s => monday <= s.to && sunday >= s.from).pop();
  out.stage = stage ? { name: stage.name, message: stage.message } : null;
  out.plan_position = stage ? 'in' : stages.length && sunday < stages[0].from ? 'before' : stages.length ? 'after' : 'unknown';
  out.days_to_latest_launch = Math.round((new Date(sched.launch_latest + 'T12:00:00Z') - new Date(sunday + 'T12:00:00Z')) / 864e5);

  // Figures only a person or an outside system knows: data/scorecard/<monday>.md
  const numPath = `data/scorecard/${monday}.md`;
  const socialWeeks = brain.socialWeeks || [];
  const n = withSocial(brain.numbers || [], socialWeeks).find(r => r.path === numPath) || null;
  const typed = (brain.numbers || []).some(r => r.path === numPath);
  if (typed) out.sources.push(numPath);
  out.sales = { ...weekFigures(n), figures_from: typed ? (n.source || MISSING) : `no file ${numPath} yet` };
  if (n?.social_from) out.sales.social_from = n.social_from;
  // Everything Muse gave for the week, per platform, with its source.
  out.social = socialWeeks.filter(w => w.week === monday).map(w => ({ platform: w.platform, file: w.path, source: w.source,
    ...Object.fromEntries(['followers', 'new_followers', 'reach', 'profile_visits', 'posts', 'best_post'].map(k => [k, w[k] ?? MISSING])) }));
  for (const w of out.social) out.sources.push(w.file);

  // Production and stock come from the stock entries when there are any, so
  // they are not typed twice: they replace the typed figures.
  const stockIn = { pours: brain.pours || [], packing: brain.packing || [], stockout: brain.stockout || [], deliveries: brain.deliveries || [], orders: brain.orders || [], products: brain.products || [] };
  if (stockIn.pours.length || stockIn.packing.length || stockIn.stockout.length || stockIn.deliveries.length) {
    const prod = productionFigures(stockIn, monday, sunday);
    out.production = prod;
    // Entries win when every pour that week has its hours; otherwise a typed figure stands.
    if (prod.pour_sessions && (prod.pouring_hours !== MISSING || typeof out.sales.pouring_hours !== 'number')) { out.sales.pouring_hours = prod.pouring_hours; out.sales.pouring_hours_from = 'pour sessions in data/stock/pours'; }
    else if (prod.pour_sessions) out.sales.pouring_hours_from = 'typed in the week\'s numbers (some pour sessions have no hours)';
    if (Array.isArray(out.sales.stock)) out.sales.stock_typed = out.sales.stock;
    const oh = stockOnHand(stockIn, sunday);
    out.sales.stock = oh.rows.length ? oh.rows.map(r => `${r.size} ${r.colour} (${(STOCK_SOURCES[r.source] || r.source).toLowerCase()}): ${r.baits} loose baits, ${r.packs} packs`) : MISSING;
    out.sales.stock_from = `stock entries as of ${sunday}`;
    out.stock_problems = oh.problems;
    out.sources.push('data/stock/');
    if (stockIn.deliveries.length) out.sources.push('data/mfg/deliveries/');
  }

  // Waiting list: people in data/waitlist added on or before Sunday.
  const wl = (brain.waitlist || []).filter(p => day(p.date) && day(p.date) <= sunday);
  if (wl.length) out.sources.push('data/waitlist/');
  const active = wl.filter(p => p.status !== 'removed');
  const bySource = {};
  for (const p of active) { const k = WAIT_SOURCES[p.source] || p.source || 'not given'; bySource[k] = (bySource[k] || 0) + 1; }
  out.waitlist = {
    total: active.length,
    new_this_week: active.filter(p => day(p.date) >= monday).length,
    with_email: active.filter(p => p.email).length,
    removed: wl.length - active.length,
    by_source: bySource,
    // Show mode: each event held this week and its sign-ups (data/events).
    events: eventsInWeek(brain.events || [], brain.waitlist || [], monday, sunday),
    next_checkpoints: (sched.checkpoints || []).filter(c => c.date >= monday && /waiting-list/i.test(c.what)).slice(0, 1)
      .concat((sched.launch_targets || []).filter(t => /waiting list/i.test(t.goal)).map(t => ({ date: t.by, what: t.target }))),
  };

  // Shops and guides: each contact's stage as of Sunday (newest log that sets one).
  const contacts = [...(brain.contacts || [])].sort((a, b) => a.id.localeCompare(b.id));
  const byType = {};
  const visits = [];
  const nextSteps = [];
  for (const c of contacts) {
    const logs = (c.logs || []).filter(l => day(l.date) <= sunday).sort(byDateThenPath);
    // A contact whose first log is after this week was not in the CRM yet.
    if ((c.logs || []).length && !logs.length) continue;
    let st = c.stage;
    for (const l of logs) if (l.stage) st = l.stage;
    (byType[c.type] ||= {})[st] = ((byType[c.type] || {})[st] || 0) + 1;
    for (const l of logs) if (day(l.date) >= monday && l.kind !== 'added') visits.push({ contact: c.name, kind: l.kind, by: l.by, date: day(l.date) });
    const withNext = logs.filter(l => l.next_step).pop();
    if (withNext && withNext.next_step !== 'None' && withNext.next_date && withNext.next_date <= nextSun)
      nextSteps.push({ contact: c.name, step: withNext.next_step, date: withNext.next_date, owner: withNext.next_owner || 'not given', late: withNext.next_date < asOf });
  }
  if (contacts.length) out.sources.push('data/crm/');
  const pipeline = type => Object.fromEntries((STAGES[type] || []).filter(s => byType[type]?.[s]).map(s => [STAGE_LABELS[s], byType[type][s]]));
  const count = (type, stages) => stages.reduce((a, s) => a + (byType[type]?.[s] || 0), 0);
  out.shops = {
    by_stage: pipeline('tackle-shop'),
    stocking: count('tackle-shop', ['stocked', 'reordering']),
    target: (sched.launch_targets || []).find(t => /shops/i.test(t.goal))?.target || MISSING,
  };
  out.guides = {
    by_stage: pipeline('guide'),
    with_baits: count('guide', ['fishing-it', 'posted']),
    target: (sched.launch_targets || []).find(t => /guides/i.test(t.goal))?.target || MISSING,
  };
  out.factories = { by_stage: pipeline('manufacturer') };
  out.packaging = { by_stage: pipeline('packaging-vendor') };
  out.contacts_this_week = visits;
  out.crm_next_steps = nextSteps.sort((a, b) => a.date.localeCompare(b.date));

  // Pours logged in the lab this week.
  const pours = (brain.recipes || []).filter(r => r.date >= monday && r.date <= sunday);
  out.pours = { logged_this_week: pours.length, names: pours.map(r => r.name) };
  if (pours.length) out.sources.push('data/lab/recipes/');

  // Tasks.
  const tasks = [...(brain.tasks || [])].sort((a, b) => a.path.localeCompare(b.path));
  out.sources.push('data/tasks/');
  const open = tasks.filter(t => t.status !== 'done');
  const brief = t => ({ title: t.title, due: t.due || 'no date', owner: t.owner, ...(t.owner === 'Unassigned' && t.plan_lead ? { plan_suggests: t.plan_lead } : {}), file: t.path });
  out.tasks = {
    done_this_week: tasks.filter(t => t.status === 'done' && day(t.done_at) >= monday && day(t.done_at) <= sunday).map(brief),
    late: open.filter(t => t.due && t.due < asOf).map(brief),
    due_this_week: open.filter(t => t.due && t.due >= asOf && t.due <= sunday).map(brief),
    due_next_week: open.filter(t => t.due && t.due >= nextMon && t.due <= nextSun).map(brief),
    blocked: open.filter(t => t.status === 'blocked').map(t => ({ ...brief(t), because: t.blocked_reason })),
  };

  // Approvals waiting.
  const appr = [...(brain.approvals || [])].sort((a, b) => a.path.localeCompare(b.path));
  if (appr.length) out.sources.push('data/approvals/');
  out.approvals_waiting = appr.filter(a => a.status === 'awaiting').map(a => ({ title: a.title, kind: a.kind, for: a.for || 'Both', file: a.path }));

  // Fixed dates and checkpoints in the two weeks after this one.
  const soon = d => d > sunday && d <= addDays(sunday, 14);
  out.coming_up = [
    ...(sched.fixed_dates || []).filter(f => soon(f.date)).map(f => ({ date: f.date, what: f.what, kind: 'fixed date' })),
    ...(sched.checkpoints || []).filter(c => soon(c.date)).map(c => ({ date: c.date, what: c.what, kind: 'checkpoint' })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  out.not_in_the_brain_yet = [
    'Packs sold through the store: typed in the week\'s numbers file until the store is read.',
    'Revenue and ad spend: typed in the week\'s numbers file. The ledger (data/money) is summed by tools/money.mjs.',
  ];
  return out;
}

// One figure across recent weeks, oldest first, for the trend bars.
export function trend(numbers, key, lastMonday, weeks = 8) {
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const m = addDays(lastMonday, -7 * i);
    const rec = (numbers || []).find(r => r.path === `data/scorecard/${m}.md`);
    out.push({ week: m, value: weekFigures(rec)[key] });
  }
  return out;
}
