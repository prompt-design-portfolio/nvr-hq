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
export const APPROVAL_KINDS = { contact: 'New contact', email: 'Email', calendar: 'Calendar invite', drive: 'Drive sharing', message: 'Message', post: 'Social post', content: 'Content plan or idea', 'store-change': 'Store change', spend: 'Spending', other: 'Other' };
// Meta Muse, NVR's social media agent and secretary (owners, 12 Dec 2026).
export const PLATFORMS = { instagram: 'Instagram', facebook: 'Facebook' };
export const MUSE_SWITCHES = { reply_comments: 'Muse may reply to comments', reply_dms: 'Muse may reply to DMs', housekeeping: 'Muse may do account housekeeping (follow, like, hide spam comments)', outbound_dms: 'Send approved outbound DMs' };
// Switches added later: a file without one means "off" (outbound_dms, owners,
// 16 Dec 2026). reply_dms stays replies to incoming DMs only.
export const MUSE_SWITCHES_OPTIONAL = ['outbound_dms'];
// What each switch lets Muse do, shown under it in the app.
export const MUSE_SWITCH_HELP = {
  outbound_dms: 'Muse may send an Instagram message you approved in Approvals, word for word, once to each account the draft names, from @nvrbaits, and only when one of you tells it which approved draft to send. Off: you send approved messages by hand. "Muse may reply to DMs" is separate: it covers only replies to messages people send us.',
};
// NVR's own Instagram account: the only one Muse sends from.
export const NVR_INSTAGRAM = '@nvrbaits';
// Text that is not part of an Instagram message: a "---" line, or a line
// saying what follows is not part of it (Muse's notes for the owners). Such a
// draft is never listed for Muse to send.
export const notMessage = body => /^\s*-{3,}\s*$/m.test(String(body || '')) || /not part of the message/i.test(String(body || ''));
export const IG_HANDLE = /^@[A-Za-z0-9._]{1,30}$/;
export const IDEA_STATUS = { idea: 'Idea', drafted: 'Turned into a draft', dropped: 'Dropped' };
export const MUSE_ACTIVITY = { 'reply-comment': 'Replied to a comment', 'reply-dm': 'Replied to a DM', housekeeping: 'Account housekeeping' };
export const APPROVAL_STATUS = { awaiting: 'Waiting for a decision', approved: 'Approved', rejected: 'Rejected', done: 'Carried out' };
export const WAIT_SOURCES = { show: 'At a show', shop: 'In a shop', water: 'On the water or ramp', club: 'Club meeting', friend: 'Friend or family', online: 'Online', store: 'Store sign-up form', other: 'Other' };
export const CONSENT = { 'in-person': 'Said yes in person', 'signed-form': 'Wrote it on our sign-up sheet', 'messaged': 'Asked us by message', 'store-form': 'Store sign-up form', 'show-screen': 'Signed up on our show screen' };
export const YES_NO = ['yes', 'no'];
// Kinds of contact that can carry miles (the mileage log, owners 13 Dec 2026).
export const MILES_KINDS = ['visit', 'show'];
export const WAIT_STATUS = { waiting: 'Waiting', told: 'Told about a drop', bought: 'Bought', removed: 'Asked to be removed' };
export const DROP_STATUS = { planned: 'Planned', announced: 'Announced', early: 'Early access open', live: 'Live', 'sold-out': 'Sold out', cancelled: 'Cancelled' };
export const BRIEFING_KINDS = { sunday: 'Sunday briefing', daily: 'Daily check', reminder: 'Reminder', plan: 'Plan', other: 'Other' };
// The self-improvement loop (owners, 12 Dec 2026): feedback from the app,
// weekly proposals, a build list. Nothing changes until an owner approves
// and Corey starts a build.
export const FEEDBACK_KINDS = { wrong: 'This was wrong', harder: 'This is harder than it should be', idea: 'Idea' };
export const PROPOSAL_KINDS = { app: 'The app', qol: 'Quality of life', agent: 'An agent\'s instructions', playbook: 'A playbook note', routine: 'A routine (always for the owners to discuss)' };
export const PROPOSAL_STATUS = { proposed: 'Waiting for a decision', later: 'Left for later', approved: 'On the build list', rejected: 'Rejected', closed: 'Discussed and closed', built: 'Built', undone: 'Undone', held: 'Held back' };
export const SIZES_OF_WORK = { small: 'Small', medium: 'Medium', large: 'Large' };
export const RESULTS = { helped: 'Helped', 'no-difference': 'No difference', worse: 'Made it worse', unknown: 'Can\'t tell yet' };
// What a proposal may be measured by: each is worked out by
// tools/signals.mjs from the files, over the four weeks before a date.
export const MEASURES = {
  edited: { label: 'Share of an agent\'s drafts the owners edited before approving', of: 'agent', better: 'lower', unit: '%' },
  rejected: { label: 'Share of an agent\'s drafts the owners rejected', of: 'agent', better: 'lower', unit: '%' },
  wait: { label: 'Median hours a draft waited for a decision', of: 'agent or all', better: 'lower', unit: 'hours' },
  feedback: { label: 'Feedback sent about a screen', of: 'screen or all', better: 'lower', unit: '' },
  errors: { label: 'Errors on a screen', of: 'screen or all', better: 'lower', unit: '' },
  clashes: { label: 'Saves that clashed', of: 'all', better: 'lower', unit: '' },
  'failed-runs': { label: 'Routine runs that failed or did not finish', of: 'routine or all', better: 'lower', unit: '' },
  'stage-moves': { label: 'Contacts that moved stage', of: 'all', better: 'higher', unit: '' },
};
export const TASK_STATUS = { todo: 'To do', doing: 'Doing', blocked: 'Blocked', done: 'Done' };

// Money, manufacturing and stock (Corey, 11 Dec 2026). Amounts are dollars
// and cents kept as text ("12.50") so they never round; empty means not
// known, never zero. Owners enter these; agents only read them.
export const MONEY_CATEGORIES = { tooling: 'Tooling and molds', production: 'Factory production', materials: 'Materials and supplies', packaging: 'Packaging', samples: 'Samples', freight: 'Freight and shipping', duties: 'Duties and fees', repayment: 'Paying an owner back', legal: 'Legal and registration', software: 'Software and subscriptions', marketing: 'Marketing', shows: 'Shows and events', travel: 'Travel', other: 'Other' };
export const PAID_BY = { Corey: 'Corey', James: 'James', Business: 'The business' };
export const MONEY_FROM = { Corey: 'Corey', James: 'James', Customer: 'A customer', Other: 'Other' };
export const IN_KINDS = { contribution: 'Owner putting money in', sale: 'Sale', refund: 'Refund', other: 'Other' };
export const TAX_FLAGS = { excise: 'May matter for excise tax', 'import-duty': 'May matter for import duty' };
export const SAMPLE_STATUS = { requested: 'Requested', received: 'Received', approved: 'Approved', rejected: 'Rejected' };
export const ORDER_KINDS = { production: 'Production', packaging: 'Packaging' };
export const ORDER_STATUS = { quoted: 'Quoted', ordered: 'Ordered', 'in-production': 'In production', shipped: 'Shipped', received: 'Received', cancelled: 'Cancelled' };
export const SIZES = ['5 inch', '7 inch'];
export const UNITS = { bait: 'Baits', pack: 'Packs', item: 'Items' };
export const OUT_KINDS = { sample: 'Sample to a shop or guide', giveaway: 'Giveaway', sale: 'Sale', damaged: 'Damaged or lost', other: 'Other' };
export const STOCK_SOURCES = { hand: 'Hand-poured', factory: 'Factory' };
export const MONEY_RE = /^\d{1,8}(\.\d{1,2})?$/;
export const DECIMAL_RE = /^\d{1,8}(\.\d{1,4})?$/;
// A unit price, as a supplier gives it: up to four decimals (0.185 a bait).
export const PRICE_RE = /^\d{1,8}(\.\d{1,4})?$/;

const stamp = {
  updated_by: { type: 'text', required: true, label: 'Updated by' },
  updated_at: { type: 'datetime', required: true, label: 'Updated at' },
};

export const TYPES = {
  // A note an owner sent from the app's Feedback button.
  feedback: {
    folder: 'data/feedback',
    fields: {
      kind: { type: 'enum', required: true, values: Object.keys(FEEDBACK_KINDS), label: 'Kind' },
      by: { type: 'enum', required: true, values: OWNERS, label: 'By' },
      at: { type: 'datetime', required: true, label: 'At' },
      screen: { type: 'text', required: true, label: 'Screen' },
      record: { type: 'text', label: 'Record' },
      version: { type: 'text', required: true, label: 'App version' },
      ...stamp,
    },
    check(r) { return r.record && !/^data\/[^\s]+$/.test(r.record) ? ['record must be a path in data/'] : []; },
  },
  // A screen that failed, or a save that clashed, noted by a phone.
  'app-error': {
    folder: 'data/system/errors',
    fields: {
      what: { type: 'enum', required: true, values: ['error', 'clash'], label: 'What' },
      by: { type: 'enum', required: true, values: OWNERS, label: 'Phone' },
      at: { type: 'datetime', required: true, label: 'At' },
      screen: { type: 'text', required: true, label: 'Screen' },
      version: { type: 'text', required: true, label: 'App version' },
      error: { type: 'text', label: 'Error' },
      record: { type: 'text', label: 'Record' },
      ...stamp,
    },
  },
  // One improvement the planner proposed from a week's signals.
  proposal: {
    folder: 'data/improvements/proposals',
    fields: {
      title: { type: 'text', required: true, label: 'Change' },
      week: { type: 'date', required: true, label: 'Week (Monday)' },
      rank: { type: 'count', required: true, label: 'Rank' },
      topic: { type: 'text', required: true, label: 'Topic' },
      kind: { type: 'enum', required: true, values: Object.keys(PROPOSAL_KINDS), label: 'Kind' },
      discuss: { type: 'bool', label: 'For the owners to discuss' },
      evidence: { type: 'list', required: true, label: 'Evidence' },
      from_feedback: { type: 'list', label: 'From feedback' },
      occurrences: { type: 'count', required: true, label: 'Times it happened' },
      size: { type: 'enum', required: true, values: Object.keys(SIZES_OF_WORK), label: 'Size' },
      risk: { type: 'text', required: true, label: 'What could go wrong' },
      measure: { type: 'enum', required: true, values: Object.keys(MEASURES), label: 'Measure' },
      measure_of: { type: 'text', required: true, label: 'Measured for' },
      measure_now: { type: 'text', required: true, label: 'Its value today' },
      returning: { type: 'text', label: 'Raised again because' },
      undoes: { type: 'text', label: 'Undoes' },
      status: { type: 'enum', required: true, values: Object.keys(PROPOSAL_STATUS), label: 'Status' },
      held_reason: { type: 'text', label: 'Why it was held back' },
      decided_by: { type: 'enum', values: OWNERS, label: 'Decided by' },
      decided_at: { type: 'datetime', label: 'Decided at' },
      reason: { type: 'text', label: 'Reason' },
      built_at: { type: 'datetime', label: 'Built at' },
      measure_before: { type: 'text', label: 'Measure before the build' },
      check_due: { type: 'date', label: 'Result check due' },
      measure_after: { type: 'text', label: 'Measure four weeks later' },
      result: { type: 'enum', values: Object.keys(RESULTS), label: 'Result' },
      vetted_at: { type: 'datetime', label: 'Checked against the rules at' },
      build_base: { type: 'text', label: 'Commit the build started from' },
      ...stamp,
    },
    check(r) {
      const e = [];
      if (r.discuss && ['approved', 'built'].includes(r.status)) e.push('an item for the owners to discuss never goes on the build list');
      if (['approved', 'built', 'later'].includes(r.status) && !r.vetted_at) e.push('only a proposal checked against the rules can be decided');
      if (r.week && new Date(`${r.week}T12:00:00Z`).getUTCDay() !== 1) e.push('week must be a Monday');
      if (r.status === 'rejected' && !r.reason) e.push('a rejection needs a reason');
      if (r.status === 'closed' && !(r.discuss && r.reason)) e.push('only an item to discuss is closed, with what you decided');
      if (['approved', 'rejected', 'later', 'closed'].includes(r.status) && !(r.decided_by && r.decided_at)) e.push('a decision needs decided_by and decided_at');
      if (r.status === 'held' && !r.held_reason) e.push('held needs held_reason');
      if (r.status === 'built' && !(r.built_at && r.measure_before && r.check_due)) e.push('built needs built_at, measure_before and check_due');
      if (r.result && !r.measure_after) e.push('a result needs measure_after');
      return e;
    },
  },
  // The week's signals, gathered by tools/signals.mjs.
  review: {
    folder: 'data/improvements/reviews',
    fields: {
      week: { type: 'date', required: true, label: 'Week (Monday)' },
      gathered_at: { type: 'datetime', required: true, label: 'Gathered at' },
      feedback: { type: 'list', label: 'Feedback read' },
      left_out: { type: 'list', label: 'Feedback left out (not from the app)' },
      ...stamp,
    },
  },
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
      // The round trip to them, as an owner typed it once; filled in on each
      // later visit. Never looked up from an address.
      miles_round_trip: { type: 'decimal', label: 'Round trip (miles)' },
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
      miles: { type: 'decimal', label: 'Miles (round trip)' },
      ...stamp,
    },
    check(r) {
      if (r.miles !== undefined && r.miles !== null && r.miles !== '') {
        if (!MILES_KINDS.includes(r.kind)) return ['miles belong only on a visit or a show'];
        if (!(Number(r.miles) >= 0 && Number(r.miles) <= 2000)) return ['miles must be between 0 and 2,000'];
      }
      return [];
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
      // Filed by Muse from what an owner said ("by" is the owner who said it).
      via: { type: 'enum', values: ['Muse'], label: 'Filed by' },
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
      // A social post (kind: post): the caption is the body, word for word.
      platform: { type: 'enum', values: Object.keys(PLATFORMS), label: 'Platform' },
      media: { type: 'list', label: 'Photo or video' },
      post_at: { type: 'datetime', label: 'Post at' },
      // An Instagram message (kind: message, platform: instagram): the exact
      // accounts it goes to, one @handle each (Corey, 16 Dec 2026). Muse
      // sends only to these, and only with "Send approved outbound DMs" on.
      recipients: { type: 'list', label: 'Send to (Instagram accounts)' },
      // The daily Bay report card (owners, 13 Dec 2026): the day it is for,
      // and the fingerprint of the exact card and caption the report program
      // built (nvr-bay's archive). Written by tools/bay-draft.mjs only.
      // A store page prepared for an owner to publish (kind: store-change;
      // owners, 13 Dec 2026): exactly what will change. theme_name is the new
      // unpublished copy; files are the only theme files that may be added or
      // edited in it; page is one hidden page (title, handle,
      // template_suffix); undo says how to remove it all.
      store_change: { type: 'object', label: 'Store change' },
      bay_day: { type: 'date', label: 'Bay report day' },
      bay_fingerprint: { type: 'text', label: 'Bay report fingerprint' },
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
      if (r.kind === 'post') {
        if (!r.platform) e.push('a post needs a platform (instagram or facebook)');
        if (r.action_tool) e.push('a post is not an action: Muse posts it');
        if (r.bay_day && !/^[0-9a-f]{64}$/.test(String(r.bay_fingerprint || ''))) e.push('a Bay report post needs its fingerprint');
        for (const m of r.media || []) if (!/^data\/(social|captures)\/[^\s]+\.(jpe?g|png|webp|heic|mp4|mov)$/i.test(String(m))) e.push(`media "${m}" must be a photo or video file in data/social/ or data/captures/`);
      } else if (r.kind === 'content') {
        // A content idea may name the platform it is meant for (Muse, 12 Dec
        // 2026); it is still not a post, so it can never be on the ready list.
        if (r.media || r.post_at) e.push('media and post_at belong only on kind: post');
        if (r.platform && !(r.platform in PLATFORMS)) e.push('platform must be instagram or facebook');
      } else if (r.kind === 'message') {
        // A message may say which app it is for, such as an Instagram DM
        // (Muse, 16 Dec 2026). It is never posted. An Instagram one may name
        // the exact accounts it goes to (Corey, 16 Dec 2026).
        if (r.media || r.post_at) e.push('media and post_at belong only on kind: post');
        if (r.platform && !(r.platform in PLATFORMS)) e.push('platform must be instagram or facebook');
      } else if (r.platform || r.media || r.post_at) e.push('platform, media and post_at belong only on kind: post');
      if (r.kind !== 'post' && (r.bay_day || r.bay_fingerprint)) e.push('bay_day and bay_fingerprint belong only on a post');
      if (Array.isArray(r.recipients) && r.recipients.length) {
        if (r.kind !== 'message' || r.platform !== 'instagram') e.push('recipients belong only on an Instagram message (kind: message, platform: instagram)');
        const bad = r.recipients.find(x => !IG_HANDLE.test(String(x)));
        if (bad !== undefined) e.push(`recipient "${bad}" must be one Instagram account like @name`);
        const seen = new Set();
        for (const x of r.recipients.map(x => String(x).toLowerCase())) { if (seen.has(x)) e.push(`recipient ${x} is listed twice`); seen.add(x); }
        if (seen.has(NVR_INSTAGRAM) || seen.has('@nvr_baits')) e.push(`${NVR_INSTAGRAM} (once @nvr_baits) is NVR's own account, not a recipient`);
      }
      if (r.store_change && r.kind !== 'store-change') e.push('store_change belongs only on kind: store-change');
      if (r.kind === 'store-change' && r.store_change) {
        const c = r.store_change;
        if (r.action_tool) e.push('a store change is not an action: a build session carries it out');
        if (typeof c !== 'object' || Array.isArray(c)) e.push('store_change must list theme_name, files and undo');
        else {
          const extra = Object.keys(c).find(k => !['theme_name', 'files', 'page', 'undo'].includes(k));
          if (extra) e.push(`store_change has an unknown entry: ${extra}`);
          if (typeof c.theme_name !== 'string' || !c.theme_name.trim() || c.theme_name.length > 50) e.push('store_change needs theme_name, the name of the new unpublished theme (50 letters at most)');
          if (!Array.isArray(c.files) || !c.files.length) e.push('store_change needs files, the theme files it adds or edits');
          else for (const f of c.files) if (!/^(assets|blocks|config|layout|locales|sections|snippets|templates)\/[A-Za-z0-9._\/-]+$/.test(String(f)) || String(f).includes('..')) e.push(`"${f}" is not a theme file path`);
          if (typeof c.undo !== 'string' || !c.undo.trim()) e.push('store_change needs undo: how to remove it');
          if (c.page !== undefined) {
            const p = c.page;
            if (!p || typeof p !== 'object' || !p.title || !/^[a-z0-9-]+$/.test(String(p.handle || '')) || !/^[a-z0-9-]+$/.test(String(p.template_suffix || ''))) e.push('store_change page needs a title, a handle and a template_suffix (small letters, digits and dashes)');
            else if (Object.keys(p).some(k => !['title', 'handle', 'template_suffix'].includes(k))) e.push('store_change page carries only title, handle and template_suffix');
          }
        }
      }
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
      size: { type: 'enum', values: ['5 inch', '7 inch', 'Both'], label: 'Size wanted' },
      event: { type: 'text', label: 'Event' },
      consent_email: { type: 'enum', values: YES_NO, label: 'Agreed to emails' },
      consent_text: { type: 'enum', values: YES_NO, label: 'Agreed to texts' },
      source: { type: 'enum', required: true, values: Object.keys(WAIT_SOURCES), label: 'Where we met' },
      consent: { type: 'enum', required: true, values: Object.keys(CONSENT), label: 'How they agreed to hear from us' },
      date: { type: 'date', required: true, label: 'Date' },
      by: { type: 'text', required: true, label: 'Added by' },
      status: { type: 'enum', required: true, values: Object.keys(WAIT_STATUS), label: 'Status' },
      ...stamp,
    },
    check(r) {
      if (!(r.email || r.phone || r.instagram)) return ['a person needs an email, phone or Instagram so we can reach them'];
      if (r.consent_email === 'yes' && !r.email) return ['agreed to emails but has no email'];
      if (r.consent_text === 'yes' && !r.phone) return ['agreed to texts but has no phone number'];
      return [];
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
      // Alerts on this owner's phones (owners, 13 Dec 2026). Off unless set.
      alert_approvals: { type: 'enum', values: ['on', 'off'], label: 'Alert: approvals waiting' },
      alert_followups: { type: 'enum', values: ['on', 'off'], label: 'Alert: follow-ups due today' },
      alert_routines: { type: 'enum', values: ['on', 'off'], label: 'Alert: a routine needs a look' },
      ...stamp,
    },
  },
  // One record at the start and one at the end of each scheduled run (System
  // status, 12 Dec 2026). Written only by tools/run-record.mjs. Counts and
  // plain reasons only: no names, contact details or figures.
  run: {
    folder: 'data/system/runs',
    fields: {
      routine: { type: 'text', required: true, label: 'Routine' },
      account: { type: 'enum', values: ['Corey', 'James'], label: 'Ran on whose Claude' },
      run: { type: 'text', required: true, label: 'Run' },
      phase: { type: 'enum', required: true, values: ['start', 'end'], label: 'Start or end' },
      started_at: { type: 'datetime', required: true, label: 'Started at' },
      finished_at: { type: 'datetime', label: 'Finished at' },
      finished: { type: 'bool', label: 'Finished every step' },
      captures_filed: { type: 'count', label: 'Captures filed' },
      approved_done: { type: 'count', label: 'Approved items carried out' },
      briefings_written: { type: 'count', label: 'Briefings written' },
      digests_sent: { type: 'count', label: 'Digests sent' },
      refused: { type: 'list', label: 'Refused (approval: reason)' },
      skipped: { type: 'list', label: 'Skipped, and why' },
      settings_check: { type: 'enum', values: ['pass', 'fail', 'not-run'], label: 'Settings check' },
      tool_check: { type: 'enum', values: ['store tools visible, gate refused them', 'no store tools visible'], label: 'Tool check' },
      gate_check: { type: 'enum', values: ['refused', 'sent', 'not-run'], label: 'Send gate probe' },
      full_check: { type: 'enum', values: ['pass', 'fail', 'not-run'], label: 'Full check' },
      muse_check: { type: 'enum', values: ['clear', 'warnings', 'not-run'], label: 'Muse check' },
      muse_warnings: { type: 'list', label: 'Muse check warnings (kinds)' },
      error: { type: 'text', label: 'Error, in plain words' },
      recorded_by: { type: 'text', required: true, label: 'Recorded by' },
      ...stamp,
    },
    check(r) {
      const e = [];
      const endOnly = ['finished_at', 'finished', 'captures_filed', 'approved_done', 'briefings_written', 'digests_sent', 'refused', 'skipped', 'settings_check', 'tool_check', 'gate_check', 'full_check', 'muse_check', 'muse_warnings', 'error'];
      if (r.phase === 'start') for (const k of endOnly) if (r[k] !== undefined) e.push(`a start record has no ${k}`);
      if (r.phase === 'end' && (r.finished === undefined || !r.finished_at)) e.push('an end record needs finished and finished_at');
      if (r.phase === 'end' && r.finished === false && !r.error) e.push('a run that did not finish needs an error in plain words');
      if (r.run && r.routine && !String(r.run).endsWith(`-${r.routine}`)) e.push('run must end with the routine');
      return e;
    },
  },
  // The prospecting skill's settings (Corey, 12 Dec 2026): what a supervised
  // web research run looks for. One file, data/settings/prospecting.md, edited
  // by the owners in the hub (More, Sales, Prospecting); the skill
  // (.claude/skills/prospecting) reads it and never changes it.
  prospecting: {
    folder: 'data/settings',
    fields: {
      guides: { type: 'count', required: true, label: 'Guides and charter captains to find' },
      shops: { type: 'count', required: true, label: 'Tackle shops to find' },
      state: { type: 'text', required: true, label: 'State' },
      state_abbr: { type: 'text', required: true, label: 'State abbreviation' },
      waters: { type: 'text', label: 'Waters' },
      regions: { type: 'list', label: 'Areas (one search each, run side by side)' },
      species: { type: 'text', label: 'Fish the guides should target' },
      guide_style: { type: 'text', label: 'What kind of guide' },
      exclude: { type: 'text', label: 'Leave out' },
      extra: { type: 'count', label: 'Ask for this % more, as some get dropped' },
      ...stamp,
    },
    check(r) {
      const e = [];
      for (const k of ['guides', 'shops']) if (Number.isInteger(r[k]) && r[k] > 40) e.push(`${k} must be 40 or fewer`);
      if (r.guides === 0 && r.shops === 0) e.push('ask for at least one guide or shop');
      if (Array.isArray(r.regions) && r.regions.length > 4) e.push('at most 4 areas');
      if (r.state_abbr && !/^[A-Z]{2}$/.test(r.state_abbr)) e.push('state abbreviation must be two capital letters, like MD');
      if (Number.isInteger(r.extra) && r.extra > 100) e.push('extra must be 100 or less');
      return e;
    },
  },
  // Muse's switches, one file (data/settings/muse.md). Off unless an
  // owner turns one on in the hub; each says who changed it and when.
  // Which owner's Claude runs the scheduled routines (owners, 12 Dec 2026).
  // Changed only from the hub (More, System status). tools/duty.mjs reads it.
  // Meeting notes (Corey, 12 Dec 2026): a meeting's questions, written by
  // the build or an agent, and each owner's notes and scorecard, written in
  // the hub. Notes and scores are the owners' entries.
  meeting: {
    folder: 'data/meetings',
    fields: {
      title: { type: 'text', required: true, label: 'Meeting' },
      date: { type: 'date', required: true, label: 'Date' },
      time: { type: 'text', label: 'Time' },
      with: { type: 'text', label: 'With' },
      contact: { type: 'text', label: 'Contact folder' },
      brief: { type: 'text', label: 'Brief' },
      dossier: { type: 'text', label: 'Full dossier' },
      criteria: { type: 'text', label: 'Scorecard criteria, separated by |' },
      ...stamp,
    },
  },
  'meeting-notes': {
    folder: 'data/meetings',
    fields: {
      meeting: { type: 'text', required: true, label: 'Meeting file' },
      by: { type: 'enum', required: true, values: ['Corey', 'James'], label: 'Notes by' },
      ...stamp,
    },
  },
  'meeting-score': {
    folder: 'data/meetings',
    fields: {
      meeting: { type: 'text', required: true, label: 'Meeting file' },
      by: { type: 'enum', required: true, values: ['Corey', 'James'], label: 'Scored by' },
      scores: { type: 'text', required: true, label: 'Scores, 1 to 5, in the criteria order, separated by |' },
      verdict: { type: 'enum', values: ['go on', 'slow down', 'stop'], label: 'Overall' },
      ...stamp,
    },
  },
  duty: {
    folder: 'data/settings',
    fields: {
      on_duty: { type: 'enum', required: true, values: ['Corey', 'James'], label: 'Routines run on' },
      ...stamp,
    },
  },
  // The Bay report's posting switch (owners, 13 Dec 2026): off unless an
  // owner turns it on in the hub, and only after 14 Bay posts went out with
  // an owner's daily approval. data/settings/bay.md.
  'bay-settings': {
    folder: 'data/settings',
    fields: {
      auto_post: { type: 'enum', required: true, values: ['on', 'off'], label: 'Post the Bay report automatically' },
      auto_post_by: { type: 'enum', values: OWNERS, label: 'Changed by' },
      auto_post_at: { type: 'datetime', label: 'Changed at' },
      ...stamp,
    },
    check(r) { return r.auto_post === 'on' && (!r.auto_post_by || !r.auto_post_at) ? ['the switch says who turned it on and when'] : []; },
  },
  // What the daily check found in the morning's Bay report: written by
  // tools/bay-draft.mjs, one file a day in data/system/bay/. Public data
  // only; the hub, System status and the digest read it.
  'bay-day': {
    folder: 'data/system/bay',
    fields: {
      day: { type: 'date', required: true, label: 'Day' },
      found: { type: 'enum', required: true, values: ['yes', 'no'], label: 'Report found' },
      generated_at: { type: 'datetime', label: 'Report built at' },
      post: { type: 'enum', values: ['drafted', 'skipped', 'auto', 'none'], label: 'Post' },
      reasons: { type: 'list', label: 'Why' },
      sources: { type: 'rows', label: 'Sources', of: { name: { type: 'text', required: true }, ok: { type: 'count' }, failed: { type: 'count' }, notes: { type: 'text' } } },
      down: { type: 'list', label: 'Sources down for more than a day' },
      season_flags: { type: 'list', label: 'Season calendar flags' },
      fingerprint: { type: 'text', label: 'Fingerprint' },
      ...stamp,
    },
  },
  'muse-switches': {
    folder: 'data/settings',
    fields: {
      ...Object.fromEntries(Object.keys(MUSE_SWITCHES).flatMap(k => [
        [k, { type: 'enum', required: !MUSE_SWITCHES_OPTIONAL.includes(k), values: ['on', 'off'], label: MUSE_SWITCHES[k] }],
        [`${k}_by`, { type: 'enum', values: OWNERS, label: 'Changed by' }],
        [`${k}_at`, { type: 'datetime', label: 'Changed at' }]])),
      ...stamp,
    },
  },
  // What Muse did on a post the owners approved: one file per post, written by Muse.
  'social-result': {
    folder: 'data/social/results',
    fields: {
      approval: { type: 'text', required: true, label: 'Approved item' },
      platform: { type: 'enum', required: true, values: Object.keys(PLATFORMS), label: 'Platform' },
      posted_at: { type: 'datetime', required: true, label: 'Posted at' },
      link: { type: 'text', required: true, label: 'Link' },
      caption: { type: 'text', required: true, label: 'Caption as posted' },
      ...stamp,
    },
  },
  // What Muse sent for an approved Instagram message (Corey, 16 Dec 2026):
  // one file per sending, written by Muse. Recipients are their numbers in the
  // approval's list (1 is the first), never a name or handle; the body is the
  // approved message exactly as sent, so the daily check can compare it.
  'social-dm': {
    folder: 'data/social/dms',
    fields: {
      approval: { type: 'text', required: true, label: 'Approved message' },
      // The commit the ready list named for this message: the numbers in
      // sent_to and failed_to are read against the list as it was there.
      approved_in: { type: 'text', required: true, label: 'Approved in (commit on the ready list)' },
      platform: { type: 'enum', required: true, values: ['instagram'], label: 'Platform' },
      account: { type: 'enum', required: true, values: [NVR_INSTAGRAM], label: 'Sent from' },
      sent_at: { type: 'datetime', required: true, label: 'Sent at' },
      sent: { type: 'count', required: true, label: 'Number sent' },
      sent_to: { type: 'numbers', label: 'Sent to (numbers in the approved list)' },
      failed: { type: 'count', label: 'Number not sent' },
      failed_to: { type: 'numbers', label: 'Not sent to (numbers in the approved list)' },
      failures: { type: 'list', label: 'Why not sent' },
      ...stamp,
    },
    check: r => {
      const e = [];
      // Numbers may be written 1 or "1".
      const nums = k => r[k] == null ? [] : Array.isArray(r[k]) ? r[k].map(x => String(x).trim()) : [null];
      for (const k of ['sent_to', 'failed_to']) if (nums(k).some(x => !/^[1-9]\d*$/.test(String(x)))) e.push(`${k} must list numbers from the approved list, like 1, 2, 3`);
      if (Number.isInteger(r.sent) && nums('sent_to').length !== r.sent) e.push('sent must equal how many numbers are in sent_to');
      if (nums('failed_to').length !== (Number.isInteger(r.failed) ? r.failed : 0)) e.push('failed must equal how many numbers are in failed_to');
      if (nums('failed_to').length && !(Array.isArray(r.failures) && r.failures.length)) e.push('say why in failures when a message was not sent');
      if (nums('sent_to').some(n => nums('failed_to').includes(n))) e.push('a number cannot be both sent and not sent');
      if ((r.failures || []).some(x => /(^|\s)@\w/.test(String(x)))) e.push('failures must not name an account handle');
      if (r.approved_in != null && !/^[0-9a-f]{7,40}$/.test(String(r.approved_in).trim())) e.push('approved_in must be the commit the ready list names, like 3f9c2ab');
      if (r.approval && !/^data\/(approvals|social\/drafts)\/[^/\s]+(\.md)?$/.test(String(r.approval).trim())) e.push('approval must be the draft\'s path, like data/social/drafts/2027-01-09-guide-intro.md');
      return e;
    },
  },
  // A post's figures on a day, from Muse, each figure with its source.
  'social-figures': {
    folder: 'data/social/figures',
    fields: {
      result: { type: 'text', required: true, label: 'Post (result file)' },
      as_of: { type: 'date', required: true, label: 'As of' },
      reach: { type: 'number', label: 'Reach' },
      likes: { type: 'number', label: 'Likes' },
      comments: { type: 'number', label: 'Comments' },
      saves: { type: 'number', label: 'Saves' },
      shares: { type: 'number', label: 'Shares' },
      source: { type: 'text', required: true, label: 'Where the figures came from' },
      ...stamp,
    },
  },
  // One platform's figures for a week (Monday), from Muse, by Sunday 5 pm.
  'social-week': {
    folder: 'data/social/weekly',
    fields: {
      week: { type: 'date', required: true, label: 'Week (Monday)' },
      platform: { type: 'enum', required: true, values: Object.keys(PLATFORMS), label: 'Platform' },
      followers: { type: 'number', label: 'Followers at the end of the week' },
      new_followers: { type: 'number', label: 'New followers' },
      reach: { type: 'number', label: 'Accounts reached' },
      profile_visits: { type: 'number', label: 'Profile visits' },
      posts: { type: 'number', label: 'Posts published' },
      best_post: { type: 'text', label: 'Best post (link)' },
      source: { type: 'text', required: true, label: 'Where the figures came from' },
      ...stamp,
    },
    check(r) { return r.week && new Date(r.week + 'T12:00:00Z').getUTCDay() !== 1 ? ['week must be a Monday'] : []; },
  },
  // One reply or housekeeping action Muse took, logged by Muse.
  'social-activity': {
    folder: 'data/social/activity',
    fields: {
      kind: { type: 'enum', required: true, values: Object.keys(MUSE_ACTIVITY), label: 'What' },
      platform: { type: 'enum', required: true, values: Object.keys(PLATFORMS), label: 'Platform' },
      at: { type: 'datetime', required: true, label: 'When' },
      link: { type: 'text', label: 'Link' },
      ...stamp,
    },
  },
  // A content idea (Marketing, 12 Dec 2026): from either owner or Muse, with a
  // note (the body) and maybe a photo. Turned into a post draft in the hub.
  'social-idea': {
    folder: 'data/social/ideas',
    fields: {
      title: { type: 'text', required: true, label: 'Idea' },
      by: { type: 'enum', required: true, values: [...OWNERS, 'Muse'], label: 'By' },
      date: { type: 'date', label: 'For the day' },
      platform: { type: 'enum', values: Object.keys(PLATFORMS), label: 'Platform' },
      photo: { type: 'text', label: 'Photo' },
      status: { type: 'enum', required: true, values: Object.keys(IDEA_STATUS), label: 'Status' },
      draft: { type: 'text', label: 'Post draft' },
      ...stamp,
    },
    check(r) {
      const e = [];
      if (r.status === 'drafted' && !r.draft) e.push('a drafted idea needs draft (the post draft it became)');
      if (r.photo && !/^data\/(social\/media|captures\/photos)\//.test(r.photo) && !/^imports\//.test(r.photo)) e.push('photo must be a file in data/social/media, data/captures/photos or imports');
      return e;
    },
  },
  // An owner's mark on a photo or video: used in a post or not (Marketing).
  'social-footage': {
    folder: 'data/social/footage',
    fields: {
      file: { type: 'text', required: true, label: 'File' },
      used: { type: 'bool', required: true, label: 'Used' },
      ...stamp,
    },
  },
  // A research report Muse wrote (data/social/research/); the text is the
  // body. Shown in Marketing, Research and the Library. Information only.
  'social-research': {
    folder: 'data/social/research',
    // Muse sometimes saves a plain report with no header (13 Dec 2026). That
    // is accepted: the title is its first heading, the date its file name,
    // and who saved it is in the save history.
    fields: { title: { type: 'text', label: 'Title' }, updated_by: { ...stamp.updated_by, required: false }, updated_at: { ...stamp.updated_at, required: false } },
  },
  // A meeting brief or note Muse wrote for the owners; the text is the body.
  'social-note': {
    folder: 'data/social/notes',
    fields: { title: { type: 'text', required: true, label: 'Title' }, ...stamp },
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
  // A manufacturer's quote, recorded exactly as given.
  quote: {
    folder: 'data/mfg/quotes',
    fields: {
      contact: { type: 'text', required: true, label: 'Manufacturer (CRM)' },
      date: { type: 'date', required: true, label: 'Date given' },
      given_by: { type: 'text', label: 'Given by' },
      for: { type: 'text', label: 'What was quoted' },
      currency: { type: 'text', label: 'Currency' },
      tiers: { type: 'rows', label: 'Unit price by quantity', of: { qty: { type: 'count', required: true }, price: { type: 'price' }, per: { type: 'text' } } },
      min_order: { type: 'text', label: 'Minimum order' },
      tooling: { type: 'money', label: 'Tooling or mold cost' },
      tooling_note: { type: 'text', label: 'Tooling, as given' },
      sample_cost: { type: 'money', label: 'Sample cost' },
      lead_time: { type: 'text', label: 'Lead time' },
      payment_terms: { type: 'text', label: 'Payment terms' },
      material: { type: 'text', label: 'Material' },
      colours: { type: 'text', label: 'Colours' },
      packing: { type: 'text', label: 'Packing' },
      includes: { type: 'text', label: 'Included' },
      freight: { type: 'text', label: 'Freight, as given' },
      origin: { type: 'text', label: 'Ships from (country)' },
      valid_until: { type: 'date', label: 'Valid until' },
      photos: { type: 'list', label: 'Photos' },
      ...stamp,
    },
  },
  // A landed-cost scenario (Corey, 13 Dec 2026): one quote, its costs to
  // Maryland, owners' entries only. Rates are text numbers ("7.5" means 7.5%).
  landed: {
    folder: 'data/mfg/landed',
    fields: {
      quote: { type: 'text', required: true, label: 'Quote' },
      name: { type: 'text', required: true, label: 'Scenario' },
      kind: { type: 'enum', required: true, values: ['order', 'sample'], label: 'An order or a sample shipment' },
      size: { type: 'enum', required: true, values: SIZES, label: 'Size' },
      goods: { type: 'rows', label: 'Price at each quantity', of: { packs: { type: 'count', required: true }, price: { type: 'price' }, per: { type: 'enum', values: ['pack', 'bait', '1000 baits'] } } },
      tooling: { type: 'money', label: 'Tooling' },
      samples: { type: 'money', label: 'Samples' },
      declared: { type: 'enum', values: ['quoted', 'entered'], label: 'Declared value' },
      declared_value: { type: 'price', label: 'Declared value a pack' },
      tariff_code: { type: 'text', label: 'Tariff code' },
      tariff_confirmed_by: { type: 'text', label: 'Tariff code confirmed by' },
      tariff_checked: { type: 'date', label: 'Tariff code checked' },
      duty: { type: 'rows', label: 'Duty layers', of: { name: { type: 'text', required: true }, rate: { type: 'decimal' }, source: { type: 'text' }, checked: { type: 'date' } } },
      fees: { type: 'rows', label: 'Customs fees', of: { name: { type: 'text', required: true }, rate: { type: 'decimal' }, amount: { type: 'money' }, min: { type: 'money' }, max: { type: 'money' }, source: { type: 'text' }, checked: { type: 'date' } } },
      costs: { type: 'rows', label: 'Other costs', of: { kind: { type: 'enum', required: true, values: ['freight', 'insurance', 'payment', 'inspection', 'packaging', 'other'] }, name: { type: 'text' }, amount: { type: 'price' }, per: { type: 'enum', values: ['shipment', 'pack', 'payment'] }, payments: { type: 'count' }, percent: { type: 'decimal' }, of: { type: 'enum', values: ['goods', 'declared'] }, source: { type: 'text' }, checked: { type: 'date' } } },
      reject: { type: 'decimal', label: 'Reject allowance %' },
      reject_source: { type: 'text', label: 'Reject allowance rests on' },
      reject_checked: { type: 'date', label: 'Reject allowance checked' },
      excise_rate: { type: 'decimal', label: 'Excise rate %' },
      excise_basis: { type: 'price', label: 'Excise basis a pack' },
      excise_source: { type: 'text', label: 'Excise source' },
      excise_checked: { type: 'date', label: 'Excise checked' },
      excise_status: { type: 'enum', values: ['unconfirmed', 'confirmed'], label: 'Excise' },
      ...stamp,
    },
    check: r => {
      const e = [];
      if (r.declared === 'entered' && !r.declared_value) e.push('a declared value a pack is needed when it is entered');
      if (r.declared_value && r.declared !== 'entered') e.push('a declared value a pack goes with "entered"');
      if (r.reject !== undefined && Number(r.reject) >= 100) e.push('the reject allowance must be below 100%');
      return e;
    },
  },
  // What NVR receives on each sales channel, for margins (owners' entries).
  channels: {
    folder: 'data/money/settings',
    fields: {
      channels: { type: 'rows', required: true, label: 'Channels', of: { name: { type: 'text', required: true }, basis: { type: 'enum', required: true, values: ['retail', 'share', 'fixed'] }, share: { type: 'decimal' }, fixed: { type: 'money' }, fee_percent: { type: 'decimal' }, fee_fixed: { type: 'money' }, source: { type: 'text' }, checked: { type: 'date' } } },
      ...stamp,
    },
  },
  sample: {
    folder: 'data/mfg/samples',
    fields: {
      contact: { type: 'text', required: true, label: 'From (CRM)' },
      what: { type: 'text', required: true, label: 'What' },
      status: { type: 'enum', required: true, values: Object.keys(SAMPLE_STATUS), label: 'Status' },
      requested: { type: 'date', label: 'Requested' },
      received: { type: 'date', label: 'Received' },
      quote: { type: 'text', label: 'Quote' },
      money: { type: 'text', label: 'Money entry' },
      photos: { type: 'list', label: 'Photos' },
      ...stamp,
    },
  },
  money: {
    folder: 'data/money',
    fields: {
      // between: one owner paying the other (Corey, 13 Dec 2026). Not
      // spending and not money in: it moves what each owner has put in.
      direction: { type: 'enum', required: true, values: ['out', 'in', 'between'], label: 'Money out, in, or between owners' },
      amount: { type: 'money', required: true, label: 'Amount' },
      date: { type: 'date', required: true, label: 'Date' },
      what: { type: 'text', required: true, label: 'What it was for' },
      category: { type: 'enum', values: Object.keys(MONEY_CATEGORIES), label: 'Category' },
      paid_by: { type: 'enum', values: Object.keys(PAID_BY), label: 'Who paid' },
      from: { type: 'enum', values: Object.keys(MONEY_FROM), label: 'From' },
      in_kind: { type: 'enum', values: Object.keys(IN_KINDS), label: 'Kind' },
      item: { type: 'text', label: 'Supply or packaging item' },
      quantity: { type: 'decimal', label: 'Quantity' },
      unit: { type: 'text', label: 'Unit' },
      order: { type: 'text', label: 'Order' },
      to: { type: 'enum', values: ['Corey', 'James'], label: 'Paid back to' },
      for: { type: 'text', label: 'For entry' },
      contact: { type: 'text', label: 'Contact (CRM)' },
      flags: { type: 'choices', values: Object.keys(TAX_FLAGS), label: 'Tax flags' },
      receipt: { type: 'text', label: 'Receipt photo' },
      ...stamp,
    },
    check: r => {
      const e = [];
      if (r.direction === 'out') { if (!r.category) e.push('category is required for money out'); if (!r.paid_by) e.push('who paid is required for money out'); if (r.from || r.in_kind) e.push('from and kind are for money in'); }
      if (r.direction === 'in') { if (!r.from) e.push('from is required for money in'); if (!r.in_kind) e.push('kind is required for money in'); if (r.paid_by) e.push('who paid is for money out'); }
      if (r.direction === 'in' && r.in_kind === 'contribution' && !['Corey', 'James'].includes(r.from)) e.push('a contribution comes from Corey or James');
      if ((r.quantity !== undefined) !== (r.item !== undefined)) e.push('item and quantity go together');
      if (Number(r.amount) === 0) e.push('amount must be more than 0');
      if (r.category === 'repayment' && (r.direction !== 'out' || !r.to)) e.push('paying an owner back is money out, with who it was paid to');
      if (r.direction === 'between') {
        if (!['Corey', 'James'].includes(r.from) || !['Corey', 'James'].includes(r.to)) e.push('between owners needs who paid (from) and who was paid (to), Corey or James');
        else if (r.from === r.to) e.push('an owner cannot pay themselves');
        if (r.category || r.paid_by || r.in_kind) e.push('category, who paid and kind are not used between owners');
      }
      if (r.for && r.direction !== 'between') e.push('"for entry" belongs only on a payment between owners');
      if (r.to && r.category !== 'repayment' && r.direction !== 'between') e.push('"paid back to" belongs only on paying an owner back');
      if (r.category === 'repayment' && r.paid_by !== 'Business') e.push('the business pays an owner back');
      return e;
    },
  },
  order: {
    folder: 'data/mfg/orders',
    fields: {
      number: { type: 'text', required: true, label: 'Order number' },
      contact: { type: 'text', required: true, label: 'Supplier (CRM)' },
      kind: { type: 'enum', required: true, values: Object.keys(ORDER_KINDS), label: 'Kind' },
      status: { type: 'enum', required: true, values: Object.keys(ORDER_STATUS), label: 'Status' },
      quote: { type: 'text', label: 'Quote' },
      lines: { type: 'rows', label: 'Lines', of: { size: { type: 'enum', values: SIZES }, colour: { type: 'text' }, item: { type: 'text' }, qty: { type: 'count', required: true }, unit: { type: 'enum', values: Object.keys(UNITS) }, unit_price: { type: 'price' }, per: { type: 'enum', values: Object.keys(UNITS) } } },
      tooling: { type: 'money', label: 'Tooling or mold cost' },
      no_tooling: { type: 'bool', label: 'No tooling on this order' },
      freight_in_price: { type: 'bool', label: 'Freight is in the agreed price' },
      retail_ready: { type: 'bool', label: 'Arrives packed, ready to sell' },
      deposit: { type: 'due', label: 'Deposit' },
      balance: { type: 'due', label: 'Balance' },
      ship_promised: { type: 'date', label: 'Promised ship date' },
      arrive_expected: { type: 'date', label: 'Expected arrival' },
      photos: { type: 'list', label: 'Photos' },
      ...stamp,
    },
    check: r => (r.lines || []).flatMap((l, i) => [
      ...(r.kind === 'production' && (!l.size || !l.colour) ? [`lines line ${i + 1}: a production line needs a size and a colour`] : []),
      ...(r.kind === 'packaging' && !l.item ? [`lines line ${i + 1}: a packaging line needs an item`] : []),
      ...(l.unit_price && !l.per ? [`lines line ${i + 1}: say what the price is per`] : []),
    ]).concat(r.tooling && r.no_tooling ? ['tooling and "no tooling" cannot both be set'] : []),
  },
  delivery: {
    folder: 'data/mfg/deliveries',
    fields: {
      order: { type: 'text', required: true, label: 'Order' },
      date: { type: 'date', required: true, label: 'Date received' },
      lines: { type: 'rows', required: true, label: 'Lines', of: { size: { type: 'enum', values: SIZES }, colour: { type: 'text' }, item: { type: 'text' }, unit: { type: 'enum', required: true, values: Object.keys(UNITS) }, received: { type: 'count', required: true }, rejected: { type: 'count' }, reason: { type: 'text' } } },
      photos: { type: 'list', label: 'Photos' },
      ...stamp,
    },
    check: r => (r.lines || []).flatMap((l, i) => Number(l.rejected || 0) > Number(l.received || 0) ? [`lines line ${i + 1}: more rejected than arrived`] : []),
  },
  pour: {
    folder: 'data/stock/pours',
    fields: {
      date: { type: 'date', required: true, label: 'Date' },
      poured_by: { type: 'enum', required: true, values: ['Corey', 'James', 'Both'], label: 'Poured by' },
      size: { type: 'enum', required: true, values: SIZES, label: 'Size' },
      colour: { type: 'text', required: true, label: 'Colour' },
      recipe: { type: 'text', label: 'Recipe (Pour Lab)' },
      poured: { type: 'count', required: true, label: 'Baits poured' },
      rejected: { type: 'count', label: 'Rejected' },
      reason: { type: 'text', label: 'Why rejected' },
      hours: { type: 'decimal', label: 'Hours' },
      supplies: { type: 'rows', label: 'Supplies used', of: { item: { type: 'text', required: true }, quantity: { type: 'decimal', required: true }, unit: { type: 'text' } } },
      photos: { type: 'list', label: 'Photos' },
      ...stamp,
    },
    check: r => (r.rejected || 0) > (r.poured || 0) ? ['more rejected than poured'] : [],
  },
  packing: {
    folder: 'data/stock/packing',
    fields: {
      date: { type: 'date', required: true, label: 'Date' },
      by: { type: 'enum', required: true, values: ['Corey', 'James', 'Both'], label: 'Packed by' },
      size: { type: 'enum', required: true, values: SIZES, label: 'Size' },
      colour: { type: 'text', required: true, label: 'Colour' },
      source: { type: 'enum', required: true, values: Object.keys(STOCK_SOURCES), label: 'Baits from' },
      from: { type: 'text', label: 'Pour or order' },
      batch: { type: 'text', label: 'Batch code' },
      packs: { type: 'count', required: true, label: 'Packs made' },
      packaging: { type: 'rows', label: 'Packaging used', of: { item: { type: 'text', required: true }, quantity: { type: 'decimal', required: true }, unit: { type: 'text' } } },
      ...stamp,
    },
  },
  // Batch codes (owners, 13 Dec 2026): one per batch, poured or factory-made.
  // The code is the file name; the public page shows only what publicBatch()
  // in batch-core.js picks, and only after an owner publishes it.
  batch: {
    folder: 'data/stock/batches',
    fields: {
      code: { type: 'text', required: true, label: 'Batch code' },
      date: { type: 'date', required: true, label: 'Date made' },
      source: { type: 'enum', required: true, values: Object.keys(STOCK_SOURCES), label: 'Made by' },
      from: { type: 'text', label: 'Pour session or order' },
      size: { type: 'enum', required: true, values: SIZES, label: 'Size' },
      colour: { type: 'text', required: true, label: 'Colour' },
      recipe: { type: 'text', label: 'Recipe (Pour Lab)' },
      quantity: { type: 'count', required: true, label: 'Baits in the batch' },
      country: { type: 'text', required: true, label: 'Country of origin' },
      material: { type: 'enum', required: true, values: ['PVC plastisol', 'TPE', 'other'], label: 'Material' },
      page: { type: 'enum', required: true, values: ['unpublished', 'published'], label: 'Public batch page' },
      page_by: { type: 'enum', values: ['Corey', 'James'], label: 'Page changed by' },
      page_at: { type: 'text', label: 'Page changed at' },
      ...stamp,
    },
    check: r => [
      ...(/^NB-[A-Z]\d{3}-[57][A-Z]$/.test(String(r.code || '')) ? [] : ['the batch code must look like NB-L347-5A']),
      ...(r.code && r.size && r.code[8] !== String(r.size)[0] ? ['the code\'s size does not match the size'] : []),
      ...(r.page === 'published' && !(r.page_by && r.page_at) ? ['a published page needs who published it and when'] : []),
    ],
  },
  stockout: {
    folder: 'data/stock/out',
    fields: {
      date: { type: 'date', required: true, label: 'Date' },
      by: { type: 'enum', required: true, values: ['Corey', 'James'], label: 'By' },
      kind: { type: 'enum', required: true, values: Object.keys(OUT_KINDS), label: 'Kind' },
      size: { type: 'enum', required: true, values: SIZES, label: 'Size' },
      colour: { type: 'text', required: true, label: 'Colour' },
      unit: { type: 'enum', required: true, values: ['bait', 'pack'], label: 'Baits or packs' },
      quantity: { type: 'count', required: true, label: 'How many' },
      source: { type: 'enum', required: true, values: Object.keys(STOCK_SOURCES), label: 'From' },
      contact: { type: 'text', label: 'Contact (CRM)' },
      money: { type: 'text', label: 'Money entry' },
      ...stamp,
    },
    check: r => r.quantity === 0 ? ['quantity must be more than 0'] : [],
  },
  // One limited drop: a colour released on a date, with early access for the
  // waiting list first.
  // The rate per mile for each year, typed by an owner (owners, 13 Dec
  // 2026). Never filled in by an agent: agents only read data/money.
  'mileage-rates': {
    folder: 'data/money/settings',
    fields: {
      rates: { type: 'rows', required: true, label: 'Rates', of: { year: { type: 'number', required: true }, rate: { type: 'decimal', required: true }, source: { type: 'text' }, set_by: { type: 'text' }, set_at: { type: 'date' } } },
      ...stamp,
    },
    check(r) {
      const years = (r.rates || []).map(x => Number(x.year));
      if (new Set(years).size !== years.length) return ['each year can have only one rate'];
      if ((r.rates || []).some(x => !(Number(x.rate) > 0 && Number(x.rate) < 10))) return ['a rate per mile must be more than $0 and under $10'];
      return [];
    },
  },
  // A phone signed up for alerts with the app closed (owners, 13 Dec 2026).
  // `sealed` is the phone's push address locked with the alert job's public
  // key (hub/js/push.js): only that job can open it. Nothing else is kept.
  push: {
    folder: 'data/push',
    fields: {
      owner: { type: 'enum', required: true, values: OWNERS, label: 'Owner' },
      device: { type: 'enum', values: ['iPhone', 'Android phone', 'Computer'], label: 'Phone' },
      sealed: { type: 'text', required: true, label: 'Locked push address' },
      ...stamp,
    },
    check: r => /^[A-Za-z0-9_-]{120,6000}$/.test(String(r.sealed || '')) ? [] : ['the locked push address is not in the expected form'],
  },
  // An event where people sign up in show mode (owners, 13 Dec 2026).
  event: {
    folder: 'data/events',
    fields: {
      name: { type: 'text', required: true, label: 'Event' },
      date: { type: 'date', required: true, label: 'Date' },
      place: { type: 'text', label: 'Place' },
      kind: { type: 'enum', required: true, values: ['show', 'shop', 'water', 'club', 'other'], label: 'Kind of event' },
      by: { type: 'enum', required: true, values: OWNERS, label: 'Set up by' },
      ...stamp,
    },
  },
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
  const t = typeof typeName === 'string' ? TYPES[typeName] : typeName;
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
      case 'money': if (!MONEY_RE.test(String(v))) errs.push(`${k} must be an amount like 12.50`); break;
      case 'price': if (!PRICE_RE.test(String(v))) errs.push(`${k} must be a price like 0.185`); break;
      case 'decimal': if (!DECIMAL_RE.test(String(v))) errs.push(`${k} must be a number like 2.5`); break;
      case 'count': if (!Number.isInteger(v) || v < 0) errs.push(`${k} must be a whole number`); break;
      case 'choices': if (!Array.isArray(v) || v.some(x => !f.values.includes(x))) errs.push(`${k} must be from: ${f.values.join(', ')}`); break;
      case 'rows':
        if (!Array.isArray(v) || v.some(x => !x || typeof x !== 'object' || Array.isArray(x))) { errs.push(`${k} must be a list of lines`); break; }
        v.forEach((row, i) => { for (const e of validate({ fields: f.of }, row)) errs.push(`${k} line ${i + 1}: ${e}`); });
        break;
      case 'due': // { amount, due, money }: a payment
        if (!v || typeof v !== 'object' || Array.isArray(v)) { errs.push(`${k} must be a payment`); break; }
        for (const e of validate({ fields: { amount: { type: 'money' }, due: { type: 'date' }, money: { type: 'text' } } }, v)) errs.push(`${k}: ${e}`);
        break;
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
  if (/^data\/social\/drafts\/[^/]+\.md$/.test(path)) return 'approval';
  if (/^data\/settings\/muse\.md$/.test(path)) return 'muse-switches';
  if (/^data\/settings\/prospecting\.md$/.test(path)) return 'prospecting';
  if (/^data\/settings\/routines\.md$/.test(path)) return 'duty';
  if (/^data\/settings\/bay\.md$/.test(path)) return 'bay-settings';
  if (/^data\/system\/bay\/\d{4}-\d{2}-\d{2}\.md$/.test(path)) return 'bay-day';
  if (/^data\/meetings\/[a-z0-9-]+\/meeting\.md$/.test(path)) return 'meeting';
  if (/^data\/meetings\/[a-z0-9-]+\/notes-(corey|james)\.md$/.test(path)) return 'meeting-notes';
  if (/^data\/meetings\/[a-z0-9-]+\/score-(corey|james)\.md$/.test(path)) return 'meeting-score';
  if (/^data\/system\/runs\/\d{4}-\d{2}-\d{2}-\d{4}-[a-z-]+-(start|end)\.md$/.test(path)) return 'run';
  if (/^data\/social\/results\/[^/]+\.md$/.test(path)) return 'social-result';
  if (/^data\/social\/dms\/[^/]+\.md$/.test(path)) return 'social-dm';
  if (/^data\/social\/figures\/[^/]+\.md$/.test(path)) return 'social-figures';
  if (/^data\/social\/ideas\/[^/]+\.md$/.test(path)) return 'social-idea';
  if (/^data\/social\/footage\/[^/]+\.md$/.test(path)) return 'social-footage';
  if (/^data\/social\/weekly\/\d{4}-\d{2}-\d{2}-(instagram|facebook)\.md$/.test(path)) return 'social-week';
  if (/^data\/social\/activity\/[^/]+\.md$/.test(path)) return 'social-activity';
  if (/^data\/social\/notes\/[^/]+\.md$/.test(path)) return 'social-note';
  if (/^data\/social\/research\/[^/]+\.md$/.test(path)) return 'social-research';
  if (/^data\/products\/[^/]+\.md$/.test(path)) return 'product';
  if (/^data\/waitlist\/[^/]+\.md$/.test(path)) return 'waitlist';
  if (/^data\/drops\/[^/]+\.md$/.test(path)) return 'drop';
  if (/^data\/events\/[^/]+\.md$/.test(path)) return 'event';
  if (/^data\/push\/[^/]+\.md$/.test(path)) return 'push';
  if (/^data\/scorecard\/\d{4}-\d{2}-\d{2}\.md$/.test(path)) return 'numbers';
  if (/^data\/briefings\/[^/]+\.md$/.test(path)) return 'briefing';
  if (/^data\/settings\/(corey|james)\.md$/.test(path)) return 'settings';
  if (/^data\/mfg\/quotes\/[^/]+\.md$/.test(path)) return 'quote';
  if (/^data\/mfg\/samples\/[^/]+\.md$/.test(path)) return 'sample';
  if (/^data\/mfg\/landed\/[^/]+\.md$/.test(path)) return 'landed';
  if (path === 'data/money/settings/channels.md') return 'channels';
  if (path === 'data/money/settings/mileage.md') return 'mileage-rates';
  if (/^data\/mfg\/orders\/[^/]+\.md$/.test(path)) return 'order';
  if (/^data\/mfg\/deliveries\/[^/]+\.md$/.test(path)) return 'delivery';
  if (/^data\/money\/[^/]+\.md$/.test(path)) return 'money';
  if (/^data\/stock\/pours\/[^/]+\.md$/.test(path)) return 'pour';
  if (/^data\/stock\/packing\/[^/]+\.md$/.test(path)) return 'packing';
  if (/^data\/stock\/out\/[^/]+\.md$/.test(path)) return 'stockout';
  if (/^data\/stock\/batches\/NB-[A-Z]\d{3}-[57][A-Z]\.md$/.test(path)) return 'batch';
  if (/^data\/feedback\/[^/]+\.md$/.test(path)) return 'feedback';
  if (/^data\/system\/errors\/[^/]+\.md$/.test(path)) return 'app-error';
  if (/^data\/improvements\/proposals\/[^/]+\.md$/.test(path)) return 'proposal';
  if (/^data\/improvements\/reviews\/\d{4}-\d{2}-\d{2}\.md$/.test(path)) return 'review';
  if (/^data\/digests\/\d{4}-\d{2}-\d{2}-(corey|james)\.md$/.test(path)) return 'digest';
  return null;
}

export function slugify(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item';
}
