// Show mode (owners, 13 Dec 2026): a sign-up screen for a booth, ramp or
// shop counter. The sums behind each event's summary, in one place, so the
// event screen, the Scorecard and the tests agree. No names or contact
// details leave this file: only counts.

export const SIZES = ['5 inch', '7 inch', 'Both'];
export const EVENT_KINDS = { show: 'Show or expo', shop: 'Shop counter', water: 'Ramp or on the water', club: 'Club meeting', other: 'Other' };

// The colours a visitor can pick. Price and colours are still the owners'
// open decision: once colours are decided only those are offered; until
// then the launch plan's names and the store's names are both offered, so
// nobody's choice is settled by this screen.
export function colourChoices(products = []) {
  const out = [];
  const add = c => { const s = String(c || '').trim(); if (s && !out.some(x => x.toLowerCase() === s.toLowerCase())) out.push(s); };
  const decided = products.filter(p => p.colours_status === 'decided' && (p.colours || []).length);
  if (decided.length) for (const p of decided) (p.colours || []).forEach(add);
  else for (const p of products) [...(p.colours_plan || []), ...(p.colours_store || []), ...(p.colours || [])].forEach(add);
  return out;
}

export const eventId = e => (e && (e.id || String(e.path || '').split('/').pop().replace(/\.md$/, ''))) || '';

// The people signed up at one event.
export function signupsAt(event, waitlist = []) {
  const id = eventId(event);
  return id ? waitlist.filter(p => p.event === id) : [];
}

const tally = (list, key) => {
  const m = {};
  for (const p of list) { const k = p[key] || 'Not said'; m[k] = (m[k] || 0) + 1; }
  return Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

export function eventSummary(event, waitlist = []) {
  const list = signupsAt(event, waitlist);
  return {
    total: list.length,
    waiting_to_send: list.filter(p => p.pending).length,
    by_colour: tally(list, 'colour'),
    by_size: tally(list, 'size'),
    email_yes: list.filter(p => p.consent_email === 'yes').length,
    text_yes: list.filter(p => p.consent_text === 'yes').length,
    from_store: list.filter(p => p.source === 'store').length,
  };
}

// The events held in a week (Monday to Sunday), each with its sign-ups.
export function eventsInWeek(events = [], waitlist = [], monday, sunday) {
  return events.filter(e => e.date && e.date >= monday && e.date <= sunday)
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.name).localeCompare(String(b.name)))
    .map(e => ({ id: eventId(e), name: e.name, date: e.date, signups: signupsAt(e, waitlist).length }));
}

// Checks a show-mode sign-up before it is saved. Returns a plain sentence
// for the visitor, or ''. A tick only counts for what they gave.
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i;
export function checkSignup({ name, email, phone, consent_email, consent_text }) {
  if (!String(name || '').trim()) return 'Please add your name.';
  if (!email && !phone) return 'Please add an email or a phone number.';
  if (email && !EMAIL.test(email)) return 'That email does not look right.';
  if (phone && String(phone).replace(/\D/g, '').length < 7) return 'That phone number looks too short.';
  if (consent_email === 'yes' && !email) return 'To get emails, please add your email.';
  if (consent_text === 'yes' && !phone) return 'To get texts, please add your phone number.';
  if (consent_email !== 'yes' && consent_text !== 'yes') return 'Tick email or text so we can tell you about drops.';
  return '';
}
