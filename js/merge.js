// Field-by-field three-way combine, used when two saves of the same record
// cross. A field changed only on one side takes that side's value; a field
// changed on both sides to different values is a clash for an owner to settle.
const STAMP_FIELDS = new Set(['updated_by', 'updated_at']);

export function merge(base, mine, theirs) {
  const keys = new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)]);
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const merged = {}, clashes = [];
  for (const k of keys) {
    const iChanged = !same(mine[k], base[k]);
    const theyChanged = !same(theirs[k], base[k]);
    if (STAMP_FIELDS.has(k)) { merged[k] = mine[k]; continue; }
    if (iChanged && theyChanged && !same(mine[k], theirs[k])) { clashes.push({ field: k, mine: mine[k], theirs: theirs[k] }); merged[k] = mine[k]; }
    else merged[k] = iChanged ? mine[k] : theirs[k];
  }
  for (const k of Object.keys(merged)) if (merged[k] === undefined) delete merged[k];
  return { merged, clashes };
}

