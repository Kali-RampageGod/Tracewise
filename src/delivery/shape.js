// Delivery evidence from the Teamwork Graph: pull requests linked to Jira work items. Pure, no Forge.
export const MAX_ITEMS = 40;   // done work items checked per run
export const BATCH = 10;       // work items per graph request
const PAGE = 25;               // pull requests read per work item

const CLOUD_ID = /^[0-9a-fA-F-]{36}$/;
const ISSUE_ID = /^\d{1,12}$/;
const KNOWN = ['OPEN', 'DRAFT', 'MERGED', 'DECLINED'];

// The id goes into the query text, so it is built only from checked parts.
export function issueAri(cloudId, issueId) {
  if (!CLOUD_ID.test(String(cloudId || '')) || !ISSUE_ID.test(String(issueId || ''))) return null;
  return `ari:cloud:jira:${cloudId}:issue/${issueId}`;
}

// items: [{ key, ari }]. One aliased field per work item.
export function buildQuery(items) {
  const fields = items.map((it, i) =>
    `a${i}: jiraWorkItemLinkedExternalPullRequests(id: "${it.ari}", first: ${PAGE}) {` +
    ' edges { node { __typename ... on ExternalPullRequest { status } } } pageInfo { hasNextPage } }');
  return `query tracewise_delivery { ${fields.join(' ')} }`;
}

export const normalizeStatus = (s) => {
  const v = String(s || '').toUpperCase();
  return KNOWN.includes(v) ? v : 'UNKNOWN';
};

// Reads one graph answer. byKey holds work items with at least one pull request whose state we can tell.
// unknown lists the work items we could not judge (no answer, unreadable state, or more pull requests than we read).
export function parseBatch(body, items) {
  const byKey = {};
  const unknown = [];
  const reasons = {}; // why a work item could not be judged, shown on the gate row
  const data = body && body.data;
  if (!data || typeof data !== 'object') {
    const err = body && Array.isArray(body.errors) && body.errors[0];
    return { byKey, unknown: items.map((i) => i.key), reasons, error: String((err && err.message) || 'no data').slice(0, 200) };
  }
  // A field-level error names its alias in the path; keep the message so the gate row can show it.
  const errorFor = {};
  for (const e of Array.isArray(body.errors) ? body.errors : []) {
    const alias = e && Array.isArray(e.path) ? e.path[0] : null;
    if (alias && !errorFor[alias]) errorFor[alias] = String((e && e.message) || '').replace(/[\r\n]+/g, ' ').slice(0, 140);
  }
  items.forEach((it, i) => {
    const conn = data[`a${i}`];
    if (!conn || !Array.isArray(conn.edges)) {
      unknown.push(it.key);
      reasons[it.key] = `the graph gave no answer for it${errorFor[`a${i}`] ? ` (${errorFor[`a${i}`]})` : ''}`;
      return;
    }
    if (conn.edges.length === 0) return; // answered, nothing linked
    const c = { open: 0, draft: 0, merged: 0, declined: 0, unreadable: 0 };
    const raw = [];
    for (const e of conn.edges) {
      const value = e && e.node && e.node.status;
      const st = normalizeStatus(value);
      if (st === 'UNKNOWN') {
        c.unreadable++;
        const shown = value == null ? 'no state' : String(value).replace(/[^A-Za-z0-9_ -]/g, '').slice(0, 20);
        if (!raw.includes(shown) && raw.length < 3) raw.push(shown);
      } else c[st.toLowerCase()]++;
    }
    const known = c.open + c.draft + c.merged + c.declined;
    const more = !!(conn.pageInfo && conn.pageInfo.hasNextPage);
    const unmerged = c.open + c.draft > 0;
    // Nothing readable, or more pull requests than we read and none is open: we cannot say.
    if (known === 0) { unknown.push(it.key); reasons[it.key] = `its pull request state is not one we know (${raw.join(', ') || 'none'})`; return; }
    if (more && !unmerged) { unknown.push(it.key); reasons[it.key] = `it has more than ${PAGE} pull requests`; return; }
    byKey[it.key] = { open: c.open, draft: c.draft, merged: c.merged, declined: c.declined };
  });
  return { byKey, unknown, reasons };
}

// 'unmerged': done but a pull request is still open or draft. 'declined': every pull request was declined.
export function classify(entry) {
  if (!entry) return 'none';
  if (entry.open + entry.draft > 0) return 'unmerged';
  if (entry.declined > 0 && entry.merged === 0) return 'declined';
  return 'ok';
}
