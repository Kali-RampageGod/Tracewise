import test from 'node:test';
import assert from 'node:assert/strict';
import { issueAri, buildQuery, parseBatch, classify, normalizeStatus, MAX_ITEMS } from '../src/delivery/shape.js';
import { makeReadDelivery } from '../src/delivery/read.js';
import { isProtected } from '../src/gate/protect.js';
import { DEFAULT_POLICY, normalizePolicy } from '../src/gate/policy.js';
import { evaluateGate, deliveryCandidates } from '../src/gate/evaluate.js';
import { makeGateRunner } from '../src/gate/runner.js';
import { computeScore, DEFAULT_CONFIG } from '../src/score/engine.js';

const CLOUD = '7ac4222d-c8e7-4aa4-9c51-a0538789ee3a';
const issue = (key, { done = true, labels = [] } = {}) => ({
  id: key.replace(/\D/g, ''), key,
  fields: {
    summary: 'Work ' + key, priority: { name: 'Medium' }, issuetype: { name: 'Task' }, labels,
    status: { name: done ? 'Done' : 'To Do', statusCategory: { key: done ? 'done' : 'new' } },
    issuelinks: [],
  },
});
const version = { id: '10001', name: 'v1.0', released: false, releaseDate: null };
const notes = { links: [{ title: 'Notes', url: 'x', pageId: null }], pageState: {} };
const NOW = new Date('2026-12-10T10:00:00Z');
const edge = (status) => ({ node: { __typename: 'ExternalPullRequest', status } });
const conn = (...statuses) => ({ edges: statuses.map(edge), pageInfo: { hasNextPage: false } });

test('shape: the ARI is built only from a valid site id and a numeric issue id', () => {
  assert.equal(issueAri(CLOUD, '66404'), `ari:cloud:jira:${CLOUD}:issue/66404`);
  assert.equal(issueAri(CLOUD, '1" } } evil'), null);
  assert.equal(issueAri('x"y', '5'), null);
  assert.equal(issueAri(undefined, '5'), null);
});

test('shape: the query is named, aliased per work item and carries no loose text', () => {
  const q = buildQuery([{ key: 'T-1', ari: issueAri(CLOUD, '1') }, { key: 'T-2', ari: issueAri(CLOUD, '2') }]);
  assert.match(q, /^query tracewise_delivery \{/);
  assert.match(q, /a0: jiraWorkItemLinkedExternalPullRequests\(id: "ari:cloud:jira:[0-9a-f-]+:issue\/1"/);
  assert.match(q, /a1: jiraWorkItemLinkedExternalPullRequests\(id: "ari:cloud:jira:[0-9a-f-]+:issue\/2"/);
});

test('shape: statuses are normalised and unknown ones are not guessed', () => {
  assert.equal(normalizeStatus('open'), 'OPEN');
  assert.equal(normalizeStatus('MERGED'), 'MERGED');
  assert.equal(normalizeStatus(null), 'UNKNOWN');
  assert.equal(normalizeStatus('SOMETHING_NEW'), 'UNKNOWN');
});

test('shape: parseBatch counts states per work item', () => {
  const items = [{ key: 'T-1' }, { key: 'T-2' }, { key: 'T-3' }];
  const out = parseBatch({ data: { a0: conn('OPEN', 'MERGED'), a1: conn('MERGED'), a2: { edges: [], pageInfo: { hasNextPage: false } } } }, items);
  assert.deepEqual(out.byKey['T-1'], { open: 1, draft: 0, merged: 1, declined: 0 });
  assert.deepEqual(out.byKey['T-2'], { open: 0, draft: 0, merged: 1, declined: 0 });
  assert.equal('T-3' in out.byKey, false); // answered, nothing linked
  assert.deepEqual(out.unknown, []);
});

test('shape: no data, a missing field or unreadable states mean unknown, never "fine"', () => {
  const items = [{ key: 'T-1' }, { key: 'T-2' }];
  const none = parseBatch({ errors: [{ message: 'not permitted' }] }, items);
  assert.deepEqual(none.unknown, ['T-1', 'T-2']);
  assert.match(none.error, /not permitted/);
  const part = parseBatch({ data: { a0: null, a1: conn('SOMETHING_NEW') } }, items);
  assert.deepEqual(part.unknown, ['T-1', 'T-2']);
  assert.deepEqual(part.byKey, {});
});

test('shape: more pull requests than we read counts only when one is already open', () => {
  const more = (...s) => ({ edges: s.map(edge), pageInfo: { hasNextPage: true } });
  const items = [{ key: 'T-1' }, { key: 'T-2' }];
  const out = parseBatch({ data: { a0: more('MERGED'), a1: more('OPEN') } }, items);
  assert.deepEqual(out.unknown, ['T-1']);
  assert.equal(out.byKey['T-2'].open, 1);
});

test('shape: classify', () => {
  assert.equal(classify(undefined), 'none');
  assert.equal(classify({ open: 1, draft: 0, merged: 3, declined: 0 }), 'unmerged');
  assert.equal(classify({ open: 0, draft: 1, merged: 0, declined: 0 }), 'unmerged');
  assert.equal(classify({ open: 0, draft: 0, merged: 0, declined: 2 }), 'declined');
  assert.equal(classify({ open: 0, draft: 0, merged: 1, declined: 1 }), 'ok');
});

test('policy: the new switch defaults on and can be turned off', () => {
  assert.equal(DEFAULT_POLICY.flagOpenPullRequests, true);
  assert.equal(normalizePolicy('{"flagOpenPullRequests":false}').flagOpenPullRequests, false);
  assert.equal(normalizePolicy('{"flagOpenPullRequests":"no"}').flagOpenPullRequests, true);
});

const run = (issues, delivery, policy = DEFAULT_POLICY) =>
  evaluateGate({ version, issues, notes, policy, now: NOW, delivery });
const avail = (byKey, unknown = []) => ({ available: true, byKey, unknown });
const row = (r) => r.checks.find((c) => c.key === 'delivery');

test('gate: a done item with an open pull request is a High finding and fails the row', () => {
  const r = run([issue('T-1'), issue('T-2')], avail({ 'T-1': { open: 1, draft: 0, merged: 0, declined: 0 }, 'T-2': { open: 0, draft: 0, merged: 1, declined: 0 } }));
  const f = r.findings.filter((x) => x.detail.kind === 'delivery');
  assert.equal(f.length, 1);
  assert.equal(f[0].key, 'delivery:open:T-1');
  assert.equal(f[0].severity, 3);
  assert.equal(f[0].detail.issueKey, 'T-1');
  assert.equal(f[0].sourceType, 'jira_issue');
  assert.equal(row(r).status, 'fail');
  assert.match(f[0].title, /T-1 is done, but 1 pull request is still open/);
});

test('gate: a draft counts as unmerged; only declined pull requests are Medium', () => {
  const r = run([issue('T-1'), issue('T-2')], avail({ 'T-1': { open: 0, draft: 2, merged: 0, declined: 0 }, 'T-2': { open: 0, draft: 0, merged: 0, declined: 1 } }));
  const by = Object.fromEntries(r.findings.filter((x) => x.detail.kind === 'delivery').map((x) => [x.detail.issueKey, x]));
  assert.equal(by['T-1'].severity, 3);
  assert.match(by['T-1'].title, /2 pull requests are still open/);
  assert.equal(by['T-2'].severity, 2);
  assert.match(by['T-2'].title, /declined, not merged/);
});

test('gate: merged work passes and says how many items have no visible pull request', () => {
  const r = run([issue('T-1'), issue('T-2')], avail({ 'T-1': { open: 0, draft: 0, merged: 1, declined: 0 } }));
  assert.equal(r.findings.filter((x) => x.detail.kind === 'delivery').length, 0);
  assert.equal(row(r).status, 'pass');
  assert.match(row(r).detail, /1 done work item has merged or closed pull requests; 1 has no linked pull request visible to you/);
});

test('gate: unfinished work and Tracewise remediation items are never flagged', () => {
  const r = run([issue('T-1', { done: false }), issue('T-2', { labels: ['tracewise'] })],
    avail({ 'T-1': { open: 1, draft: 0, merged: 0, declined: 0 }, 'T-2': { open: 1, draft: 0, merged: 0, declined: 0 } }));
  assert.equal(r.findings.filter((x) => x.detail.kind === 'delivery').length, 0);
  assert.deepEqual(deliveryCandidates([issue('T-1', { done: false }), issue('T-2', { labels: ['tracewise'] }), issue('T-3')], DEFAULT_POLICY), [{ key: 'T-3', id: '3' }]);
});

test('gate: no data skips the row and adds no finding; a partial answer warns', () => {
  const none = run([issue('T-1')], { available: false, reason: 'Pull request data could not be read.' });
  assert.equal(row(none).status, 'skipped');
  assert.match(row(none).detail, /could not be read/);
  assert.equal(none.findings.some((x) => x.detail.kind === 'delivery'), false);
  const bg = run([issue('T-1')], null);
  assert.match(row(bg).detail, /person opens the Release gate tab/);
  const part = run([issue('T-1'), issue('T-2')], avail({}, ['T-2']));
  assert.ok(part.checks.some((c) => c.key === 'delivery_partial' && c.status === 'warn'));
  assert.match(part.checks.find((c) => c.key === 'delivery_partial').detail, new RegExp(`limit ${MAX_ITEMS}`));
});

test('gate: switched off in policy', () => {
  const r = run([issue('T-1')], avail({ 'T-1': { open: 1, draft: 0, merged: 0, declined: 0 } }), { ...DEFAULT_POLICY, flagOpenPullRequests: false });
  assert.equal(r.findings.some((x) => x.detail.kind === 'delivery'), false);
  assert.match(row(r).detail, /Turned off/);
});

test('score: one open pull request on done work keeps the release from Ready', () => {
  const f = [{ id: 'a', title: 't', type: 'gate', severity: 3, status: 'open', evidence_confidence: 100 }];
  const s = computeScore(f, { ...DEFAULT_CONFIG, forceBlockGate: true });
  assert.equal(s.band, 'at_risk');
  assert.equal(s.score, 90); // the score alone would be Ready; the High finding caps the band
});

test('protect: delivery findings survive only for listed work items', () => {
  const detail = JSON.stringify({ kind: 'delivery', issueKey: 'T-1' });
  assert.equal(isProtected(detail, new Set(['T-1'])), true);
  assert.equal(isProtected({ kind: 'delivery', issueKey: 'T-1' }, new Set(['T-1'])), true);
  assert.equal(isProtected(detail, new Set(['T-2'])), false);
  assert.equal(isProtected(detail, null), false);
  assert.equal(isProtected(JSON.stringify({ kind: 'unfinished', issueKey: 'T-1' }), new Set(['T-1'])), false);
  assert.equal(isProtected('{bad', new Set(['T-1'])), false);
});

function runner(over = {}) {
  const calls = { delivery: [], sync: [] };
  const deps = {
    listVersions: async () => [version],
    readIssues: async () => ({ issues: [issue('T-1'), issue('T-2'), issue('T-3', { done: false })], truncated: false }),
    readRelatedWork: async () => [],
    checkPage: async () => 'ok',
    loadPolicy: async () => DEFAULT_POLICY,
    syncFindings: async (p, v, f, opts) => calls.sync.push({ findings: f, opts }),
    assess: async () => ({ score: 60, band: 'at_risk', blockedReason: null, breakdown: [] }),
    getHistory: async () => [],
    readDelivery: async (cloudId, cands) => { calls.delivery.push({ cloudId, cands }); return avail({ 'T-1': { open: 1, draft: 0, merged: 0, declined: 0 } }, ['T-2']); },
    now: () => NOW,
    ...over,
  };
  return { ...makeGateRunner(deps), calls };
}

test('runner: a person opening the gate reads delivery for done work only and protects what it could not read', async () => {
  const r = runner();
  const out = await r.runGate('T', '10001', { cloudId: CLOUD });
  assert.deepEqual(r.calls.delivery[0].cands, [{ key: 'T-1', id: '1' }, { key: 'T-2', id: '2' }]);
  assert.equal(r.calls.delivery[0].cloudId, CLOUD);
  assert.ok(out.blockers.some((b) => b.key === 'delivery:open:T-1'));
  assert.deepEqual([...r.calls.sync[0].opts.protect], ['T-2']);
});

test('runner: the background refresh never reads the graph and keeps every done work item\'s delivery findings', async () => {
  const r = runner();
  await r.refreshVersions('T', ['10001']);
  assert.equal(r.calls.delivery.length, 0);
  assert.deepEqual([...r.calls.sync[0].opts.protect].sort(), ['T-1', 'T-2']);
  assert.equal(r.calls.sync[0].findings.some((f) => f.detail.kind === 'delivery'), false);
});

test('runner: a graph failure or a missing site id protects everything and never throws', async () => {
  const bad = runner({ readDelivery: async () => { throw new Error('boom'); } });
  const out = await bad.runGate('T', '10001', { cloudId: CLOUD });
  assert.deepEqual([...bad.calls.sync[0].opts.protect].sort(), ['T-1', 'T-2']);
  assert.equal(out.checks.find((c) => c.key === 'delivery').status, 'skipped');
  const noSite = runner();
  await noSite.runGate('T', '10001', {});
  assert.equal(noSite.calls.delivery.length, 0);
  assert.deepEqual([...noSite.calls.sync[0].opts.protect].sort(), ['T-1', 'T-2']);
});

test('runner: with the policy switched off nothing is read or protected', async () => {
  const r = runner({ loadPolicy: async () => ({ ...DEFAULT_POLICY, flagOpenPullRequests: false }) });
  await r.runGate('T', '10001', { cloudId: CLOUD });
  assert.equal(r.calls.delivery.length, 0);
  assert.equal(r.calls.sync[0].opts.protect, null);
});

test('runner: no done work means nothing to read and nothing protected', async () => {
  const r = runner({ readIssues: async () => ({ issues: [issue('T-3', { done: false })], truncated: false }) });
  await r.runGate('T', '10001', { cloudId: CLOUD });
  assert.equal(r.calls.delivery.length, 0);
  assert.equal(r.calls.sync[0].opts.protect.size, 0);
});

const okRes = (body) => ({ status: 200, text: async () => JSON.stringify(body) });
const many = (n) => Array.from({ length: n }, (_, i) => ({ key: `T-${i + 1}`, id: String(i + 1) }));
const echoAll = (query) => {
  const n = (query.match(/a\d+: /g) || []).length;
  const data = {};
  for (let i = 0; i < n; i++) data[`a${i}`] = conn('MERGED');
  return okRes({ data });
};

test('read: 25 done items go out in batches of 10, and each answer lands on the right item', async () => {
  const sent = [];
  const read = makeReadDelivery(async (q) => { sent.push(q); return echoAll(q); });
  const out = await read(CLOUD, many(25));
  assert.equal(sent.length, 3);
  assert.equal(out.available, true);
  assert.equal(Object.keys(out.byKey).length, 25);
  assert.equal(out.checked, 25);
  assert.deepEqual(out.unknown, []);
});

test('read: more than the limit is capped and the rest is reported as unknown', async () => {
  const read = makeReadDelivery(async (q) => echoAll(q));
  const out = await read(CLOUD, many(MAX_ITEMS + 5));
  assert.equal(out.checked, MAX_ITEMS);
  assert.equal(out.skipped, 5);
  assert.equal(out.unknown.length, 5);
});

test('read: one failing batch leaves only its items unknown', async () => {
  let n = 0;
  const logs = [];
  const read = makeReadDelivery(async (q) => (++n === 2 ? { status: 400, text: async () => '' } : echoAll(q)), { log: (...a) => logs.push(a) });
  const out = await read(CLOUD, many(25));
  assert.equal(out.available, true);
  assert.equal(out.unknown.length, 10);
  assert.equal(out.checked, 15);
  assert.equal(logs.length, 1);
});

test('read: every batch failing means the data is not available, with a reason', async () => {
  const read = makeReadDelivery(async () => okRes({ errors: [{ message: 'User is not permitted to query this organization' }] }));
  const out = await read(CLOUD, many(3));
  assert.equal(out.available, false);
  assert.match(out.reason, /not permitted/);
  assert.equal(out.unknown.length, 3);
});

test('read: a rate limit is retried once, a bad answer is not guessed', async () => {
  let calls = 0;
  const read = makeReadDelivery(async (q) => (++calls === 1 ? { status: 429, text: async () => '' } : echoAll(q)), { sleep: async () => {} });
  const out = await read(CLOUD, many(2));
  assert.equal(calls, 2);
  assert.equal(out.available, true);
  const junk = makeReadDelivery(async () => ({ status: 200, text: async () => 'not json' }));
  assert.equal((await junk(CLOUD, many(1))).available, false);
});

test('read: a work item with a bad id is unknown and never sent', async () => {
  const sent = [];
  const read = makeReadDelivery(async (q) => { sent.push(q); return echoAll(q); });
  const out = await read(CLOUD, [{ key: 'T-1', id: '1' }, { key: 'T-X', id: '1; drop' }]);
  assert.deepEqual(out.unknown, ['T-X']);
  assert.ok(!sent[0].includes('drop'));
});

test('reasons: every unknown work item says why, so the gate row can show it', () => {
  const items = [{ key: 'T-1' }, { key: 'T-2' }, { key: 'T-3' }, { key: 'T-4' }];
  const more = { edges: [edge('MERGED')], pageInfo: { hasNextPage: true } };
  const out = parseBatch({ data: { a0: null, a1: conn('CLOSED'), a2: more, a3: { edges: [{ node: { __typename: 'ExternalPullRequest', status: null } }], pageInfo: { hasNextPage: false } } } }, items);
  assert.match(out.reasons['T-1'], /no answer/);
  assert.match(out.reasons['T-2'], /not one we know \(CLOSED\)/);
  assert.match(out.reasons['T-3'], /more than 25/);
  assert.match(out.reasons['T-4'], /\(no state\)/);
});

test('reasons: the gate warning row names the work item and the reason', () => {
  const r = run([issue('T-1')], { available: true, byKey: {}, unknown: ['T-1'], reasons: { 'T-1': 'its pull request state is not one we know (CLOSED)' } });
  const w = r.checks.find((c) => c.key === 'delivery_partial');
  assert.match(w.detail, /T-1: its pull request state is not one we know \(CLOSED\)\./);
});

test('reasons: a failed batch and the read wrapper carry the reason through', async () => {
  const read = makeReadDelivery(async (q) => (q.includes('issue/2"') ? { status: 400, text: async () => '' } : echoAll(q)));
  const out = await read(CLOUD, [{ key: 'T-1', id: '1' }, { key: 'T-2', id: '2' }]);
  assert.match(out.reasons['T-1'], /graph request failed \(Teamwork Graph answered 400\)/);
  assert.equal(out.available, false);
});

test('reasons: a field-level graph error message is kept for the work item it belongs to', () => {
  const out = parseBatch({ data: { a0: null, a1: conn('MERGED') }, errors: [{ message: 'Some upstream failure\nline two', path: ['a0'] }] }, [{ key: 'T-1' }, { key: 'T-2' }]);
  assert.match(out.reasons['T-1'], /no answer for it \(Some upstream failure line two\)/);
  assert.equal(out.byKey['T-2'].merged, 1);
  assert.equal('T-2' in out.reasons, false);
});
