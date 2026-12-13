// Alerts on this phone (owners, 13 Dec 2026). Shown by the phone when NVR HQ
// is open or has just been used: there is no server to send one while the
// app is closed (see the user guide). The text is a count and a type only.
import { data } from './store.js';
import { awaitingFor } from './views/approvals.js';
import { systemStatus } from './status-core.js';
import { alertsToShow, followupsDue, routinesNeedingLook } from './alerts-core.js';
import { today } from './util.js';

const LAST = 'nvr.alerted';
export const alertsSupported = () => typeof Notification !== 'undefined' && 'serviceWorker' in navigator;
export const alertsAllowed = () => alertsSupported() && Notification.permission === 'granted';

export function countsFor(me) {
  const d = data();
  return {
    approvals: awaitingFor(me).length,
    followups: followupsDue(d.contacts, me, today()),
    routines: routinesNeedingLook(systemStatus({ ...d, system: d.system || {} }, { now: Date.now() })),
  };
}

let timer = null;
// Called after each sync; waits a moment so a burst of changes gives one alert.
export function checkAlerts(me) {
  if (!alertsAllowed()) return;
  // Not while a visitor holds the phone in show mode.
  if (localStorage.getItem('nvr.show')) return;
  clearTimeout(timer);
  timer = setTimeout(() => showAlerts(me).catch(() => {}), 1500);
}

async function showAlerts(me) {
  const settings = data().settings.find(r => r.path === `data/settings/${String(me).toLowerCase()}.md`);
  let last = {};
  try { last = JSON.parse(localStorage.getItem(LAST)) || {}; } catch {}
  const day = today();
  const list = alertsToShow(countsFor(me), settings, last, day);
  if (!list.length) return;
  const reg = await navigator.serviceWorker.ready;
  for (const a of list) {
    await reg.showNotification(a.text, { tag: `nvr-${a.type}`, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { route: a.route } });
    last[a.type] = { day, count: a.count };
  }
  localStorage.setItem(LAST, JSON.stringify(last));
}
