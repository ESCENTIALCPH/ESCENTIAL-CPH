import 'server-only';

const API = process.env.AIRTABLE_API_URL || 'https://api.airtable.com/v0';

export function config() {
  const token = process.env.AIRTABLE_TOKEN, base = process.env.AIRTABLE_BASE_ID;
  if (!token || !base) throw Object.assign(new Error('AIRTABLE_TOKEN or AIRTABLE_BASE_ID is not set'), { code: 'config' });
  return { token, base };
}

async function call(path, init = {}) {
  const { token } = config();
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(API + path, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) }, cache: 'no-store' });
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 1200 * (attempt + 1))); continue; }
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(body?.error?.message || `Airtable ${r.status}`), { code: 'airtable', status: r.status, type: body?.error?.type });
    return body;
  }
  throw Object.assign(new Error('Airtable is rate limiting requests'), { code: 'airtable', status: 429 });
}

/** All records of a table, keyed by field id. */
export async function listAll(tableId, fieldIds) {
  const { base } = config();
  const out = [];
  let offset;
  do {
    const q = new URLSearchParams({ returnFieldsByFieldId: 'true', pageSize: '100' });
    fieldIds.forEach((f) => q.append('fields[]', f));
    if (offset) q.set('offset', offset);
    const body = await call(`/${base}/${tableId}?${q}`);
    for (const r of body.records) out.push({ id: r.id, cellValuesByFieldId: r.fields || {} });
    offset = body.offset;
  } while (offset);
  return out;
}

export async function createRecords(tableId, records) {
  const { base } = config();
  const created = [];
  for (let i = 0; i < records.length; i += 10) {
    const body = await call(`/${base}/${tableId}`, { method: 'POST', body: JSON.stringify({ records: records.slice(i, i + 10).map((fields) => ({ fields })) }) });
    created.push(...body.records);
  }
  return created;
}

export async function findByName(tableId, fieldId, value) {
  const { base } = config();
  const safe = String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const q = new URLSearchParams({ maxRecords: '1', returnFieldsByFieldId: 'true', filterByFormula: `{Formula Name}="${safe}"` });
  q.append('fields[]', fieldId);
  const body = await call(`/${base}/${tableId}?${q}`);
  return body.records[0] || null;
}
