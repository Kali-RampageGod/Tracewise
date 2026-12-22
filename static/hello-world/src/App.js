import React, { useEffect, useState } from 'react';
import { invoke, view, router } from '@forge/bridge';


const openPage = (pageId) => router.open('/wiki/pages/viewpage.action?pageId=' + pageId);

// ---- Shared UI pieces (styled by theme.css) ----
const SEV_KEY = { 1: 'low', 2: 'medium', 3: 'high', 4: 'critical' };

function Card({ title, children }) {
  return (
    <div className="tw-card">
      {title && <div className="tw-card-title">{title}</div>}
      {children}
    </div>
  );
}

function Btn({ kind, ...props }) {
  return <button {...props} className={'tw-btn' + (kind ? ' tw-btn--' + kind : '')} />;
}

function Badge({ kind, children }) {
  return <span className={'tw-badge' + (kind ? ' tw-badge--' + kind : '')}>{children}</span>;
}

function Skeleton({ lines = 3 }) {
  return (
    <div>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="tw-skel" style={{ width: i === lines - 1 ? '60%' : '100%' }} />
      ))}
    </div>
  );
}

function Gauge({ score, band }) {
  const r = 60;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, Number(score) || 0));
  return (
    <div className="tw-gauge">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle className="tw-gauge-track" cx="70" cy="70" r={r} fill="none" strokeWidth="12" />
        <circle
          className={'tw-gauge-bar tw-gauge-bar--' + band}
          cx="70" cy="70" r={r} fill="none" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)}
        />
      </svg>
      <div className="tw-gauge-num">{pct}<small>of 100</small></div>
    </div>
  );
}

function DecisionsTab({ projectKey }) {
  const [status, setStatus] = useState('active');
  const [rows, setRows] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = (offset, replace) => {
    setLoading(true);
    invoke('getDecisions', { projectKey, status, offset })
      .then((r) => {
        if (r.error) { setErr(r.error); return; }
        setErr(null);
        setRows((prev) => (replace ? r.rows : prev.concat(r.rows)));
        setHasMore(r.hasMore);
      })
      .catch((e) => setErr(String(e && e.message ? e.message : e)))
      .finally(() => setLoading(false));
  };
  useEffect(() => { if (projectKey) load(0, true); }, [projectKey, status]);

  const filters = [['active', 'Active'], ['superseded', 'History'], ['all', 'All']];

  return (
    <Card title="Decision Memory">
      <div className="tw-seg">
        {filters.map(([s, l]) => (
          <button key={s} className={s === status ? 'on' : ''} onClick={() => setStatus(s)}>{l}</button>
        ))}
      </div>
      {err && <p className="tw-err">Error: {err}</p>}
      {!err && loading && rows.length === 0 && <Skeleton lines={5} />}
      {!err && !loading && rows.length === 0 && (
        <p className="tw-muted">
          No decisions yet. TraceWise reads Confluence pages and keeps sentences such as
          "We decided to use X instead of Y" or "We will not support Z". Edit a page, then wait for the next scan.
        </p>
      )}
      {rows.map((d) => d.restricted ? (
        <div key={d.id} className="tw-row"><RestrictedNote /></div>
      ) : (
        <div key={d.id} className="tw-row">
          <div className="tw-quote">{d.text}</div>
          <div className="tw-chips">
            <Badge kind={d.status === 'active' ? 'ready' : ''}>{d.status === 'active' ? 'Active' : 'Replaced'}</Badge>
            <Badge>page v{d.pageVersion}</Badge>
            {d.decidedAt && <Badge>decided {d.decidedAt}</Badge>}
          </div>
          <a onClick={() => openPage(d.pageId)}>Open page: {d.pageTitle}</a>
          {d.replacedBy && (
            <div className="tw-muted" style={{ marginTop: 4 }}>
              Now reads: <i>{d.replacedBy.text}</i> (version {d.replacedBy.pageVersion})
            </div>
          )}
          {d.status === 'superseded' && !d.replacedBy && (
            <div className="tw-muted" style={{ marginTop: 4 }}>This decision was removed from the page.</div>
          )}
          {d.conflicts.length > 0 && (
            <div className="tw-chips">
              <span className="tw-muted">Possible conflicts:</span>
              {d.conflicts.map((c) => (
                <Badge key={c.issueKey || c.title} kind="high">{c.issueKey || c.title}</Badge>
              ))}
            </div>
          )}
        </div>
      ))}
      {hasMore && <Btn disabled={loading} onClick={() => load(rows.length, false)}>Load more</Btn>}
    </Card>
  );
}
const bandLabel = { ready: 'Ready', at_risk: 'At risk', blocked: 'Blocked' };
const sevLabel = { 1: 'Low', 2: 'Medium', 3: 'High', 4: 'Critical' };
const checkIcon = { pass: '\u2714', fail: '\u2716', warn: '!', skipped: '\u2013', info: 'i' };
const errText = (e) => String(e && e.message ? e.message : e);

function GateTab({ projectKey, initialVersionId }) {
  const [releases, setReleases] = useState(null);
  const [versionId, setVersionId] = useState('');
  const [gate, setGate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!projectKey) return;
    invoke('getReleases', { projectKey })
      .then((r) => {
        if (r.error) { setErr(r.error); return; }
        setReleases(r.rows);
        const wanted = r.rows.find((v) => v.id === initialVersionId);
        if (r.rows.length) setVersionId(wanted ? wanted.id : r.rows[0].id);
      })
      .catch((e) => setErr(errText(e)));
  }, [projectKey]);

  const check = (id) => {
    setLoading(true);
    setErr(null);
    invoke('runGate', { projectKey, versionId: id })
      .then((r) => { if (r.error) { setErr(r.error); setGate(null); } else setGate(r); })
      .catch((e) => setErr(errText(e)))
      .finally(() => setLoading(false));
  };
  useEffect(() => { if (versionId) check(versionId); }, [versionId]);

  // Keep an open tab fresh: re-check quietly every minute, never while a check is running.
  useEffect(() => {
    if (!versionId) return undefined;
    const t = setInterval(() => {
      invoke('runGate', { projectKey, versionId })
        .then((r) => { if (!r.error) setGate(r); })
        .catch(() => { });
    }, 60000);
    return () => clearInterval(t);
  }, [projectKey, versionId]);

  return (
    <div>
      <Card title="Release gate">
        {!releases && !err && <Skeleton lines={2} />}
        {releases && releases.length === 0 && (
          <p className="tw-muted">This project has no versions yet. In Jira, open Releases, create a version, and set the Fix version on its work items.</p>
        )}
        {releases && releases.length > 0 && (
          <div className="tw-actions">
            <select className="tw-select" value={versionId} onChange={(e) => setVersionId(e.target.value)}>
              {releases.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}{v.releaseDate ? ` (due ${v.releaseDate})` : ''}{v.released ? ' - released' : ''}
                </option>
              ))}
            </select>
            <Btn disabled={loading || !versionId} onClick={() => check(versionId)}>Check again</Btn>
          </div>
        )}
        {err && <p className="tw-err">Error: {err}</p>}
        {loading && !gate && <Skeleton lines={4} />}
        {gate && (
          <div style={{ opacity: loading ? 0.5 : 1, marginTop: 12 }}>
            <div className="tw-hero">
              <Gauge score={gate.score.score} band={gate.score.band} />
              <div>
                <div className={'tw-verdict tw-verdict--' + gate.score.band}>
                  {gate.released ? 'Released' : bandLabel[gate.score.band]}
                </div>
                {gate.score.blockedReason && <div>{gate.score.blockedReason}</div>}
                {!gate.released && (
                  <div className="tw-stats">
                    <div className="tw-stat"><b>{gate.stats.total}</b><span className="tw-muted">work items</span></div>
                    <div className="tw-stat"><b>{gate.stats.done}</b><span className="tw-muted">done</span></div>
                    <div className="tw-stat"><b>{gate.stats.unfinished}</b><span className="tw-muted">not done</span></div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Card>

      {gate && (
        <Card title="Checks">
          {gate.checks.map((c) => (
            <div key={c.key} className="tw-check">
              <span className={'tw-ico tw-ico--' + c.status}>{checkIcon[c.status]}</span>
              <div>
                <div>{c.label}</div>
                <div className="tw-muted">{c.detail}</div>
              </div>
            </div>
          ))}
        </Card>
      )}

      {gate && gate.blockers.length > 0 && (
        <Card title={`Problems to fix (${gate.blockers.length})`}>
          {gate.blockers.map((b) => (
            <div key={b.key} className="tw-row">
              <div className="tw-chips">
                <Badge kind={SEV_KEY[b.severity]}>{sevLabel[b.severity]}</Badge>
                {b.detail && b.detail.status && <Badge>{b.detail.status}</Badge>}
                {b.detail && b.detail.priority && <Badge>{b.detail.priority} priority</Badge>}
              </div>
              <div><b>{b.title}</b></div>
              {b.detail && b.detail.issueKey && (
                <a onClick={() => router.open('/browse/' + b.detail.issueKey)}>Open {b.detail.issueKey}</a>
              )}
              {b.detail && b.detail.pageId && (
                <a onClick={() => openPage(b.detail.pageId)}>Open linked page</a>
              )}
            </div>
          ))}
        </Card>
      )}

      {gate && gate.score.breakdown.length > 0 && (
        <Card title="Where the points went">
          {gate.score.breakdown.map((b) => (
            <div key={b.finding_id} className="tw-row">
              <span className="tw-pts">-{b.points}</span>{b.title}
            </div>
          ))}
        </Card>
      )}

      {gate && gate.history.length > 0 && (
        <Card title="Score history">
          <Sparkline history={gate.history} />
          {gate.history.map((h, i) => (
            <div key={i} className="tw-row" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <Badge kind={h.band}>{bandLabel[h.band] || h.band} · {h.score}</Badge>
              <span className="tw-muted">{h.computed_at}{h.blocked_reason ? ` · ${h.blocked_reason}` : ''}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function Sparkline({ history }) {
  // history comes newest-first or oldest-first; sort oldest to newest by time.
  const pts = history.slice().sort((a, b) => String(a.computed_at).localeCompare(String(b.computed_at)));
  if (pts.length < 2) return null;
  const W = 420, H = 70, P = 8;
  const x = (i) => P + (i * (W - 2 * P)) / (pts.length - 1);
  const scores = pts.map((p) => Number(p.score));
  const lo = Math.max(0, Math.min(...scores) - 5);
  const hi = Math.min(100, Math.max(...scores) + 5);
  const y = (s) => H - P - ((Number(s) - lo) / Math.max(1, hi - lo)) * (H - 2 * P);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.score).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <svg className={'tw-spark tw-spark--' + last.band} viewBox={`0 0 ${W} ${H}`}>
      <path d={d} />
      <circle cx={x(pts.length - 1)} cy={y(last.score)} r="4" />
    </svg>
  );
}

const POLICY_LABELS = {
  requireReleaseNotes: 'Release notes must be linked to the version, and the page must exist',
  flagBlockedLinks: 'Flag unfinished work items that are blocked by other unfinished items',
  flagOverdue: 'Flag versions whose release date has passed',
  flagEmptyRelease: 'Flag versions with no work items',
  blockOnCriticalIssue: 'An unfinished Highest or Blocker work item forces the verdict to Blocked',
  requireNoCriticalFindings: 'Open critical findings (such as a leaked secret) fail the gate',
  flagOpenPullRequests: 'Flag done work items whose pull request is still open (needs GitHub or Bitbucket linked to Jira)',
};

function PolicyCard({ projectKey }) {
  const [state, setState] = useState(null);
  const [policy, setPolicy] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!projectKey) return;
    invoke('getGatePolicy', { projectKey })
      .then((r) => { setState(r); if (r.policy) setPolicy(r.policy); })
      .catch((e) => setState({ error: errText(e) }));
  }, [projectKey]);

  const setRule = (i, patch) => setPolicy({ ...policy, customRules: policy.customRules.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  const save = () => {
    setMsg('Saving...');
    invoke('saveGatePolicy', { projectKey, policy })
      .then((r) => { if (r.error) setMsg('Error: ' + r.error); else { setPolicy(r.policy); setMsg('Saved.'); } })
      .catch((e) => setMsg('Error: ' + errText(e)));
  };

  return (
    <Card title="Release gate policy">
      {!state && <Skeleton lines={4} />}
      {state && state.error && <p className="tw-err">Error: {state.error}</p>}
      {state && !state.error && policy && (
        <div>
          {Object.keys(POLICY_LABELS).map((k) => (
            <label key={k} className="tw-opt">
              <input type="checkbox" checked={!!policy[k]} disabled={!state.canEdit}
                onChange={(e) => setPolicy({ ...policy, [k]: e.target.checked })} />
              <span>{POLICY_LABELS[k]}</span>
            </label>
          ))}
          <div className="tw-field">
            <label>Required states</label>
            <input className="tw-input" style={{ width: 280 }} disabled={!state.canEdit} placeholder="Done, Released"
              value={(policy.requiredStatuses || []).join(', ')}
              onChange={(e) => setPolicy({ ...policy, requiredStatuses: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />
            <div className="tw-muted">Comma separated. Empty means the Done category.</div>
          </div>
          <div className="tw-field">
            <label>Custom rules</label>
            <div className="tw-muted">A work item of the version that matches the JQL is a problem.</div>
            {(policy.customRules || []).map((r, i) => (
              <div key={i} className="tw-rule">
                <input className="tw-input" style={{ width: 150 }} placeholder="Name" disabled={!state.canEdit} value={r.name}
                  onChange={(e) => setRule(i, { name: e.target.value })} />
                <input className="tw-input" style={{ width: 280 }} placeholder='JQL, for example labels = "needs-qa"' disabled={!state.canEdit} value={r.jql}
                  onChange={(e) => setRule(i, { jql: e.target.value })} />
                <select className="tw-select" disabled={!state.canEdit} value={r.severity || 3} onChange={(e) => setRule(i, { severity: Number(e.target.value) })}>
                  <option value={1}>Low</option><option value={2}>Medium</option><option value={3}>High</option><option value={4}>Critical</option>
                </select>
                {state.canEdit && (
                  <Btn kind="danger" onClick={() => setPolicy({ ...policy, customRules: policy.customRules.filter((_, j) => j !== i) })}>Remove</Btn>
                )}
              </div>
            ))}
            {state.canEdit && (policy.customRules || []).length < 5 && (
              <Btn onClick={() => setPolicy({ ...policy, customRules: [...(policy.customRules || []), { name: '', jql: '', severity: 3 }] })}>+ Add rule</Btn>
            )}
          </div>
          <div className="tw-actions" style={{ marginTop: 12 }}>
            {state.canEdit
              ? <><Btn kind="primary" onClick={save}>Save policy</Btn><span className="tw-muted">{msg}</span></>
              : <span className="tw-muted">Only project administrators can change the policy.</span>}
          </div>
        </div>
      )}
    </Card>
  );
}

const SEV = { 1: 'Low', 2: 'Medium', 3: 'High', 4: 'Critical' };
const confWord = (c) => (Number(c) >= 80 ? 'confirmed' : Number(c) >= 40 ? 'unclear' : 'weak');
const DISMISS_CODES = [
  ['false_positive', 'Not a real secret'],
  ['test_data', 'Test or sample data'],
  ['accepted_risk', 'Risk accepted'],
];

function SecretActions({ f, projectKey, onDone }) {
  const [mode, setMode] = useState(null);
  const [reason, setReason] = useState('');
  const [code, setCode] = useState('false_positive');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const labels = {
    confirm_rotation: 'Confirm that the credential was rotated or revoked',
    dismiss: 'Dismiss this finding',
    allow_value: 'Never report this exact value again',
    allow_source: 'Never report anything from this page or work item again',
  };
  const submit = () => {
    setBusy(true);
    setErr(null);
    invoke('secretAction', { projectKey, findingId: f.id, action: mode, reason, code })
      .then((r) => { if (r.error) setErr(r.error); else onDone(); })
      .catch((e) => setErr(errText(e)))
      .finally(() => setBusy(false));
  };
  if (!mode) {
    return (
      <div className="tw-actions">
        <Btn kind="primary" onClick={() => setMode('confirm_rotation')}>Confirm rotated</Btn>
        <Btn onClick={() => setMode('dismiss')}>Dismiss</Btn>
        <Btn onClick={() => setMode('allow_value')}>Allow this value</Btn>
        <Btn onClick={() => setMode('allow_source')}>Allow this source</Btn>
      </div>
    );
  }
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ fontWeight: 600, marginBottom: 6 }}>{labels[mode]}</div>
      <div className="tw-actions">
        {mode === 'dismiss' && (
          <select className="tw-select" value={code} onChange={(e) => setCode(e.target.value)}>
            {DISMISS_CODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        )}
        <input className="tw-input" style={{ width: 280 }} placeholder="Reason (required)"
          value={reason} onChange={(e) => setReason(e.target.value)} />
        <Btn kind="primary" disabled={busy || reason.trim().length < 3} onClick={submit}>Save</Btn>
        <Btn disabled={busy} onClick={() => { setMode(null); setErr(null); }}>Cancel</Btn>
      </div>
      {err && <div className="tw-err">Error: {err}</div>}
    </div>
  );
}

const TYPE_LABEL = { secret: 'Secret', decision_conflict: 'Decision conflict', gate: 'Release gate' };

function FindingsTab({ projectKey }) {
  const [view, setView] = useState('open');
  const [fl, setFl] = useState(null);
  const load = () => {
    if (!projectKey) return;
    invoke('getFindings', { projectKey, status: view })
      .then(setFl)
      .catch((e) => setFl({ error: errText(e) }));
  };
  useEffect(() => { setFl(null); load(); }, [projectKey, view]);

  const count = fl && !fl.error ? fl.rows.length : null;

  return (
    <Card title={count == null ? 'Findings' : `Findings (${count})`}>
      <div className="tw-seg">
        <button className={view === 'open' ? 'on' : ''} onClick={() => setView('open')}>Open</button>
        <button className={view === 'closed' ? 'on' : ''} onClick={() => setView('closed')}>Closed</button>
      </div>
      {!fl && <Skeleton lines={5} />}
      {fl && fl.error && <p className="tw-err">Error: {fl.error}</p>}
      {fl && !fl.error && fl.rows.length === 0 && (
        <p className="tw-muted">{view === 'open' ? 'No open findings. Nice work.' : 'No closed findings.'}</p>
      )}
      {fl && !fl.error && fl.rows.map((f) => {
        if (f.restricted) {
          return (
            <div key={f.id} className="tw-row">
              <Badge kind={SEV_KEY[f.severity]}>{SEV[f.severity]}</Badge>{' '}
              <span className="tw-muted">open {f.ageText || 'unknown'}</span>
              <div style={{ marginTop: 4 }}><RestrictedNote /></div>
            </div>
          );
        }
        const d = f.detail || {};
        return (
          <div key={f.id} className="tw-row">
            <div style={{ marginBottom: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Badge kind={SEV_KEY[f.severity]}>{SEV[f.severity]}</Badge>
              <Badge>{TYPE_LABEL[f.type] || f.type}</Badge>
              <Badge>{confWord(f.evidence_confidence)} ({f.evidence_confidence})</Badge>
              {f.status !== 'open' && (
                <Badge kind={f.status === 'resolved' ? 'ready' : ''}>
                  {f.status === 'resolved' ? 'rotation confirmed' : 'dismissed'} {f.resolved_at || ''}
                </Badge>
              )}
            </div>
            <div><b>{f.title}</b></div>
            <div className="tw-muted">
              Owner: {f.ownerName || 'unknown'} · open {f.ageText || 'unknown'} · first seen {f.first_seen_at}
            </div>
            {d.shared && <div className="tw-muted">Matched words: {d.shared.join(', ')}</div>}
            {f.redacted_preview && (
              <div style={{ margin: '6px 0' }}>
                Found: <code>{f.redacted_preview}</code> <span className="tw-muted">(real value never stored)</span>
              </div>
            )}
            {f.type === 'secret' && d.historyOnly && (
              <div className="tw-note">Only in page version {d.foundInVersion}, not in the current page. It is still exposed in the history. Rotate it.</div>
            )}
            {f.type === 'secret' && !d.historyOnly && d.inCurrentVersion === false && (
              <div className="tw-note">No longer in the current text, but it is still in the history. Rotate it.</div>
            )}
            {d.pageId && (
              <div>
                <a onClick={() => openPage(d.pageId)}>
                  {f.type === 'secret' ? 'Open the page' : 'Open the original decision'}: {d.pageTitle}
                </a>
              </div>
            )}
            {f.link && f.link.kind !== 'page' && (
              <div><a onClick={() => openLink(f.link, projectKey)}>{linkText(f.link)}</a></div>
            )}
            {f.type === 'secret' && f.remediation_issue_key && (
              <div>Remediation issue: <a onClick={() => router.open('/browse/' + f.remediation_issue_key)}>{f.remediation_issue_key}</a></div>
            )}
            {f.type === 'secret' && !f.remediation_issue_key && f.status === 'open' && (
              <div className="tw-muted">No remediation issue yet. Choose a project for them in Space settings.</div>
            )}
            {f.type === 'secret' && f.status === 'open' && <SecretActions f={f} projectKey={projectKey} onDone={load} />}
          </div>
        );
      })}
    </Card>
  );
}

function RemediationCard({ projectKey }) {
  const [state, setState] = useState(null);
  const [target, setTarget] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!projectKey) return;
    invoke('getRemediationConfig', { projectKey })
      .then((r) => {
        setState(r);
        if (r.config) { setTarget(r.config.projectKey || projectKey); setEnabled(!!r.config.enabled); }
      })
      .catch((e) => setState({ error: errText(e) }));
  }, [projectKey]);
  const save = () => {
    setMsg('Saving...');
    invoke('saveRemediationConfig', { projectKey, targetProject: target, enabled })
      .then((r) => setMsg(r.error ? 'Error: ' + r.error : r.queued ? `Saved. Creating ${r.queued} issue${r.queued > 1 ? 's' : ''} for open findings.` : 'Saved.'))
      .catch((e) => setMsg('Error: ' + errText(e)));
  };
  return (
    <Card title="Secret remediation">
      <p className="tw-muted" style={{ marginTop: 0 }}>
        When Tracewise finds a secret, it creates one Jira work item that asks the owner to rotate it. The owner is assigned and mentioned.
      </p>
      {!state && <Skeleton lines={3} />}
      {state && state.error && <p className="tw-err">Error: {state.error}</p>}
      {state && !state.error && (
        <div>
          <label className="tw-opt">
            <input type="checkbox" checked={enabled} disabled={!state.canEdit} onChange={(e) => setEnabled(e.target.checked)} />
            <span>Create remediation issues</span>
          </label>
          <div className="tw-field">
            <label>Project key for the issues</label>
            <input className="tw-input" style={{ width: 100 }} value={target} disabled={!state.canEdit} onChange={(e) => setTarget(e.target.value)} />
          </div>
          <div className="tw-actions" style={{ marginTop: 12 }}>
            {state.canEdit
              ? <><Btn kind="primary" onClick={save}>Save</Btn><span className="tw-muted">{msg}</span></>
              : <span className="tw-muted">Only project administrators can change this.</span>}
          </div>
        </div>
      )}
    </Card>
  );
}

const openLink = (link, projectKey) => {
  if (!link) return;
  if (link.kind === 'page') openPage(link.id);
  else if (link.kind === 'issue') router.open('/browse/' + link.key);
  else router.open(`/projects/${projectKey}/versions/${link.id}`);
};
const linkText = (link) =>
  link.kind === 'page' ? `Open page: ${link.label}` : link.kind === 'issue' ? `Open ${link.key}` : `Open version ${link.label}`;

function RestrictedNote() {
  return (
    <div className="tw-muted">
      <Badge>Restricted</Badge>{' '}
      You cannot open the source of this item, so its details are hidden. Ask its owner for access.
    </div>
  );
}

function OverviewTab({ projectKey, onOpenRelease }) {
  const [ov, setOv] = useState(null);
  useEffect(() => {
    if (!projectKey) return;
    invoke('getOverview', { projectKey })
      .then(setOv)
      .catch((e) => setOv({ error: errText(e) }));
  }, [projectKey]);

  const ready = ov && !ov.empty && !ov.error;

  return (
    <div>
      <Card title="Release confidence score">
        {!ov && <Skeleton lines={4} />}
        {ov && ov.error && <p>Error: {ov.error}</p>}
        {ov && ov.empty && <p className="tw-muted">No assessment yet. Run a scan from Space settings.</p>}
        {ready && (
          <div className="tw-hero">
            <Gauge score={ov.current.score} band={ov.current.band} />
            <div>
              <div className={'tw-verdict tw-verdict--' + ov.current.band}>
                {bandLabel[ov.current.band] || ov.current.band}
              </div>
              {ov.current.blockedReason && <div>{ov.current.blockedReason}</div>}
              <div className="tw-muted">
                {ov.current.openFindings} open finding{ov.current.openFindings === 1 ? '' : 's'} · updated {ov.current.computedAt}
              </div>
            </div>
          </div>
        )}
      </Card>

      {ready && (
        <Card title="What holds the score down">
          {ov.rows.length === 0 && <p className="tw-muted">Nothing. No open findings deduct points.</p>}
          {ov.rows.map((r) => (
            <div key={r.id} className="tw-row">
              <div style={{ marginBottom: 4 }}>
                <span className="tw-pts">-{r.points}</span>
                <Badge kind={SEV_KEY[r.severity]}>{sevLabel[r.severity]}</Badge>
                {r.reason && r.reason !== 'confirmed' && <span className="tw-muted"> · {r.reason}</span>}
              </div>
              {r.restricted ? <RestrictedNote /> : (
                <div>
                  <div><b>{r.title}</b></div>
                  <div className="tw-muted">
                    Owner: {r.owner || 'unknown'} · open {r.ageText || 'unknown'}
                    {r.preview ? <span> · found <code>{r.preview}</code></span> : null}
                  </div>
                  {r.link && (
                    <a onClick={() => openLink(r.link, projectKey)}>{linkText(r.link)}</a>
                  )}
                </div>
              )}
            </div>
          ))}
        </Card>
      )}

      {ready && ov.releases.length > 0 && (
        <Card title="Releases">
          {ov.releases.map((v) => (
            <div key={v.id} className="tw-row" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <b>{v.name}</b>
              <Badge kind={v.band}>{bandLabel[v.band] || v.band} · {v.score}</Badge>
              {v.blockedReason && <span className="tw-muted">{v.blockedReason}</span>}
              <a style={{ marginLeft: 'auto' }} onClick={() => onOpenRelease(v.id)}>Open gate →</a>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function ProjectPage({ projectKey }) {
  const tabs = ['Overview', 'Decisions', 'Findings', 'Release gate'];
  const [tab, setTab] = useState('Overview');
  const [gateVersion, setGateVersion] = useState('');

  const color = { ready: '#1f845a', at_risk: '#b38600', blocked: '#c9372c' };
  const label = { ready: 'Ready', at_risk: 'At risk', blocked: 'Blocked' };

  return (
    <div>
      <p className="tw-muted" style={{ margin: '0 0 16px' }}>
        {projectKey && <Badge>{projectKey}</Badge>}{' '}
        Detection may take a few minutes after a page or work item changes.
      </p>
      <div className="tw-tabs">
        {tabs.map((t) => (
          <button key={t} className={'tw-tab' + (t === tab ? ' tw-tab--on' : '')} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
      {tab === 'Overview' && (
        <OverviewTab projectKey={projectKey} onOpenRelease={(id) => { setGateVersion(id); setTab('Release gate'); }} />
      )}
      {tab === 'Decisions' && <DecisionsTab projectKey={projectKey} />}
      {tab === 'Findings' && <FindingsTab projectKey={projectKey} />}
      {tab === 'Release gate' && <GateTab projectKey={projectKey} initialVersionId={gateVersion} />}
    </div>
  );
}

function HealthCard({ projectKey }) {
  const [h, setH] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => invoke('getHealth', { projectKey }).then(setH).catch((e) => setH({ error: errText(e) }));
  useEffect(() => { load(); }, [projectKey]);
  const run = (action) => {
    setBusy(true);
    setMsg(action === 'scan' ? 'Scanning...' : 'Running migrations...');
    invoke('adminAction', { projectKey, action })
      .then((r) => { setMsg(r.error ? 'Error: ' + r.error : 'Done.'); load(); })
      .catch((e) => setMsg('Error: ' + errText(e)))
      .finally(() => setBusy(false));
  };
  const ago = (m) => (m == null ? 'never' : m < 1 ? 'just now' : m < 120 ? `${m} min ago` : `${Math.round(m / 60)} hours ago`);
  if (!h) return <Card title="Health"><Skeleton lines={4} /></Card>;
  if (h.error) return <Card title="Health"><p className="tw-err">{h.error}</p></Card>;
  const openTxt = Object.keys(h.counts.openFindings).length
    ? Object.entries(h.counts.openFindings).map(([t, n]) => `${n} ${t.replace('_', ' ')}`).join(', ')
    : 'none';
  return (
    <Card title="Health">
      <div style={{ marginBottom: 8 }}>
        <Badge kind={h.status === 'ok' ? 'ready' : 'at_risk'}>
          {h.status === 'ok' ? 'Everything is working' : 'Needs attention'}
        </Badge>
      </div>
      {h.problems.map((p, i) => <p key={i} className="tw-err">{p}</p>)}
      <div className="tw-health">
        <div className="tw-tile"><b>{h.migrations.applied}/{h.migrations.expected}</b><span className="tw-muted">migrations applied</span></div>
        <div className="tw-tile"><b>{h.events.last24h}</b><span className="tw-muted">events in 24h (last {ago(h.events.lastMinutesAgo)})</span></div>
        <div className="tw-tile"><b>{h.counts.decisionsActive}/{h.counts.decisionsTotal}</b><span className="tw-muted">decisions active</span></div>
        <div className="tw-tile"><b style={{ fontSize: 14 }}>{openTxt}</b><span className="tw-muted">open findings</span></div>
      </div>
      {h.scans.map((s) => (
        <div key={s.name} className="tw-muted">
          {s.name} scan: {s.status === 'error' ? 'failed' : 'ok'}, last finished {ago(s.lastFinishedMinutesAgo)}
        </div>
      ))}
      <div className="tw-actions" style={{ marginTop: 12 }}>
        <Btn disabled={busy} onClick={() => run('migrate')}>Run migrations</Btn>
        <Btn kind="primary" disabled={busy} onClick={() => run('scan')}>Scan now</Btn>
        <Btn disabled={busy} onClick={load}>Refresh</Btn>
        <span className="tw-muted">{msg}</span>
      </div>
      <p className="tw-muted">Detection may take a few minutes after a page or work item changes. This panel shows counts only.</p>
    </Card>
  );
}

function SettingsPage({ projectKey }) {
  return (
    <div>
      <p className="tw-muted" style={{ margin: '0 0 16px' }}>
        {projectKey && <Badge>{projectKey}</Badge>} Release gate rules, secret remediation and system health.
      </p>
      <PolicyCard projectKey={projectKey} />
      <RemediationCard projectKey={projectKey} />
      <HealthCard projectKey={projectKey} />
    </div>
  );
}

function DecisionActions({ f, projectKey, onDone }) {
  const [mode, setMode] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [note, setNote] = useState(null);
  const run = (action, extra) => {
    setBusy(true);
    setNote(null);
    setErr(null);
    invoke('decisionAction', { projectKey, findingId: f.findingId, action, ...extra })
      .then((r) => {
        if (r.error) { setErr(r.error); return; }
        if (action === 'confirm') setNote('Conflict confirmed. It now counts in full toward the release score.');
        onDone();
      })
      .catch((e) => setErr(errText(e)))
      .finally(() => setBusy(false));
  };
  if (!mode) {
    return (
      <div style={{ marginTop: 8 }}>
        {!f.confirmed && <button disabled={busy} onClick={() => run('confirm')}>{busy ? 'Confirming…' : 'Confirm conflict'}</button>}{' '}
        <button onClick={() => setMode('dismiss')}>Dismiss</button>{' '}
        <button onClick={() => setMode('amend')}>Amend</button>{' '}
        <button onClick={() => setMode('supersede')}>Supersede</button>
        {note && <div role="status" style={{ color: '#216e4e', marginTop: 4 }}>{note}</div>}
        {err && <div style={{ color: '#c9372c' }}>Error: {err}</div>}
      </div>
    );
  }
  const needsText = mode !== 'supersede';
  const label = { dismiss: 'Why is this not a conflict?', amend: 'New decision text', supersede: 'Mark this decision as replaced?' }[mode];
  const submit = () =>
    run(mode, mode === 'dismiss' ? { comment: text } : mode === 'amend' ? { newText: text } : {});
  return (
    <div style={{ marginTop: 8 }}>
      <div><b>{label}</b></div>
      {needsText && <input style={{ width: 280 }} value={text} onChange={(e) => setText(e.target.value)} />}{' '}
      <button disabled={busy || (needsText && text.trim().length < 3)} onClick={submit}>Save</button>{' '}
      <button disabled={busy} onClick={() => { setMode(null); setErr(null); }}>Cancel</button>
      {err && <div style={{ color: '#c9372c' }}>Error: {err}</div>}
    </div>
  );
}

function IssuePanel({ projectKey, issueId }) {
  const [flags, setFlags] = useState(null);
  const [err, setErr] = useState(null);
  const load = () =>
    invoke('getIssueFlags', { projectKey, issueId })
      .then((r) => (r && r.error ? setErr(r.error) : setFlags(r.flags)))
      .catch((e) => setErr(errText(e)));
  useEffect(() => { load(); }, [projectKey, issueId]);

  if (err) return <p className="tw-err">{err}</p>;
  if (!flags) return <Skeleton lines={3} />;
  if (!flags.length) {
    return <p className="tw-muted"><Badge kind="ready">Clear</Badge> No decision conflicts for this work item.</p>;
  }
  return (
    <div>
      {flags.map((f) =>
        f.restricted ? (
          <div key={f.findingId} className="tw-card tw-flag">
            This work item may conflict with a decision you do not have access to.
          </div>
        ) : (
          <div key={f.findingId} className="tw-card tw-flag">
            <div className="tw-chips">
              {f.confirmed
                ? <Badge kind="blocked">Confirmed conflict</Badge>
                : <Badge kind="at_risk">May contradict</Badge>}
              <span className="tw-muted">
                {f.decidedAt ? 'Decided ' + String(f.decidedAt).slice(0, 10) : 'Decided'}
                {f.scope ? ' · scope: ' + f.scope : ''}
              </span>
            </div>
            <div className="tw-quote">{f.title}</div>
            <p style={{ margin: '4px 0' }}>{f.text}</p>
            <div className="tw-why"><b>Why:</b> {f.rationale || 'No rationale recorded.'}</div>
            <div className="tw-muted">Matched words: {f.shared.join(', ')}</div>
            <a onClick={() => openPage(f.pageId)}>Open decision: {f.pageTitle}</a>
            <DecisionActions f={f} projectKey={projectKey} onDone={load} />
          </div>
        )
      )}
    </div>
  );
}

function App() {
  const [ctx, setCtx] = useState(null);
  useEffect(() => { view.getContext().then(setCtx); }, []);
  if (!ctx) return <div className="tw"><Skeleton lines={4} /></div>;
  const ext = ctx.extension || {};
  const projectKey = ext.project ? ext.project.key : null;
  const isSettings = ctx.moduleKey === 'tracewise-settings-page';
  const isPanel = ctx.moduleKey === 'tracewise-issue-panel';
  return (
    <div className="tw">
      {isPanel
        ? <IssuePanel projectKey={projectKey} issueId={ext.issue ? ext.issue.id : null} />
        : isSettings
          ? <SettingsPage projectKey={projectKey} />
          : <ProjectPage projectKey={projectKey} />}
    </div>
  );
}

export default App;