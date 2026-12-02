// Delivery findings are cleared only on positive evidence. When the pull requests of a work item
// could not be read (background run, no repository access, graph error), its finding stays as it was.
export function isProtected(detail, protect) {
  if (!protect || typeof protect.has !== 'function') return false;
  let d = detail;
  if (typeof d === 'string') {
    try { d = JSON.parse(d); } catch (e) { return false; }
  }
  if (!d || d.kind !== 'delivery') return false;
  return protect.has(d.issueKey);
}
