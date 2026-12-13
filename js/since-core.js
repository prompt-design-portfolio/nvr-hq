// "Since you were last here" (Corey, 13 Dec 2026): what the other owner, the
// routines and Muse saved since this phone last opened the app, read from
// the save history (the repository's commits). Plain functions for tests.

// Who made a save, from its commit: an owner's save from the app ends
// "(Corey, NVR HQ)"; Muse's start "Muse:"; the routines and agents commit as
// Claude. Anything else is left out.
export function whoSaved(c) {
  const msg = String(c.commit?.message || c.message || '').split('\n')[0];
  const name = c.commit?.author?.name || c.author_name || '';
  const m = /\((Corey|James), NVR HQ\)\s*$/.exec(msg);
  if (m) return m[1];
  if (/^Muse:/i.test(msg)) return 'Muse';
  if (name === 'Claude') return 'Routines and agents';
  return null;
}
const what = c => String(c.commit?.message || c.message || '').split('\n')[0].replace(/\s*\((Corey|James), NVR HQ\)\s*$/, '').replace(/^Muse:\s*/i, '');
const at = c => c.commit?.author?.date || c.at || '';

// The other owner's, the routines' and Muse's saves, newest first, grouped by
// who, each group with its count. This owner's own saves are left out.
export function sinceGroups(commits, me) {
  const groups = new Map();
  for (const c of [...(commits || [])].sort((a, b) => at(b).localeCompare(at(a)))) {
    const who = whoSaved(c);
    if (!who || who === me) continue;
    if (!groups.has(who)) groups.set(who, []);
    groups.get(who).push({ what: what(c), at: at(c) });
  }
  const order = ['Corey', 'James', 'Routines and agents', 'Muse'];
  return [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([who, items]) => ({ who, items }));
}
