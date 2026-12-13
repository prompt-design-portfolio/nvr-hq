// Alerts (owners, 13 Dec 2026): what each owner is told on the phone. Only
// a count and a type ever goes in an alert: never a name, an amount, a
// subject or a contact detail, because a phone shows alerts on its lock
// screen. Each owner chooses the types in More; all are off until chosen.

export const ALERT_TYPES = {
  approvals: { field: 'alert_approvals', label: 'Something waiting in Approvals', route: '#/approvals' },
  followups: { field: 'alert_followups', label: 'A follow-up due today (or late)', route: '#/crm' },
  routines: { field: 'alert_routines', label: 'A routine needs a look', route: '#/status' },
};

export const alertOn = (settings, type) => settings?.[ALERT_TYPES[type].field] === 'on';

// Follow-ups that are this owner's and due today or earlier.
export function followupsDue(contacts = [], me, today) {
  return contacts.filter(c => c.nextOwner === me && c.nextDate && c.nextDate <= today).length;
}

// Routines whose card on System status is red (failed, or missed twice).
export function routinesNeedingLook(status) {
  return (status?.cards || []).filter(c => String(c.id).startsWith('routine:') && c.colour === 'red').length;
}

export function alertText(type, n) {
  if (type === 'approvals') return `NVR HQ: ${n} waiting in Approvals`;
  if (type === 'followups') return `NVR HQ: ${n} follow-up${n === 1 ? '' : 's'} due today`;
  if (type === 'routines') return n === 1 ? 'NVR HQ: a routine needs a look' : `NVR HQ: ${n} routines need a look`;
  return 'NVR HQ';
}

// The alerts to show now: each switched-on type with something in it, and
// only when its count has gone up since the last alert of that type today.
export function alertsToShow(counts, settings, last = {}, today) {
  const out = [];
  for (const type of Object.keys(ALERT_TYPES)) {
    const n = Number(counts[type] || 0);
    if (!alertOn(settings, type) || n <= 0) continue;
    const prev = last[type] && last[type].day === today ? last[type].count : 0;
    if (n > prev) out.push({ type, count: n, text: alertText(type, n), route: ALERT_TYPES[type].route });
  }
  return out;
}
