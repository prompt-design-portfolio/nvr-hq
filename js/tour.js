// A short, skippable tour of the app (Corey, 12 Dec 2026), and the "What's
// new" card shown once on each phone after an update. Both describe features
// only: this file is public, so it never holds names, figures or contacts.
// Live counts come from the phone's own copy of the brain.
import { h } from './util.js';
import { data } from './store.js';
import { VERSION } from './version.js';
import { isMarketing, MARKETING_APPROVALS } from './views/approvals.js';

// What changed in recent updates, newest first, in plain words.
export const NEWS = [
  ['Muse can send approved Instagram messages', 'More, Muse has a fourth switch, Send approved outbound DMs, Off until one of you turns it on. With it on, Muse sends an Instagram message you approved in Approvals, word for word, to the accounts the draft lists (shown as Send to, which you can edit), and only when one of you tells Muse which approved draft to send. With it off, you send approved messages by hand, as before. Muse may reply to DMs still covers only replies.'],
  ['Marketing approvals', 'Posts and content drafts (from Muse and the agents) now wait in More, Marketing, Approvals, with the same Approve, Edit and Reject. More, Approvals keeps contacts, emails, invites and store changes, and shows how many posts are waiting in Marketing.'],
  ['Hot Map: the new panel', 'The Hot Map page no longer scrolls: a finger on the map only moves the map. Everything else is in the panel at the bottom: one line for the day when closed, then four tabs (Spots, Conditions, Report, About) and chips for each part of the Bay. Tap the map for one place, Back to return.'],
  ['The Hot Map', 'More, Bay report, Open the Hot Map: a map of the Maryland Bay and tidal Potomac that rates named places for one fish at a time, from Prime to Poor, and says why. The map fills the phone; Spots, Conditions, the Report and About are tabs in a panel you pull up from the bottom. The rules are approved; it goes on the store\'s password page at nvrbaits.com once you approve that store change and publish.'],
  ['Store changes: Claude prepares, you publish', 'A Store change in Approvals now lists exactly what will change: a new unpublished theme, the files, a hidden page and how to undo it. Approve for Claude to prepare lets a build session do just that for 24 hours. Nothing is published: you publish the theme yourself in Shopify.'],
  ['Alerts with the app closed', 'More, Alerts: tap Get alerts with the app closed on each phone. Your switched-on alerts then arrive even with NVR HQ shut: after a new draft or a routine problem, and at 7:30 am. Corey switches it on in GitHub once (the guide says how).'],
  ['One owner paid the other', 'Money: open an expense one of you paid and tap "… paid … their share", or One owner paid the other. Not counted as spending, and the 50/50 stays right. An expense entered by mistake can be changed into one from Edit.'],
  ['Show mode', 'More, Waiting list, Show mode: make the event, tap Start show mode and hand the phone over. People sign themselves up, with no signal too; leaving needs your PIN.'],
  ['Mileage', 'Log a visit now has Miles (round trip), remembered for each contact. More, Money, Mileage: totals per owner, your rate per mile, the estimate and a CSV.'],
  ['Alerts', 'More, Alerts: choose what you are alerted about (approvals, follow-ups, a routine needing a look), then Allow alerts on this phone. A count and a type only.'],
  ['Bay report', 'More, Bay report: the daily Chesapeake report, with the day\'s high and low tides and the wind forecast, so it is not out of date by morning. It also holds its Instagram card, the sources, your striped bass season calendar and the auto-post switch. It is for the two of you only for now: nothing goes to Instagram.'],
  ['Batch codes', 'More, Stock, Batches: a code and a QR for every batch, for the packaging. Its public page shows nothing until you publish it.'],
  ['Landed cost', 'In More, Manufacturing, Landed cost: turn a factory quote into the cost of a pack delivered to Maryland, at each quantity, with the sum behind every figure. Nothing is filled in for you; every rate needs its source and date, anything empty shows as missing, and rates older than 30 days are flagged. Excise is kept apart and unconfirmed until you confirm it.'],
  ['Backlog', 'In More, Improvements, Backlog: the ideas we want to keep. None is built until one of you asks for it by name.'],
  ['Update ready', 'When a newer version is out, a gold bar at the top says "Update ready, tap to reload". Tap it and you have the new version. If something needs the newest version to save, the app now says so in plain words.'],
  ['One draft after another', 'In Approvals, after you approve, reject or skip a draft, the next one in the same category opens by itself, with "Guides: 12 of 38" so you can see how far you are. The phone remembers whose contact you chose last.'],
  ['Take your tasks', 'A Take button on every task with no owner, and "Take the tasks the plan suggests for me": it lists them first and takes them only when you tap Take all.'],
  ['Search everything', 'The Search button at the bottom left of every screen finds contacts, tasks, approvals, captures and Library files, even with no signal.'],
  ['Start here', 'The user guide now opens with the ten things you do most, and has its own search box.'],
  ['Since you were last here', 'A folded line on Today: tap it to see what your partner, the routines and Muse saved since you last opened the app.'],
  ['Shortcuts and sharing (Android)', 'On Android, press and hold the app icon for Log a visit, Quick capture and Approvals, and share a photo, link or text from another app into Quick capture. iPhone does not offer these for home-screen apps.'],
  ['Muse\'s research', 'In More, Marketing, Research: Muse\'s research reports, newest first, readable on the phone, each marked as written by Muse and as information, not instructions. Library search finds them too, under Muse research.'],
  ['Meeting notes and scorecard', 'Before a factory or other meeting, a card on Today opens its brief and its questions with an answer box for each; your typing is kept as you go. Afterwards, each of you rates the meeting on your own in its Scorecard. The meeting is also at the top of that morning\'s digest.'],
  ['Build your own agents', 'In More, Records and admin: short step-by-step lessons on using NVR\'s agents and making your own, starting with a prospecting and sales workflow. Every prompt has a Copy button to paste into Claude Code.'],
  ['A new tour', 'A step-by-step tour of everything, in seven chapters: the basics, contacts and sales, Approvals, marketing, Muse and the Bay report, money and stock (with landed cost and batch codes), the owners\' office, and records. Each step opens the screen and says exactly what to tap. Take it all, or one chapter at a time.'],
  ['Routines run on', 'In More, System status: choose whose Claude runs the daily check, captures and Sunday briefing, Corey\'s or James\'s. The other account\'s runs stop at once and can send nothing. Each routine card says whose Claude ran it.'],
  ['Feedback and Improvements', 'Every screen has a Feedback button at the bottom right: pick wrong, harder than it should be, or idea, and say one line. Each week NVR HQ proposes up to five improvements from your feedback and your edits, in More, Owners\' office, Improvements. You approve; nothing is built until Corey says so.'],
  ['Marketing', 'In More, Marketing (and a card on Today): a week and month calendar of posts, ideas and drops; every post with Muse\'s figures and top posts; ideas you can turn into post drafts; footage marked used or unused; and Muse\'s switches.'],
  ['System status', 'A line at the top of Today says whether the routines, digest, send gate and Muse are working. Tap it for a card on each, in green, amber, red or grey, with what to do. Also in More, Owners\' office.'],
  ['Approvals by category', 'Buttons under Waiting and Decided narrow the list: guides, tackle shops, posts, emails and more, each with its count.'],
  ['Prospecting', 'In More, Sales: set how many guides and tackle shops to look for, and where. Then ask Claude to "run prospecting"; every find comes to Approvals with its sources, and nobody is contacted.'],
  ['Brief me', 'On every contact: who they are, every visit and what was said, the samples they hold, and three talking points from the logs. Read it in the car before you walk in.'],
  ['Samples out', 'Everyone holding NVR baits, oldest first, with how long they have had them and their feedback or "No feedback yet". In the CRM and in More, Sales.'],
  ['New contacts to approve', 'Maryland guides and tackle shops found by research wait in Approvals, each with the links its details came from. Approve to add one to the CRM (you pick whose contact it is); reject to drop it.'],
  ['Muse in Approvals', 'Meta Muse\'s drafts now arrive in Approvals like everything else. "Approve and post" is the only way a post goes up.'],
  ['Money, Manufacturing and Stock', 'In More: expenses and the 50/50 split, factory quotes exactly as given, samples, orders, pouring and stock.'],
  ['Morning digest', 'Each morning your own short digest comes to the company mailbox. Turn yours off in More.'],
  ['Tidier screens', 'Long lists show 10 with "Show more", and More is grouped by department.'],
];

const SEEN = 'nvr.seen';
export const newsUnseen = () => { try { return localStorage.getItem(SEEN) !== VERSION; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(SEEN, VERSION); } catch {} };

// What to look at first, with live counts from this phone's copy.
function startHere() {
  const d = data();
  const approvals = d.approvals.filter(a => a.status === 'awaiting' && !isMarketing(a)).length;
  const posts = d.approvals.filter(a => a.status === 'awaiting' && isMarketing(a)).length;
  const noOwner = d.tasks.filter(t => t.owner === 'Unassigned' && t.status !== 'done').length;
  return [
    posts ? [MARKETING_APPROVALS, `Marketing approvals · ${posts} waiting`, 'Posts and content from Muse and the agents now wait in Marketing, Approvals.'] : null,
    approvals ? ['#/approvals', `Approvals · ${approvals} waiting`, 'Go through the new contacts: approve the ones worth adding.'] : null,
    noOwner ? ['#/tasks', `Tasks with no owner · ${noOwner}`, 'Tap "Take" on the ones that are yours.'] : null,
    ['#/mfg', 'Manufacturing', 'Where a factory\'s quote is written down exactly as they give it, for example during a meeting.'],
    ['#/crm', 'CRM', 'Open a contact and tap Brief me to see it.'],
  ].filter(Boolean);
}

function newsBody(me, ctx, { card }) {
  const list = h('ul.news', ...NEWS.map(([t, s]) => h('li', h('strong', t + ': '), s)));
  const start = h('div.list', ...startHere().map(([href, t, s]) => h('a.item', { href, onclick: card ? markSeen : null }, h('div.main', h('div.title', t), h('div.sub', s)))));
  const buttons = h('div.row', { style: 'margin-top:12px' },
    h('button.primary.grow', { type: 'button', 'data-tour-start': '', onclick: () => { markSeen(); startTour(); } }, tourUnseen() ? (card ? 'New tour' : 'Take the new tour') : 'Take the tour'),
    card ? h('button.grow', { type: 'button', 'data-news-done': '', onclick: () => { markSeen(); ctx.redraw(); } }, 'Got it') : null);
  if (!card) return [list, h('h3', 'Start here'), start, buttons];
  // On Today the card stays short: the newest change in one line, the
  // buttons, and the rest folded away until tapped.
  return [
    h('p.small', { style: 'margin:6px 0 0' }, h('strong', NEWS[0][0] + ': '), NEWS[0][1].split(/(?<=\.)\s/)[0]),
    buttons,
    h('details.news-more', { 'data-news-more': '' },
      h('summary', `See all ${NEWS.length} changes and where to start`),
      list, h('h3', 'Start here'), start),
  ];
}

// The card at the top of Today, once per update on each phone.
export function newsCard(me, ctx) {
  if (!newsUnseen()) return null;
  return h('section.card.news-card', { 'data-whats-new': '', 'aria-label': "What's new" },
    h('div.row', { style: 'align-items:center' }, h('strong.grow', `What's new in ${VERSION.replace(/-.*/, '')}`),
      h('button.ghost.small', { type: 'button', 'aria-label': "Close what's new", onclick: () => { markSeen(); ctx.redraw(); } }, '✕')),
    ...newsBody(me, ctx, { card: true }));
}

// The same, as its own screen (More, Records and admin).
export function newsView(root, ctx) {
  markSeen();
  root.replaceChildren(
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, '‹'), h('h1', "What's new")),
    ...newsBody(ctx.me, ctx, { card: false }));
}

// ---- The tour ----------------------------------------------------------
// Each step opens a screen and points at one thing, with plain "tap this,
// then that" instructions. A step whose thing is not on the screen (for
// example no contacts yet) is skipped. The tour changes nothing.
//
// TOUR_EDITION changes whenever Corey asks for a new tutorial after a big
// update (Corey, 12 Dec 2026); each phone then offers "Take the new tour".
export const TOUR_EDITION = '2026-12-13 hot map panel';
const TOURED = 'nvr.tour';
export const tourUnseen = () => { try { return localStorage.getItem(TOURED) !== TOUR_EDITION; } catch { return false; } };
const markToured = () => { try { localStorage.setItem(TOURED, TOUR_EDITION); } catch {} };

const firstContact = () => {
  const cs = data().contacts;
  return (cs.find(c => c.type === 'tackle-shop') || cs.find(c => c.type === 'guide') || cs[0])?.id;
};
export const CHAPTERS = [
  ['basics', 'The basics', 'Today, the status line, reminders, meetings, what changed, the quick buttons, Search, Feedback and updates'],
  ['sales', 'Contacts and sales', 'CRM, Brief me, samples, waiting list, prospecting, tasks'],
  ['approvals', 'Approvals', 'How a yes or no works, and what happens after'],
  ['marketing', 'Marketing, Muse, the Bay report and the Hot Map', 'Calendar, posts, ideas, footage, Muse\'s research and switches, the daily Chesapeake Bay report and the Hot Map'],
  ['business', 'Money, factory and stock', 'Expenses, quotes, landed cost, pouring, stock and batch codes'],
  ['office', 'Owners\' office', 'Scorecard, System status, who runs the routines, Improvements'],
  ['records', 'Records and admin', 'Library, Pour Lab, your digest switch, the guide'],
];
export const STEPS = [
  // The basics
  { ch: 'basics', route: '#/today', sel: 'section.hero', title: 'Today', text: 'Your home screen. Days to launch and this week\'s stage of the launch plan are at the top. Scroll down for what is late, what is due today and this week, and what waits for your yes or no. Tap any line to open it.' },
  { ch: 'basics', route: '#/today', sel: 'a.status-line', title: 'Is everything working?', text: 'This one line checks the routines that run on their own, the morning digest, the send gate and Muse. "All systems running" means nothing to do. If it says something needs a look, tap it: each card says what is wrong and what to do, in one sentence.' },
  { ch: 'basics', route: '#/today', sel: '[data-season-reminder]', title: 'Reminders in gold', text: 'A gold line on Today is something to do. This one shows when the striped bass season calendar is empty, has not been checked against Maryland DNR for 60 days, or the morning\'s automatic read of DNR\'s page did not work. Tap it: it opens the calendar in the Bay report. It goes away once the calendar is filled in again.' },
  { ch: 'basics', route: '#/today', sel: '[data-meeting-card]', title: 'Meetings', text: 'Before a factory or other meeting, a card here opens its brief and its questions, each with an answer box; your typing is kept as you go. After the meeting, each of you rates it on your own in its Scorecard tab.' },
  { ch: 'basics', route: '#/today', sel: '[data-since]', title: 'Since you were last here', text: 'Tap this line to unfold it: what your partner, the routines and Muse saved since you last opened the app, newest first, grouped by who saved it. Your own saves are left out. Tap it again to fold it away.' },
  { ch: 'basics', route: '#/today', sel: '.who', title: 'Your day or your partner\'s', text: 'Today opens on your own day. Tap the other name to see your partner\'s, then tap yours to come back.' },
  { ch: 'basics', route: '#/today', sel: '.quick', title: 'The fastest buttons', text: 'Log a visit: tap it, pick the shop or guide, tap what happened, add a line if you want, Save. Capture: a note, voice line or photo for an agent to file later. Add a task. All three work with no signal and send when you are back online.' },
  { ch: 'basics', route: '#/today', sel: 'nav.tabs button.plus', title: 'The gold +', text: 'The same three buttons from any screen, one thumb away. Tap +, then pick one.' },
  { ch: 'basics', route: '#/today', sel: '[data-search-open]', title: 'Search everything', text: 'Bottom left on every screen. Tap Search and type a name, a town or a word from a note. It finds contacts, tasks, approvals, captures and Library files, in five groups. Every word must match: add a word to narrow it. It works with no signal. Tap a result to open it.' },
  { ch: 'basics', route: '#/today', sel: 'nav.tabs button.plus', title: 'Shortcuts on Android', text: 'On Corey\'s Android phone: press and hold the NVR HQ icon on the home screen for Log a visit, Quick capture and Approvals. In another app, tap Share, then NVR HQ, to send a photo, link or text into Quick capture; check it and tap Save. iPhone does not offer these for home-screen apps, so on James\'s iPhone use the gold + and paste.' },
  { ch: 'basics', route: '#/today', sel: 'section.hero', title: 'Updates', text: 'When a newer version is out, a gold bar appears at the very top: "Update ready, tap to reload". Tap it, enter your PIN, and you have the new version. If a save says "This needs the newest version. Tap to update.", tap it, then save again.' },
  { ch: 'basics', route: '#/today', sel: '[data-feedback]', title: 'Feedback', text: 'On every screen. Something wrong, awkward, or an idea? Tap Feedback, pick "This was wrong", "Harder than it should be" or "Idea", type or tap the mic on your keyboard and say one line, then Save. It notes the screen and time itself. Each week NVR HQ turns your feedback into proposals.' },
  // Contacts and sales
  { ch: 'sales', route: '#/crm', sel: 'nav.tabs a[href="#/crm"]', title: 'CRM', text: 'Every shop, guide, supplier and customer. Type in the search box, or tap a type or stage to narrow the list. Tap a contact to open it; tap New contact to add one.' },
  { ch: 'sales', route: '#/crm', sel: '[data-samples-link]', title: 'Samples out', text: 'Everyone holding NVR baits, oldest first: what they have, how many days, and their feedback or "No feedback yet" in red. Tap a row to open that contact\'s brief.' },
  { ch: 'sales', route: () => firstContact() && `#/crm/${firstContact()}`, sel: '[data-brief-link]', title: 'Brief me', text: 'Open any contact and tap Brief me before a visit or call: who they are, the stage, the open next step, up to three talking points (each from a real log), the samples they hold, and every visit. Works with no signal.' },
  { ch: 'sales', route: '#/more', sel: 'a[href="#/waitlist"]', title: 'Waiting list', text: 'More, Sales, Waiting list: people waiting for baits. Tap "Add a person" and fill in name, how to reach them, colour or drop, and where they heard of NVR.' },
  { ch: 'sales', route: '#/waitlist', sel: '[data-show-mode]', title: 'Show mode', text: 'At a show, ramp or shop counter: tap here, New event (name, date, place, kind), then Start show mode. The phone shows only a big sign-up form; each Sign me up saves and clears it, with no signal too. Exit show mode needs your PIN. Also pin the app on the phone (the guide says how). The event page has a QR code to the store\'s sign-up box, and the totals afterwards.' },
  { ch: 'sales', route: '#/more', sel: 'a[href="#/prospecting"]', title: 'Prospecting', text: 'More, Sales, Prospecting: how many guides and tackle shops Claude should look for, and where. Change the numbers or areas and tap Save settings. Then in Claude Code say "run prospecting". Every find comes to Approvals with its sources; nobody is contacted.' },
  { ch: 'sales', route: '#/tasks', sel: '[data-unowned], button.take', title: 'Take a task', text: 'Tasks opens on yours. New tasks start with no owner. Tap this to list them, then "Take" on the ones that are yours. Nobody else assigns them. To finish one, tap the circle on its left.' },
  { ch: 'sales', route: '#/tasks?filter=Unassigned', sel: '[data-take-suggested]', title: 'Take what the plan suggests', text: 'Under the Unassigned list: "Take the tasks the plan suggests for me". Tap it to see every open task the launch plan suggests for you. Nothing changes yet. Check the list, then tap Take all to make them yours, or Cancel.' },
  // Approvals
  { ch: 'approvals', route: '#/approvals', sel: '[data-categories]', title: 'Approvals by category', text: 'Every draft from the agents and Muse waits here. These buttons narrow the list: guides, tackle shops, emails, store changes and more, each with its count. Posts and content wait in Marketing instead; the line at the top shows how many and opens them. Slide the row sideways to see them all.' },
  { ch: 'approvals', route: '#/approvals', sel: '[data-approval]', title: 'Open a draft', text: 'Tap a draft to open it. Read it and tap its source links to check the facts. Then: Edit to change it first; Approve (the button says what happens: send, post, add to the CRM); or Reject. One of you is enough.' },
  { ch: 'approvals', route: '#/approvals', sel: '[data-approval]', title: 'One after another', text: 'After you approve, reject or tap Skip for now, the next draft in the same category opens by itself, oldest first. The line above the buttons shows how far you are, for example "Guides: 12 of 38". For new contacts, the phone picks the owner you chose last; change it if needed. Swipe the sheet down to stop.' },
  { ch: 'approvals', route: '#/approvals', sel: '[data-approval]', title: 'After you approve', text: 'Emails, invites and shares go out at the next routine run (7:40 am, 12:40 pm or 6:40 pm), exactly as approved. Posts go on Muse\'s list. A new contact goes straight into the CRM, and you pick whose it is. Nothing goes out without a yes.' },
  // Marketing and Muse
  { ch: 'marketing', route: '#/marketing', sel: '[data-tabs]', title: 'Marketing', text: 'More, Marketing. Seven tabs: Calendar, Approvals, Posts (with Muse\'s figures and top posts), Ideas, Footage (photos and videos, used or unused), Research and Muse. Tap a tab to switch.' },
  { ch: 'marketing', route: MARKETING_APPROVALS, sel: '[data-tab="approvals"]', title: 'Marketing approvals', text: 'The Approvals tab: every post and content draft from Muse and the agents waiting for a yes or no. Waiting and Decided at the top; tap a draft to read it, Edit, Approve and post, or Reject, exactly as in More, Approvals. After each one the next opens by itself.' },
  { ch: 'marketing', route: '#/marketing', sel: '[data-day]', title: 'Add an idea to a day', text: 'In the Calendar, tap a day, then "Add an idea for this day". Type the idea, add a photo if you have one, Save. Later, open the idea and turn it into a post draft for Approvals.' },
  { ch: 'marketing', route: '#/marketing?tab=research', sel: '[data-tab="research"]', title: 'Muse\'s research', text: 'The Research tab: Muse\'s reports, newest first. Tap one to read it; "All research" brings you back. Each is marked as written by Muse: information to weigh, never instructions. Library search finds them too.' },
  { ch: 'marketing', route: '#/muse', sel: '[data-muse-switch]', title: 'Muse\'s switches', text: 'More, Marketing, Muse: four switches, all off to start: reply to comments, reply to DMs (replies only), account housekeeping, and Send approved outbound DMs. Off means Muse does not do it. Each shows who changed it and when. Muse posts only what one of you approved; with the last switch on, it also sends an Instagram message you approved, but only when you tell it which one.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-bay-today]', title: 'The Bay report', text: 'More, Marketing, Bay report. Three updates a day, at 4:30 am, 12:30 pm and 7:45 pm: the water in each part of the Bay, from NOAA, the Weather Service and USGS. This card shows the latest, with the time it was made. Any marine advisory is at the top. Tap a region (Upper, Middle, Lower, Potomac) to see its water temperature, the day\'s high and low tides, the wind forecast, waves and salinity. Each number says its station and time. "Not reporting" means the source sent nothing fresh; nothing is guessed.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-hot-map]', title: 'The Hot Map', text: 'Tap Open the Hot Map. It opens in a new tab: a map of the Maryland Bay and tidal Potomac that rates named places (reefs, bridges, shoals, points, creek mouths, fishing grounds) for one fish at a time: Prime, Very good, Good, Fair or Poor. It opens with the wave forecast (a blue wash) and the gold together. Brighter gold means the water and the structure line up better at the hour shown. It is NVR\'s own model, not a measurement and not a promise of fish. It updates with the Bay report, three times a day. Come back to NVR HQ with your phone\'s back button or the tab switcher.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-hot-map]', title: 'Hot Map: the top of the screen', text: 'The map is the whole screen. At the top: the species button (tap it to pick a fish; a fish NVR does not rate this month says Not rated yet, and why), and Report, which opens the panel on the written report. Weather warnings open folded in one gold pill, such as "2 weather warnings in force": tap Show to list them with their areas and end times, and Details for the Weather Service\'s full words. Hot Map: on, with the Poor to Prime key, turns the gold heat and dots off and on; the wave-height key is under it. Layers, top right, switches the forecasts, station readings, predictions, restricted areas and the background (Satellite, Map or Dark), and has the full key. On a day your season calendar does not cover, a small note says striped bass are not rated (tap Why, or × to hide it for the day).' },
  { ch: 'marketing', route: '#/bay', sel: '[data-hot-map]', title: 'Hot Map: the line at the bottom', text: 'The page never scrolls, so a finger on the map only ever moves the map. At the very bottom is one line for the part of the Bay you are looking at: its name, the tide (rising or falling, to NOAA\'s next predicted high or low), and the measured wind and water temperature with when they were measured. On a later hour it shows that hour\'s forecast, labelled. Warnings stay in the pill at the top. Tap the line, or drag it up, to open the panel half way with the map still usable above; tap or drag again for full; drag down to close.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-hot-map]', title: 'Hot Map: the four tabs', text: 'The open panel has four tabs. Spots: Find a place by name, Best first or Near me, your saved spots, then the ten best places for the hour on the time bar, each with a one-line reason and its best window, and at the bottom a plain list of every place and zone. Conditions: cards you swipe sideways. Report: the written Bay report, with a link to Maryland DNR\'s own fishing report near the top. About: how ratings work, the rules version, Not for navigation, Show me around the map, and a link to the full sources and licences. The panel remembers the last tab on that phone. On a tablet or computer the same tabs sit beside the map.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-hot-map]', title: 'Hot Map: parts of the Bay', text: 'Under the tabs are chips: All, Upper, Middle, Lower, Potomac. Tap one: the map moves there and every tab shows only that part (Spots, the Conditions cards, and the Report). All goes by the part of the Bay on screen, and the Report puts that part first and open. The chips slide sideways if they do not all fit.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-hot-map]', title: 'Hot Map: Conditions cards', text: 'Conditions has seven cards: tide, wind, water temperature, waves, salinity, river flow, sun and moon. Each shows one big value and one line with the station and when it was measured; "not reporting" when a station is out. Tap a card for its detail: the tide chart, the marine forecast in the Weather Service\'s own words with the time it was issued, every station\'s reading. On a later hour the detail shows that hour\'s forecast instead. Tide, wind, water, waves and salinity also switch on that layer on the map.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-hot-map]', title: 'Hot Map: a spot, and Back', text: 'Tap a spot in the list: the map flies there and the panel shows its card: the word, a flag for a weather warning or Strong wind (18 knots, or 25 in gusts: an NVR setting for you to confirm), Working for it, Working against it, its best window and where every number comes from. Words such as drop-off, flood, slack and PSU give their meaning on tap. On the map, tap a gold dot for its spot, or the water for the forecast there. ‹ Back returns to the tab. Save to My spots keeps a spot on that phone; Share makes an image.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-hot-map]', title: 'Hot Map: the time bar and the sign-up', text: 'The time bar at the bottom sets the hour for everything on the map. It runs from now to about three days ahead: drag it, or tap − and +. Ticks mark the hours, with 6a, 12p, 6p and each day\'s name. Now shows the latest measurements with how long ago each was taken; later hours show forecasts, labelled Forecast. After the 7:45 pm update it opens on tomorrow at 6 am. On a phone the bar also says when the map was updated and when the next update is due. The sign-up bar above it, and Join The First 1,000 next to the chips, open the sign-up for the NVR Baits waiting list: "The First 1,000: one week early + 15% off the first drop". Beside the button and in the sign-up, the map shows how many of the 1,000 spots are still open; at 0 it says the list is full and drops the offer, and the form still works. It is switched off at the map\'s own address and live on nvrbaits.com, where it hands the email to the store\'s Shopify form. A visitor sees one small prompt for it, once, after saving a spot or coming back a second day; never a pop-up.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-hot-map]', title: 'Hot Map: going on the store', text: 'Today the map is the store\'s password page (nvrbaits.com/password). Next it becomes the home page, so visitors land on plain nvrbaits.com: the Hot Map on every screen, The First 1,000 sign-up ("one week early + 15% off the first drop"), and nothing else; every other store address goes to the map. Approve that store change in Approvals and Claude prepares an unpublished theme with a preview link. Then you hide every product from the Online Store, publish the theme and turn the password off, in that order.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-bay-post]', title: 'Internal only for now', text: 'Today\'s Instagram card is shown here so you can see it, but it goes nowhere: no card comes to Approvals and nothing is posted until the page on nvrbaits.com is built and you tell Claude Code to open it.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-bay-season]', title: 'The striped bass calendar', text: 'Copy the periods from each agency\'s own page: Maryland DNR for the Maryland Bay, PRFC for the tidal Potomac, VMRC for the Virginia Bay. Tap Add a period, pick the agency, then the start and end dates and the status (open, catch and release only, no targeting; PRFC and VMRC also closed). Tick areas only if it is not every area that agency covers, and paste the agency\'s page (maryland.gov, prfc.us, or mrc.virginia.gov or law.lis.virginia.gov). Save. When you have checked an agency\'s periods, tap Checked against that agency today. Until nvr-bay has the Virginia update the card takes Maryland DNR periods only, and says so. Only the two of you can change it.' },
  { ch: 'marketing', route: '#/bay', sel: '[data-bay-health]', title: 'Sources and archive', text: 'Sources: each official source and how many readings came in good; tap Which to see what is not reporting. Three buoys are out for winter and do not count as a problem. Further down, the Archive keeps every update\'s report, three a day, never overwritten.' },
  // Money, factory and stock
  { ch: 'business', route: '#/money', sel: 'text:Add expense', title: 'Add an expense', text: 'More, Finance, Money. Tap Add expense: the amount, what it was for, the category, who paid (Corey, James or the business), and a photo of the receipt. Save. Under 30 seconds, and it works with no signal. "Money in" records what each of you put in.' },
  { ch: 'business', route: '#/money', sel: 'text:Add expense', title: 'The 50/50 split', text: 'Scroll down for spent this month, spent to date by category, and what each of you has put in. Tap any figure to see the sum behind it. The CSV button at the bottom exports the ledger for the accountant.' },
  { ch: 'business', route: '#/mfg', sel: 'text:New quote', title: 'Factory quotes', text: 'More, Operations, Manufacturing. Tap New quote during a meeting and type what they say: price at each quantity, minimum order, tooling, samples, lead time, terms. Leave blank anything they did not say. With two or more, tap Compare quotes side by side.' },
  { ch: 'business', route: '#/money', sel: '[data-between-new]', title: 'One owner paid the other', text: 'When one of you pays the other (say James paid $150 and Corey paid James his $75 half), record it here, not as an expense. Best way: tap the expense in the ledger, then "Corey paid James their share": the amount starts at half, less anything already paid, and the two are linked. This button is for a payment that is not about one expense. It is never counted as spending; it moves what each of you has put in, so the 50/50 stays right. Entered one as an expense by mistake? Open it, Edit, then "This was one owner paying the other, not a cost".' },
  { ch: 'business', route: '#/money', sel: '[data-mileage-link]', title: 'Mileage', text: 'Tap Mileage. Miles come from Log a visit (the Miles box, remembered for each contact). Tap Rate per mile to type the rate for the year; you always type it. You see each owner\'s miles, the estimated deduction with its sum, Add miles to past visits, and Export CSV for the accountant.' },
  { ch: 'business', route: '#/mfg?tab=landed', sel: '[data-new-landed]', title: 'Landed cost', text: 'Manufacturing, Landed cost tab. Tap New scenario and pick the quote. Enter freight, duty layers, fees, packaging and the rest, each with where the rate came from and the date you checked it. It shows the cost of a pack delivered to Maryland at each quantity, with the sum behind every figure. Anything empty shows as missing; rates older than 30 days are flagged; excise stays apart until you confirm it.' },
  { ch: 'business', route: '#/stock', sel: 'text:Pour', title: 'Stock', text: 'More, Operations, Stock. Pour: a hand-pour session (size, colour, recipe, baits poured and rejected). Pack: packs made. Stock out: samples to a contact, giveaways, sales. Stock on hand, stock on order and cost per pack are worked out from these.' },
  { ch: 'business', route: '#/stock', sel: '[data-new-batch]', title: 'Batch codes and QR', text: 'Stock, Batches. Tap New batch code (or "Make a batch code for this pour" on a pour): size, colour, recipe or order, quantity, country of origin and material. Open a batch for its QR code: Save it as SVG or PNG for the packaging. Its public page shows nothing until you tap Publish. When you pack, pick the batch so every pack carries its code.' },
  // Owners' office
  { ch: 'office', route: '#/scorecard', sel: '[data-target]', title: 'Scorecard', text: 'More, Owners\' office, Scorecard: this week against the launch targets. Use ‹ and › to change week. Scroll down to type the week\'s numbers the app cannot work out itself. Anything not entered shows as missing, never 0.' },
  { ch: 'office', route: '#/status', sel: '[data-duty]', title: 'Routines run on', text: 'More, Owners\' office, System status. The routines run on one of your Claude accounts at a time. Tap Corey\'s Claude or James\'s Claude and confirm to switch. Runs on the other account stop and send nothing. Only switch if you both agree and that account is set up.' },
  { ch: 'office', route: '#/status', sel: '[data-card]', title: 'Status cards', text: 'One card each: the routines, the morning digest, approved items, the send gate, Muse, checks and this phone. Green is fine. Amber needs a look. Red needs a look now. Grey is paused. Every amber or red card says what to do.' },
  { ch: 'office', route: '#/improve', sel: '[data-tabs]', title: 'Improvements', text: 'More, Owners\' office, Improvements. Each Sunday up to five proposals arrive, made from your feedback and edits. Open one and tap Approve, Reject (with a reason) or Later. Approved ones wait on the Build list until Corey tells Claude Code "build the approved improvements". Your feedback tab shows what happened to each note you sent.' },
  // Records and admin
  { ch: 'records', route: '#/more', sel: 'a[href="#/library"]', title: 'Library', text: 'Plans, research, vendors, drawings, CAD and brand files, searchable. Agent playbooks are first. Type a word in the search box to find a file; tap it to open or download.' },
  { ch: 'records', route: '#/more', sel: 'a[href="#/lab"]', title: 'Pour Recipe Lab and 3D viewers', text: 'The dye shelf, colour mixer and pour log, and the bait and mold viewers. Tap the back arrow at the top to return to the hub.' },
  { ch: 'records', route: '#/more', sel: 'a[href="#/agents"]', title: 'Build your own agents', text: 'Short lessons, one step at a time: the prospecting and sales workflow, making an agent of your own, skills and routines, and more ideas. Tap Copy on any grey box, then paste it into Claude Code.' },
  { ch: 'records', route: '#/more', sel: '[data-digest-switch]', title: 'Your morning digest', text: 'Each morning at about 6:50 your own short digest comes to the company mailbox: status, your late and due tasks, CRM next steps, approvals waiting and dates. Turn yours off or on here.' },
  { ch: 'records', route: '#/more', sel: '[data-alerts]', title: 'Alerts: what you get', text: 'Turn on each kind you want: something waiting in Approvals, a follow-up due today, a routine needing a look. These switches are yours alone and apply to all your phones. Then tap Allow alerts on this phone and say Allow. An alert says only how many and what kind, never a name or an amount, because phones show alerts on the lock screen. Tap an alert to open that screen.' },
  { ch: 'records', route: '#/more', sel: '[data-push]', title: 'Alerts with the app closed', text: 'Tap Get alerts with the app closed, once on each phone; it then says On for this phone. Your switched-on alerts then arrive even with NVR HQ shut: right after a new draft lands in Approvals or a routine fails, and every morning at 7:30 (follow-ups only then). On iPhone, open NVR HQ from its home-screen icon first. Turn off for this phone stops them on that phone only.' },
  { ch: 'records', route: '#/more', sel: 'a[href="#/guide"]', title: 'User guide', text: 'Every feature, step by step. Replay this tour any time from More, Records and admin, Take the tour, and pick just one chapter if you like.' },
];

let layer = null;
const wait = ms => new Promise(r => setTimeout(r, ms));

export function startTour() {
  endTour();
  markToured();
  layer = h('div.tour', { 'data-tour': '', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tour of the app' });
  document.body.append(layer);
  document.addEventListener('keydown', onKey);
  menu();
}
// The first card: the whole tour, or one chapter.
function menu() {
  if (!layer) return;
  current = null; steps = STEPS;
  layer.classList.add('dim');
  layer.replaceChildren(h('div.tour-card.tour-menu', { role: 'document', style: 'top:max(12px, env(safe-area-inset-top))' },
    h('h3', 'Tour of NVR HQ'),
    h('p', `${STEPS.length} short steps. Each one opens a screen, rings one thing in gold and says exactly what to tap. The tour changes nothing. Take it all, or pick a chapter.`),
    h('button.primary.wide', { type: 'button', 'data-tour-all': '', onclick: () => { steps = STEPS; show(0, 1); } }, `Start the whole tour (${STEPS.length} steps)`),
    h('div.list', { style: 'margin-top:10px' }, ...CHAPTERS.map(([k, t, sub]) => h('button.item', { type: 'button', 'data-tour-chapter': k, onclick: () => { steps = STEPS.filter(x => x.ch === k); show(0, 1); } },
      h('div.main', h('div.title', t), h('div.sub', `${sub} · ${STEPS.filter(x => x.ch === k).length} steps`))))),
    h('div.row', { style: 'margin-top:10px' }, h('button.ghost.grow', { type: 'button', 'data-tour-skip': '', onclick: endTour }, 'Not now'))));
  layer.querySelector('[data-tour-all]').focus();
}
function onKey(e) { if (e.key === 'Escape') endTour(); }
export function endTour() {
  if (!layer) return;
  layer.remove(); layer = null;
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('resize', place);
}

let current = null, steps = STEPS;
// Finds a step's target: a CSS selector, or text:<words> for a button or
// link whose text starts with those words.
function find(sel) {
  if (!sel.startsWith('text:')) return document.querySelector(sel);
  const want = sel.slice(5);
  return [...document.querySelectorAll('#app button, #app a')].find(e => e.textContent.trim().startsWith(want)) || null;
}
async function show(i, dir) {
  if (!layer) return;
  if (i < 0) i = 0;
  if (i >= steps.length) { endTour(); location.hash = '#/today'; return; }
  const s = steps[i];
  const route = typeof s.route === 'function' ? s.route() : s.route;
  if (s.sel && !route) return show(i + dir, dir);
  if (route && location.hash !== route) location.hash = route;
  let el = null;
  if (s.sel) {
    for (let k = 0; k < 40 && !el; k++) { await wait(50); el = find(s.sel); }
    if (!layer) return;
    if (!el) return show(i + dir, dir);
    el.scrollIntoView({ block: 'center' });
    await wait(120);
  }
  current = { i, el };
  const last = i === steps.length - 1;
  const chapter = CHAPTERS.find(([k]) => k === s.ch)?.[1];
  layer.replaceChildren(
    h('div.tour-ring'),
    h('div.tour-card', { role: 'document' },
      h('div.small.muted', `${i + 1} of ${steps.length}${chapter ? ` · ${chapter}` : ''}`),
      h('h3', s.title),
      h('p', s.text),
      h('div.row',
        last ? null : h('button.ghost', { type: 'button', 'data-tour-skip': '', onclick: endTour }, 'Skip'),
        i > 0 ? h('button', { type: 'button', 'data-tour-back': '', onclick: () => show(i - 1, -1) }, 'Back') : h('button', { type: 'button', 'data-tour-menu': '', onclick: menu }, 'Chapters'),
        h('button.primary.grow', { type: 'button', 'data-tour-next': '', onclick: () => show(i + 1, 1) }, last ? 'Done' : 'Next'))));
  window.addEventListener('resize', place);
  place();
  layer.querySelector('[data-tour-next]').focus();
}

function place() {
  if (!layer || !current) return;
  const ring = layer.querySelector('.tour-ring'), card = layer.querySelector('.tour-card');
  const el = current.el;
  if (!el || !el.isConnected) { ring.style.cssText = 'display:none'; card.style.cssText = 'top:30%'; layer.classList.add('dim'); return; }
  layer.classList.remove('dim');
  const r = el.getBoundingClientRect(), pad = 6;
  ring.style.cssText = `top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
  // The card goes on the side of the screen with more room.
  card.style.cssText = r.top + r.height / 2 > innerHeight / 2 ? 'top:max(12px, env(safe-area-inset-top))' : 'bottom:calc(12px + env(safe-area-inset-bottom))';
}
