// Reads delivery evidence in batches. Pure apart from the injected `send`, so it can be tested.
// send(query) -> { status, text() } like a fetch response.
import { MAX_ITEMS, BATCH, issueAri, buildQuery, parseBatch } from './shape.js';

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function makeReadDelivery(send, { sleep = defaultSleep, log = () => {} } = {}) {
  async function ask(query) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await send(query);
      if ((res.status === 429 || res.status >= 500) && attempt === 0) { await sleep(1000); continue; }
      if (res.status !== 200) throw new Error(`Teamwork Graph answered ${res.status}`);
      try { return JSON.parse(await res.text()); } catch (e) { throw new Error('Teamwork Graph answer was not JSON'); }
    }
    throw new Error('Teamwork Graph did not answer');
  }

  // issues: done work items [{ key, id }]. Returns { available, byKey, unknown, checked, skipped, reason }.
  return async function readDelivery(cloudId, issues) {
    const all = issues.map((i) => ({ key: i.key, ari: issueAri(cloudId, i.id) }));
    const valid = all.filter((i) => i.ari);
    const items = valid.slice(0, MAX_ITEMS);
    const skipped = all.length - items.length;
    const byKey = {};
    const reasons = {};
    const unknown = [...all.filter((i) => !i.ari), ...valid.slice(MAX_ITEMS)].map((i) => i.key);
    let answered = 0;
    let unreadInItems = 0;
    let lastError = '';
    for (let i = 0; i < items.length; i += BATCH) {
      const chunk = items.slice(i, i + BATCH);
      try {
        const out = parseBatch(await ask(buildQuery(chunk)), chunk);
        if (out.error) { lastError = out.error; log('TW_TWG_ERROR', out.error); } else answered++;
        Object.assign(byKey, out.byKey);
        Object.assign(reasons, out.reasons);
        unknown.push(...out.unknown);
        unreadInItems += out.unknown.length;
      } catch (e) {
        lastError = String((e && e.message) || e).slice(0, 200);
        log('TW_TWG_ERROR', lastError);
        for (const c of chunk) reasons[c.key] = `the graph request failed (${lastError})`;
        unknown.push(...chunk.map((c) => c.key));
        unreadInItems += chunk.length;
      }
    }
    if (items.length > 0 && answered === 0) {
      return { available: false, reason: `Pull request data could not be read from the Teamwork Graph (${lastError || 'no answer'}).`, unknown, byKey: {}, reasons, checked: 0, skipped };
    }
    for (const k of unknown) if (!reasons[k]) reasons[k] = 'it was not sent (limit or invalid id)';
    return { available: true, byKey, unknown, reasons, checked: items.length - unreadInItems, skipped };
  };
}
