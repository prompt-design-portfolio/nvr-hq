// Record rules for the NVR brain. One file, used by the hub on the phone and
// by `npm run check`, so the two can never disagree.
//
// Each type lists its fields in the order they are written to the file.
// A field is { type, required, values, label }.
// type: text | longtext | date | datetime | bool | number | list | enum

export const OWNERS = ['Corey', 'James'];
export const TASK_OWNERS = ['Corey', 'James', 'Both', 'Unassigned'];

export const CONTACT_TYPES = {
  'tackle-shop': 'Tackle shop',
  'guide': 'Guide or captain',
  'manufacturer': 'Manufacturer',
  'packaging-vendor': 'Packaging vendor',
  'media': 'Media',
  'customer': 'Customer',
  'club': 'Club',
  'other': 'Other',
};

// Pipeline stages by contact type, in order. The last two of every list are
// the "stopped" stages.
export const STAGES = {
  'tackle-shop': ['target', 'visited', 'samples-left', 'opening-order', 'stocked', 'reordering', 'not-now', 'no'],
  'guide': ['target', 'contacted', 'baits-given', 'fishing-it', 'posted', 'not-now', 'no'],
  'manufacturer': ['to-contact', 'contacted', 'info-sent', 'quote-received', 'samples', 'chosen', 'not-now', 'no'],
  'packaging-vendor': ['to-contact', 'contacted', 'info-sent', 'quote-received', 'samples', 'chosen', 'not-now', 'no'],
  'media': ['to-contact', 'contacted', 'talking', 'featured', 'not-now', 'no'],
  'customer': ['new', 'bought', 'repeat', 'not-now', 'no'],
  'club': ['to-contact', 'contacted', 'talking', 'visited', 'not-now', 'no'],
  'other': ['to-contact', 'contacted', 'talking', 'not-now', 'no'],
};

export const STAGE_LABELS = {
  'target': 'Target', 'visited': 'Visited', 'samples-left': 'Samples left',
  'opening-order': 'Opening order', 'stocked': 'Stocked', 'reordering': 'Reordering',
  'contacted': 'Contacted', 'baits-given': 'Baits given', 'fishing-it': 'Fishing it',
  'posted': 'Posted', 'to-contact': 'To contact', 'info-sent': 'Info sent',
  'quote-received': 'Quote received', 'samples': 'Samples', 'chosen': 'Chosen',
  'talking': 'Talking', 'featured': 'Featured', 'new': 'New', 'bought': 'Bought',
  'repeat': 'Repeat', 'not-now': 'Not now', 'no': 'No',
};

export const ALL_STAGES = [...new Set(Object.values(STAGES).flat())];

export const LOG_KINDS = { visit: 'Visit', call: 'Call', text: 'Text', email: 'Email', show: 'At a show', note: 'Note', added: 'Added' };
export const OUTCOMES = {
  'interested': 'Interested', 'ordered': 'Ordered', 'samples-left': 'Left samples',
  'not-yet': 'Not yet', 'no': 'No', 'no-answer': 'No answer', 'info': 'Info only',
};

export const WORKSTREAMS = {
  'manufacturing': 'Manufacturing', 'legal-money': 'Legal and money',
  'store-tech': 'Store and technology', 'brand-packaging': 'Brand and packaging',
  'content': 'Content', 'testing': 'Product testing', 'guides': 'Guides and captains',
  'shops': 'Tackle shops', 'shows': 'Shows and clubs', 'on-camera': 'On camera',
  'pouring': 'Pouring and packing', 'customer-service': 'Customer service',
  'hub': 'NVR HQ', 'other': 'Other',
};
export const APPROVAL_KINDS = { contact: 'New contact', email: 'Email', calendar: 'Calendar invite', drive: 'Drive sharing', message: 'Message', post: 'Social post', 'store-change': 'Store change', spend: 'Spending', other: 'Other' };
export const APPROVAL_STATUS = { awaiting: 'Waiting for a decision', approved: 'Approved', rejected: 'Rejected', done: 'Carried out' };
export const WAIT_SOURCES = { show: 'At a show', shop: 'In a shop', water: 'On the water or ramp', club: 'Club meeting', friend: 'Friend or family', online: 'Online', store: 'Store sign-up form', other: 'Other' };
export const CONSENT = { 'in-person': 'Said yes in person', 'signed-form': 'Wrote it on our sign-up sheet', 'messaged': 'Asked us by message', 'store-form': 'Store sign-up form' };
export const WAIT_STATUS = { waiting: 'Waiting', told: 'Told about a drop', bought: 'Bought', removed: 'Asked to be removed' };
export const DROP_STATUS = { planned: 'Planned', announced: 'Announced', early: 'Early access open', live: 'Live', 'sold-out': 'Sold out', cancelled: 'Cancelled' };
export const BRIEFING_KINDS = { sunday: 'Sunday briefing', daily: 'Daily check', reminder: 'Reminder', plan: 'Plan', other: 'Other' };
export const TASK_STATUS = { todo: 'To do', doing: 'Doing', blocked: 'Blocked', done: 'Done' };

const stamp = {
  updated_by: { type: 'text', required: true, label: 'Updated by' },
  updated_at: { type: 'datetime', required: true, label: 'Updated at' },
};

export const TYPES = {
  contact: {
    folder: 'data/crm',
    fields: {
      name: { type: 'text', required: true, label: 'Name' },
      type: { type: 'enum', required: true, values: Object.keys(CONTACT_TYPES), label: 'Type' },
      owner: { type: 'enum', required: true, values: OWNERS, label: 'Owner' },
      stage: { type: 'enum', required: true, values: ALL_STAGES, label: 'Stage' },
      person: { type: 'text', label: 'Person to ask for' },
      town: { type: 'text', label: 'Town' },
      phone: { type: 'text', label: 'Phone' },
      email: { type: 'text', label: 'Email' },
      instagram: { type: 'text', label: 'Instagram' },
      website: { type: 'text', label: 'Website' },
      tags: { type: 'list', label: 'Tags' },
      source: { type: 'text', label: 'Where these details came from' },
      ...stamp,
    },
    check(r) {
      const list = STAGES[r.type];
      if (list && r.stage && !list.includes(r.stage)) return [`stage "${r.stage}" is not a stage for ${r.type}; use one of ${list.join(', ')}`];
      return [];
    },
  },
  log: {
    fields: {
      date: { type: 'date', required: true, label: 'Date' },
      by: { type: 'text', required: true, label: 'By' },
      kind: { type: 'enum', required: true, values: Object.keys(LOG_KINDS), label: 'Kind' },
      outcome: { type: 'enum', values: Object.keys(OUTCOMES), label: 'Outcome' },
      stage: { type: 'enum', values: ALL_STAGES, label: 'Stage now' },
      next_step: { type: 'text', label: 'Next step' },
      next_date: { type: 'date', label: 'Next step date' },
      next_owner: { type: 'enum', values: OWNERS, label: 'Next step owner' },
      ...stamp,
    },
  },
  task: {
    folder: 'data/tasks',
    fields: {
      title: { type: 'text', required: true, label: 'Task' },
      owner: { type: 'enum', required: true, values: TASK_OWNERS, label: 'Owner' },
      status: { type: 'enum', required: true, values: Object.keys(TASK_STATUS), label: 'Status' },
      due: { type: 'date', label: 'Due' },
      workstream: { type: 'enum', required: true, values: Object.keys(WORKSTREAMS), label: 'Workstream' },
      week: { type: 'date', label: 'Launch plan week (Monday)' },
      fixed_date: { type: 'bool', label: 'Fixed date' },
      blocked_reason: { type: 'text', label: 'Blocked because' },
      contact: { type: 'text', label: 'Contact' },
      plan_lead: { type: 'enum', values: TASK_OWNERS, label: 'Launch plan suggests' },
      source: { type: 'text', label: 'Source' },
      done_at: { type: 'datetime', label: 'Done at' },
      ...stamp,
    },
    check(r) {
      const e = [];
      if (r.status === 'blocked' && !r.blocked_reason) e.push('a blocked task needs blocked_reason');
      if (r.week && new Date(r.week + 'T12:00:00Z').getUTCDay() !== 1) e.push('week must be a Monday');
      return e;
    },
  },
  capture: {
    folder: 'data/captures',
    fields: {
      by: { type: 'enum', required: true, values: OWNERS, label: 'By' },
      at: { type: 'datetime', required: true, label: 'At' },
      photo: { type: 'text', label: 'Photo' },
      status: { type: 'enum', required: true, values: ['new', 'filed'], label: 'Status' },
      filed_to: { type: 'list', label: 'Filed to' },
      ...stamp,
    },
  },
  // A product and its open questions. Price and colours stay "open" until the
  // owners decide; the candidate answers sit beside them with their sources.
  product: {
    folder: 'data/products',
    fields: {
      name: { type: 'text', required: true, label: 'Product' },
      size: { type: 'text', required: true, label: 'Size' },
      pack: { type: 'number', required: true, label: 'Baits per pack' },
      price: { type: 'number', label: 'Price per pack ($)' },
      price_status: { type: 'enum', required: true, values: ['open', 'decided'], label: 'Price' },
      price_options: { type: 'list', label: 'Prices on the table' },
      colours: { type: 'list', label: 'Launch colours' },
      colours_status: { type: 'enum', required: true, values: ['open', 'decided'], label: 'Colours' },
      colours_plan: { type: 'list', label: 'Launch plan colours' },
      colours_store: { type: 'list', label: 'Store colour names' },
      source: { type: 'text', label: 'Source' },
      ...stamp,
    },
    check(r) {
      const e = [];
      if (r.price !== undefined && r.price !== null && !(r.price > 0)) e.push('price must be more than 0');
      if (r.price_status === 'decided' && !(r.price > 0)) e.push('a decided price needs the price');
      if (r.colours_status === 'decided' && !(r.colours || []).length) e.push('decided colours need the list of colours');
      return e;
    },
  },
  // An agent's or an owner's draft of something that would leave the company.
  // Owners approve, edit or reject it here. Approving records a yes; the app
  // itself never sends anything. The routines then carry out approved emails
  // and actions, exactly as approved (see CLAUDE.md, guardrails).
  approval: {
    folder: 'data/approvals',
    fields: {
      title: { type: 'text', required: true, label: 'What' },
      kind: { type: 'enum', required: true, values: Object.keys(APPROVAL_KINDS), label: 'Kind' },
      to: { type: 'text', required: true, label: 'To or where' },
      subject: { type: 'text', label: 'Email subject' },
      drafted_by: { type: 'text', required: true, label: 'Drafted by' },
      drafted_at: { type: 'datetime', label: 'Drafted at' },
      reviewed_by: { type: 'text', label: 'Reviewed by' },
      for: { type: 'enum', values: TASK_OWNERS, label: 'For' },
      status: { type: 'enum', required: true, values: Object.keys(APPROVAL_STATUS), label: 'Status' },
      edited_by: { type: 'enum', values: OWNERS, label: 'Edited by' },
      decided_by: { type: 'enum', values: OWNERS, label: 'Decided by' },
      decided_at: { type: 'datetime', label: 'Decided at' },
      decision_note: { type: 'text', label: 'Note with the decision' },
      done_by: { type: 'text', label: 'Carried out by' },
      done_at: { type: 'datetime', label: 'Carried out at' },
      done_note: { type: 'text', label: 'What was done' },
      // An action the agents carry out once approved (a calendar invite, a
      // Drive share, a reply in a thread): the tool and its exact details.
      // The send gate (tools/send-gate.mjs) lets the tool run only with
      // exactly these details.
      action_tool: { type: 'text', label: 'Action' },
      action_args: { type: 'object', label: 'Action details' },
      drop: { type: 'text', label: 'Drop' },
      contact: { type: 'text', label: 'Contact' },
      // A proposed CRM contact (kind: contact), found by an agent. Approving it
      // in the hub adds it to the CRM straight away; nothing is sent.
      new_contact: { type: 'object', label: 'Proposed contact' },
      sources: { type: 'list', required: true, label: 'Sources' },
      ...stamp,
    },
    check(r) {
      const e = [];
      if (['approved', 'rejected', 'done'].includes(r.status) && (!r.decided_by || !r.decided_at)) e.push(`a ${r.status} item needs decided_by and decided_at`);
      if (r.status === 'awaiting' && (r.decided_by || r.decided_at)) e.push('an item still awaiting cannot have decided_by or decided_at');
      if (r.status === 'done' && !r.done_at) e.push('a done item needs done_at');
      if (r.action_tool && !/^[a-z_-]+$/.test(r.action_tool)) e.push('action_tool must be a plain tool name like create_event');
      if (r.action_args && !r.action_tool) e.push('action_args needs action_tool');
      if (r.action_tool && (!r.action_args || typeof r.action_args !== 'object')) e.push('an action needs its details in action_args');
      if (r.kind === 'contact') {
        const c = r.new_contact;
        if (!c || typeof c !== 'object' || !c.name || !STAGES[c.type]) e.push('a new contact needs new_contact with a name and a type such as guide or tackle-shop');
        if (r.action_tool) e.push('a new contact is not an action');
      }
      if (r.new_contact && r.kind !== 'contact') e.push('new_contact belongs only on kind: contact');
      return e;
    },
  },
  // One person waiting for NVR baits. Online sign-ups live in Shopify and are
  // copied here; people met in person are typed in by an owner.
  waitlist: {
    folder: 'data/waitlist',
    fields: {
      name: { type: 'text', required: true, label: 'Name' },
      email: { type: 'text', label: 'Email' },
      phone: { type: 'text', label: 'Phone' },
      instagram: { type: 'text', label: 'Instagram' },
      colour: { type: 'text', label: 'Colour wanted' },
      drop: { type: 'text', label: 'Drop wanted' },
      source: { type: 'enum', required: true, values: Object.keys(WAIT_SOURCES), label: 'Where we met' },
      consent: { type: 'enum', required: true, values: Object.keys(CONSENT), label: 'How they agreed to hear from us' },
      date: { type: 'date', required: true, label: 'Date' },
      by: { type: 'text', required: true, label: 'Added by' },
      status: { type: 'enum', required: true, values: Object.keys(WAIT_STATUS), label: 'Status' },
      ...stamp,
    },
    check(r) {
      return r.email || r.phone || r.instagram ? [] : ['a person needs an email, phone or Instagram so we can reach them'];
    },
  },
  // The week's figures that only a person or an outside system knows (the
  // store, social accounts, ad spend, pouring hours). One file per launch-plan
  // week; an empty field means missing, never zero.
  numbers: {
    folder: 'data/scorecard',
    fields: {
      week: { type: 'date', required: true, label: 'Week (Monday)' },
      packs_store: { type: 'number', label: 'Packs sold on the store' },
      packs_shops: { type: 'number', label: 'Packs sold to shops' },
      revenue: { type: 'number', label: 'Revenue ($)' },
      orders: { type: 'number', label: 'Store orders' },
      visitors: { type: 'number', label: 'Store visitors' },
      followers_instagram: { type: 'number', label: 'New Instagram followers' },
      followers_tiktok: { type: 'number', label: 'New TikTok followers' },
      best_post: { type: 'text', label: 'Best post' },
      ad_spend: { type: 'number', label: 'Ad spend ($)' },
      ad_sales: { type: 'number', label: 'Sales from ads ($)' },
      faulty_reports: { type: 'number', label: 'Faulty-bait reports' },
      faulty_cause: { type: 'text', label: 'Cause of faulty baits' },
      pouring_hours: { type: 'number', label: 'Hours spent pouring' },
      stock: { type: 'list', label: 'Stock on hand by colour and size' },
      source: { type: 'text', required: true, label: 'Where these figures came from' },
      ...stamp,
    },
    check(r) {
      const e = [];
      if (r.week && new Date(r.week + 'T12:00:00Z').getUTCDay() !== 1) e.push('week must be a Monday');
      for (const [k, v] of Object.entries(r)) if (typeof v === 'number' && (v < 0 || !isFinite(v))) e.push(`${k} cannot be below 0`);
      return e;
    },
  },
  // A briefing an agent wrote for the owners: the Sunday briefing, a plan, a
  // reminder. The text is the body. Agents only add these; owners read them.
  briefing: {
    folder: 'data/briefings',
    fields: {
      title: { type: 'text', required: true, label: 'Title' },
      kind: { type: 'enum', required: true, values: Object.keys(BRIEFING_KINDS), label: 'Kind' },
      week: { type: 'date', label: 'Week (Monday)' },
      written_by: { type: 'text', required: true, label: 'Written by' },
      sources: { type: 'list', required: true, label: 'Sources' },
      ...stamp,
    },
  },
  // One owner's own settings: for now only whether the morning digest is
  // emailed (owners' decision, 11 Dec 2026). data/settings/corey.md or james.md.
  settings: {
    folder: 'data/settings',
    fields: {
      owner: { type: 'enum', required: true, values: ['Corey', 'James'], label: 'Owner' },
      digest: { type: 'enum', required: true, values: ['on', 'off'], label: 'Morning digest' },
      ...stamp,
    },
  },
  // A copy of a morning digest as it was sent, written by the send gate.
  digest: {
    folder: 'data/digests',
    fields: {
      owner: { type: 'enum', required: true, values: ['Corey', 'James'], label: 'Owner' },
      date: { type: 'date', required: true, label: 'Date' },
      to: { type: 'text', required: true, label: 'To' },
      subject: { type: 'text', required: true, label: 'Subject' },
      ...stamp,
    },
  },
  // One limited drop: a colour released on a date, with early access for the
  // waiting list first.
  drop: {
    folder: 'data/drops',
    fields: {
      name: { type: 'text', required: true, label: 'Drop' },
      colour: { type: 'text', label: 'Colour' },
      size: { type: 'enum', values: ['5 inch', '7 inch', 'Both'], label: 'Size' },
      quantity: { type: 'number', label: 'Packs' },
      date: { type: 'date', label: 'Drop date' },
      early_from: { type: 'date', label: 'Early access from' },
      early_to: { type: 'date', label: 'Early access until' },
      status: { type: 'enum', required: true, values: Object.keys(DROP_STATUS), label: 'Status' },
      ...stamp,
    },
    check(r) {
      const e = [];
      if (r.quantity !== undefined && r.quantity !== null && !(Number.isInteger(r.quantity) && r.quantity > 0)) e.push('packs must be a whole number above 0');
      if (r.early_from && r.early_to && r.early_to < r.early_from) e.push('early access must end after it starts');
      if (r.early_from && r.date && r.early_from > r.date) e.push('early access must start on or before the drop date');
      return e;
    },
  },
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

function validDate(s) {
  if (!DATE.test(s)) return false;
  const d = new Date(s + 'T12:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function validClock(s) {
  const [hh, mm, ss] = s.slice(11, 19).split(':').map(Number);
  const off = /([+-])(\d{2}):(\d{2})$/.exec(s);
  return hh <= 23 && mm <= 59 && (ss === undefined || isNaN(ss) || ss <= 59) && (!off || (Number(off[2]) <= 14 && Number(off[3]) <= 59));
}

// Returns a list of plain-language problems; an empty list means the record is good.
export function validate(typeName, rec) {
  const t = TYPES[typeName];
  if (!t) return [`unknown record type ${typeName}`];
  const errs = [];
  for (const [k, f] of Object.entries(t.fields)) {
    const v = rec[k];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
    if (empty) { if (f.required) errs.push(`${k} is required`); continue; }
    switch (f.type) {
      case 'text': case 'longtext': if (typeof v !== 'string') errs.push(`${k} must be text`); break;
      case 'date': if (typeof v !== 'string' || !validDate(v)) errs.push(`${k} must be a date like 2027-04-01`); break;
      case 'datetime': if (typeof v !== 'string' || !DATETIME.test(v) || !validDate(v.slice(0, 10)) || !validClock(v)) errs.push(`${k} must be a date and time like 2026-12-11T09:30:00-05:00`); break;
      case 'bool': if (typeof v !== 'boolean') errs.push(`${k} must be true or false`); break;
      case 'number': if (typeof v !== 'number') errs.push(`${k} must be a number`); break;
      case 'object': if (!v || typeof v !== 'object' || Array.isArray(v)) errs.push(`${k} must be a set of named details`); break;
      case 'list': if (!Array.isArray(v) || v.some(x => typeof x !== 'string')) errs.push(`${k} must be a list of text`); break;
      case 'enum': if (!f.values.includes(v)) errs.push(`${k} must be one of: ${f.values.join(', ')}`); break;
    }
  }
  for (const k of Object.keys(rec)) {
    if (k !== 'body' && !(k in t.fields)) errs.push(`unknown field ${k}`);
  }
  if (t.check) errs.push(...t.check(rec));
  return errs;
}

// Works out the record type from a path in the repository, or null.
export function typeForPath(path) {
  if (/^data\/crm\/[a-z0-9-]+\/contact\.md$/.test(path)) return 'contact';
  if (/^data\/crm\/[a-z0-9-]+\/log\/[^/]+\.md$/.test(path)) return 'log';
  if (/^data\/tasks\/[^/]+\.md$/.test(path)) return 'task';
  if (/^data\/captures\/[^/]+\.md$/.test(path)) return 'capture';
  if (/^data\/approvals\/[^/]+\.md$/.test(path)) return 'approval';
  if (/^data\/products\/[^/]+\.md$/.test(path)) return 'product';
  if (/^data\/waitlist\/[^/]+\.md$/.test(path)) return 'waitlist';
  if (/^data\/drops\/[^/]+\.md$/.test(path)) return 'drop';
  if (/^data\/scorecard\/\d{4}-\d{2}-\d{2}\.md$/.test(path)) return 'numbers';
  if (/^data\/briefings\/[^/]+\.md$/.test(path)) return 'briefing';
  if (/^data\/settings\/(corey|james)\.md$/.test(path)) return 'settings';
  if (/^data\/digests\/\d{4}-\d{2}-\d{2}-(corey|james)\.md$/.test(path)) return 'digest';
  return null;
}

export function slugify(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
}
