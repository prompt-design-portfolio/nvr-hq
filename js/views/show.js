// Show mode (owners, 13 Dec 2026): events, and a locked sign-up screen for a
// booth, ramp or shop counter. Sign-ups are waiting-list records tied to the
// event, saved through the normal queue (no signal: they send later).
//
// While show mode is on, this phone shows only the form. Leaving it takes the
// owner's PIN. A web app cannot stop the phone's own home button; the user
// guide says how to pin the app (Android) or use Guided Access (iPhone).
import { h, fill, icon, toast, sheet, chipGroup, today, niceDate, fileStamp } from '../util.js';
import { data, save } from '../store.js';
import { unlock, vaultFails } from '../vault.js';
import { pinPad } from './gate.js';
import { qrSvg } from '../batch-core.js';
import { download, pngOf } from './batches.js';
import { EVENT_KINDS, SIZES, colourChoices, eventId, eventSummary, checkSignup } from '../show-core.js';

const KEY = 'nvr.show';
const FAILS = 'nvr.show.fails';
// The store's own address. Its password page has Shopify's email sign-up box.
export const STORE_SIGNUP = 'https://nvrbaits.com';

export function showActive() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.event ? s : null; } catch { return null; }
}
function startShow(e, me) { localStorage.setItem(KEY, JSON.stringify({ event: eventId(e), by: me })); }
function endShow() { localStorage.removeItem(KEY); localStorage.removeItem(FAILS); }

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };

// ---- Events ----
export function eventsView(root, ctx, id) {
  if (id) return eventView(root, ctx, id);
  const events = data().events;
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/waitlist', 'aria-label': 'Back to the waiting list' }, icon('back')), h('h1', 'Show mode')),
    h('p.small.muted', 'Pick the event, then start show mode: the phone shows only a sign-up form until you enter your PIN.'),
    h('button.primary.big.wide', { type: 'button', 'data-new-event': '', onclick: () => editEvent(null, ctx.me) }, icon('plus'), 'New event'),
    h('div', { style: 'height:12px' }),
    events.length ? h('div.list', ...events.map(e => {
      const s = eventSummary(e, data().waitlist);
      return h('a.item', { href: `#/events/${eventId(e)}`, 'data-event': eventId(e) },
        h('div.main', h('div.title', e.name), h('div.sub', [niceDate(e.date), e.place, EVENT_KINDS[e.kind]].filter(Boolean).join(' · '))),
        h('span.badge', `${s.total} signed up`));
    })) : h('p.empty', 'No events yet. Tap New event before the show.'));
}

function editEvent(e, me) {
  sheet(close => {
    const name = h('input', { value: e?.name || '', 'aria-label': 'Event name', autofocus: !e, autocomplete: 'off' });
    const date = h('input', { type: 'date', value: e?.date || today(), 'aria-label': 'Date' });
    const place = h('input', { value: e?.place || '', 'aria-label': 'Place', autocomplete: 'off' });
    const kind = chipGroup(EVENT_KINDS, e?.kind || 'show', null, { label: 'Kind of event' });
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const rec = { ...(e ? strip(e) : {}), name: name.value.trim(), date: date.value, kind: kind.value, by: e?.by || me };
      if (place.value.trim()) rec.place = place.value.trim(); else delete rec.place;
      if (!rec.name) { err.textContent = 'Give the event a name.'; name.focus(); return; }
      if (!rec.date) { err.textContent = 'Give the date.'; return; }
      const slug = rec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'event';
      const path = e ? e.path : `data/events/${rec.date}-${slug}-${Math.random().toString(36).slice(2, 5)}.md`;
      const errs = await save(path, rec, { base: e ? strip(e) : null, message: e ? 'Show mode: update an event' : 'Show mode: new event' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Event saved');
      if (!e) location.hash = `#/events/${path.split('/').pop().replace(/\.md$/, '')}`;
    };
    return [h('div.grab'), h('h3', e ? 'Edit the event' : 'New event'),
      h('form', { onsubmit: ev => { ev.preventDefault(); go(); } },
        h('label', 'Event name'), name, h('label', 'Date'), date, h('label', 'Place (optional)'), place,
        h('label', 'Kind of event'), kind.el, err,
        h('div.sheet-actions.row', h('button.grow', { type: 'button', onclick: close }, 'Cancel'), h('button.primary.grow', { type: 'submit' }, 'Save')))];
  });
}

function eventView(root, ctx, id) {
  const e = data().events.find(x => eventId(x) === id);
  if (!e) { fill(root, h('div.topbar', h('a.btn.ghost.back', { href: '#/events', 'aria-label': 'Back' }, icon('back')), h('h1', 'Event')), h('p.empty', 'This event is not on this phone yet.')); return; }
  const s = eventSummary(e, data().waitlist);
  const chips = rows => h('div.chips', ...rows.map(([k, n]) => h('span.chip.static', `${k} · ${n}`)));
  const { svg } = qrSvg(STORE_SIGNUP, { mm: 40 });
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/events', 'aria-label': 'Back to events' }, icon('back')), h('h1', e.name)),
    h('p.small.muted', [niceDate(e.date), e.place, EVENT_KINDS[e.kind], `set up by ${e.by}`].filter(Boolean).join(' · ')),
    h('button.primary.big.wide', { type: 'button', 'data-start-show': '', onclick: () => {
      if (!confirm('Start show mode? The phone will show only the sign-up form until you enter your PIN.')) return;
      startShow(e, ctx.me); location.hash = '#/show'; ctx.redraw({ keepScroll: false });
    } }, 'Start show mode'),
    h('section.card', { 'data-event-summary': '', style: 'margin-top:14px' },
      h('h2', 'Sign-ups'),
      h('p', h('strong', `${s.total} signed up`), s.waiting_to_send ? ` (${s.waiting_to_send} still waiting to send from a phone)` : ''),
      h('p.small', `Said yes to emails: ${s.email_yes} · to texts: ${s.text_yes}${s.from_store ? ` · from the store's sign-up box: ${s.from_store}` : ''}`),
      s.total ? [h('h3', 'Colour'), chips(s.by_colour), h('h3', 'Size'), chips(s.by_size)] : null),
    h('section.card', { 'data-event-qr': '', style: 'margin-top:14px' },
      h('h2', 'For people\'s own phones'),
      h('p.small', 'This QR code opens nvrbaits.com. While the store is locked, that is Shopify\'s password page, which has an email sign-up box. Check the box is switched on in Shopify, by hand: Online Store, Themes, Customize, Password page.'),
      h('div.qr', { innerHTML: svg, style: 'max-width:200px;margin:10px auto' }),
      h('div.row', { style: 'gap:8px;flex-wrap:wrap' },
        h('button', { type: 'button', onclick: () => download('nvr-signup-qr.svg', new Blob([svg], { type: 'image/svg+xml' })) }, 'Save QR (SVG, for the printer)'),
        h('button', { type: 'button', onclick: async () => download('nvr-signup-qr.png', await pngOf(svg)) }, 'Save QR (PNG)')),
      h('p.small.muted', 'Those sign-ups land in Shopify with an email only. After the event: Waiting list, Paste from the store, and choose this event so they count here.')),
    h('button.wide', { type: 'button', style: 'margin-top:14px', onclick: () => editEvent(e, ctx.me) }, 'Edit the event'));
}

// ---- The locked sign-up screen ----
export function showScreen(root, me) {
  const st = showActive();
  const e = data().events.find(x => eventId(x) === st?.event);
  if (!e) { endShow(); location.hash = '#/events'; return false; }
  // Already showing: only refresh the count, so a sync never clears what a
  // visitor is typing.
  const shown = root.querySelector('main.show');
  if (shown && shown.dataset.show === eventId(e) && shown._refresh) { shown._refresh(); return true; }
  const count = h('div.show-count', { 'data-show-count': '' });
  const drawCount = () => { const s = eventSummary(e, data().waitlist); count.textContent = `${s.total} signed up${s.waiting_to_send ? ` · ${s.waiting_to_send} waiting for signal` : ''}`; };
  drawCount();
  const name = h('input.show-input', { 'aria-label': 'Your name', placeholder: 'Your name', autocomplete: 'off', autocapitalize: 'words' });
  const email = h('input.show-input', { type: 'email', inputmode: 'email', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Email', placeholder: 'Email' });
  const phone = h('input.show-input', { type: 'tel', inputmode: 'tel', autocomplete: 'off', 'aria-label': 'Phone', placeholder: 'Mobile number' });
  const colours = colourChoices(data().products);
  const colour = chipGroup(Object.fromEntries([...colours.map(c => [c, c]), ['Not sure', 'Not sure']]), null, null, { allowNone: true, label: 'Colour you want' });
  const size = chipGroup(Object.fromEntries(SIZES.map(s => [s, s])), null, null, { allowNone: true, label: 'Size you want' });
  const tick = (label) => { const i = h('input', { type: 'checkbox' }); return { i, el: h('label.show-tick', i, h('span', label)) }; };
  const okEmail = tick('Email me about NVR drops');
  const okText = tick('Text me about NVR drops');
  const err = h('p.field-error.show-error', { role: 'alert' });
  const goBtn = h('button.primary.show-go', { type: 'submit', 'data-show-save': '' }, 'Sign me up');
  const thanks = h('div.show-thanks', { hidden: true, role: 'status' }, 'Thanks, you\'re on the list!');
  const form = h('form.show-form', { onsubmit: ev => { ev.preventDefault(); go(); } },
    h('label', 'Name'), name, h('label', 'Email'), email, h('label', 'Mobile'), phone,
    h('label', 'Size'), size.el,
    colours.length ? [h('label', 'Colour'), colour.el] : null,
    okEmail.el, okText.el,
    h('p.small.show-note', 'NVR Baits will use these details only to tell you about drops.'),
    err,
    goBtn);
  let busy = false;
  const reset = () => { for (const i of [name, email, phone]) i.value = ''; okEmail.i.checked = okText.i.checked = false; colour.value = null; size.value = null; err.textContent = ''; };
  const go = async () => {
    if (busy) return;
    const v = { name: name.value.trim(), email: email.value.trim().toLowerCase(), phone: phone.value.trim(),
      consent_email: okEmail.i.checked ? 'yes' : 'no', consent_text: okText.i.checked ? 'yes' : 'no' };
    const problem = checkSignup(v);
    if (problem) { err.textContent = problem; return; }
    busy = true; goBtn.disabled = true;
    // Keep only the ways they agreed to be reached.
    const rec = { name: v.name, source: e.kind, consent: 'show-screen', consent_email: v.consent_email, consent_text: v.consent_text,
      event: eventId(e), date: today(), status: 'waiting', by: st.by || me };
    if (v.consent_email === 'yes') rec.email = v.email;
    if (v.consent_text === 'yes') rec.phone = v.phone;
    if (size.value) rec.size = size.value;
    if (colour.value && colour.value !== 'Not sure') rec.colour = colour.value;
    const path = `data/waitlist/${fileStamp()}-show-${Math.random().toString(36).slice(2, 6)}.md`;
    const errs = await save(path, rec, { message: 'Waiting list: show sign-up' });
    busy = false; goBtn.disabled = false;
    if (errs.length) { err.textContent = 'That did not save. Please try again.'; return; }
    reset(); drawCount();
    form.hidden = true; thanks.hidden = false;
    setTimeout(() => { thanks.hidden = true; form.hidden = false; window.scrollTo(0, 0); }, 2000);
  };
  const main = h('main.show', { 'data-show': eventId(e) },
    h('div.show-head', h('img.show-logo', { src: 'icons/icon-192.png', alt: 'NVR Baits' }),
      h('div', h('h1', 'Get on the NVR list'), h('div.small', e.name)), count),
    form, thanks,
    h('button.ghost.show-exit', { type: 'button', 'data-show-exit': '', onclick: exitShow }, 'Exit show mode (owner)'));
  main._refresh = drawCount;
  fill(root, main);
  return true;
}

// Leaving show mode takes the owner's PIN. Three wrong PINs pause it for five
// minutes, and it never lets the phone reach its sign-out limit (which would
// lose sign-ups not yet sent): near the limit it pauses for thirty minutes.
function exitShow() {
  sheet(close => {
    let f = {};
    try { f = JSON.parse(localStorage.getItem(FAILS)) || {}; } catch {}
    const wait = f.until && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 60000) : 0;
    if (wait) return [h('div.grab'), h('h3', 'Exit show mode'), h('p', `Too many wrong PINs. Try again in ${wait} minute${wait > 1 ? 's' : ''}.`),
      h('div.sheet-actions', h('button.wide', { type: 'button', onclick: close }, 'Back to the form'))];
    return [h('div.grab'), ...pinPad({ title: 'Exit show mode', lead: 'Owner\'s PIN',
      onPin: async (pin, reset, fail) => {
        const v = vaultFails();
        if (v.fails >= v.max - 2) { localStorage.setItem(FAILS, JSON.stringify({ n: 0, until: Date.now() + 30 * 60000 })); fail('Paused for 30 minutes.'); setTimeout(close, 1500); return; }
        try {
          await unlock(pin);
          const id = showActive()?.event || '';
          endShow(); close(); location.hash = `#/events/${id}`;
        } catch {
          const n = (f.n || 0) + 1;
          f = n >= 3 ? { n: 0, until: Date.now() + 5 * 60000 } : { n };
          localStorage.setItem(FAILS, JSON.stringify(f));
          fail(n >= 3 ? 'Wrong PIN. Paused for 5 minutes.' : 'Wrong PIN.');
          if (n >= 3) setTimeout(close, 1500);
        }
      },
      extra: h('button.ghost.wide', { type: 'button', style: 'margin-top:12px', onclick: close }, 'Back to the form') })];
  }, { full: true });
}
