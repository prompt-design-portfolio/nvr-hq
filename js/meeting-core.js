// Meeting questions and answers as plain markdown (Corey, 12 Dec 2026).
// Kept apart from the screen so the tools and tests can use it too. Public:
// no questions or answers live here.
// "## Group" then "1. Question" or "- Question" lines.
export function parseQuestions(body) {
  const groups = [];
  let g = null, n = 0;
  for (const line of String(body || '').split('\n')) {
    const head = line.match(/^##\s+(.+?)\s*$/);
    if (head) { g = { title: head[1], qs: [] }; groups.push(g); continue; }
    const q = line.match(/^\s*(?:\d+[.)]|[-*])\s+(.+?)\s*$/);
    if (q && g) g.qs.push({ n: ++n, text: q[1].replace(/\*\*/g, '') });
  }
  return groups;
}

// Answers as written in notes-<owner>.md: "### Q<n>. <question>" then the answer.
export function parseAnswers(body) {
  const out = {};
  const parts = String(body || '').split(/^### /m).slice(1);
  for (const p of parts) {
    const m = p.match(/^Q(\d+)\.[^\n]*\n([\s\S]*)$/) || p.match(/^(Other notes)[^\n]*\n([\s\S]*)$/);
    if (m) out[m[1] === 'Other notes' ? 'other' : Number(m[1])] = m[2].split(/^## /m)[0].replace(/^\n+|\s+$/g, '');
  }
  return out;
}

export function answersBody(groups, ans) {
  const lines = [];
  for (const g of groups) {
    const qs = g.qs.filter(q => (ans[q.n] || '').trim());
    if (!qs.length) continue;
    lines.push(`## ${g.title}`, '');
    for (const q of qs) lines.push(`### Q${q.n}. ${q.text}`, '', ans[q.n].trim(), '');
  }
  if ((ans.other || '').trim()) lines.push('### Other notes', '', ans.other.trim(), '');
  return lines.join('\n').trim();
}
