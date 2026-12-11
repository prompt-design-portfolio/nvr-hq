// The user guide, read from the private brain (docs/guides/user-guide.md), so
// it stays private and any update to the guide shows here without
// republishing the app. The phone keeps a copy for use with no signal.
import { h, fill, icon, niceDate } from '../util.js';
import { readDoc } from '../store.js';
import { renderMarkdown } from '../markdown.js';

export const GUIDE = 'docs/guides/user-guide.md';

export function guideView(root) {
  const status = h('p.small.muted', 'Loading the guide…');
  const body = h('div.doc');
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'User guide')),
    status, body);
  readDoc(GUIDE).then(({ text, fresh, at }) => {
    // The guide's own title repeats the screen's; leave it out.
    body.replaceChildren(...renderMarkdown(text.replace(/^# .*\n/, '')));
    status.textContent = fresh ? '' : `No signal: showing the copy saved on this phone${at ? ` (${niceDate(at)} ${at.slice(11, 16)})` : ''}.`;
    if (fresh) status.remove();
  }).catch(e => {
    status.textContent = `The guide could not be loaded: ${e.message}. Try again with signal.`;
  });
}
