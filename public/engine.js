/* Escential Studio: data model and IFRA engine (pure functions, no DOM). */
const BASE_ID = 'appsbvHaLsOvjcqsN';
const T = {
  ing: 'tbl9rT0r8yX5ltP8P', form: 'tbl3fjz1ex4ro6nxx', comp: 'tbl00cwKhEbfOfomV', proj: 'tblywYbOb2QLMN8qI',
};
const F = {
  ing: {
    name: 'fldK3SehbvRFmydBn', lluchE: 'fldrdxAzWTKAmfRid', cas: 'fld5vhFcUJExtFRNE', cost: 'fldE2a7E0ImOR1NMg',
    cat4: 'fldraHF4mbNjyZU93', cat9: 'fld9JupduoHgPRH9w', cat10a: 'fldyiS26OD0DAbfD3', cat10b: 'fldCENNXXn4MthoBk',
    cat12: 'fldF8paq1gwMLgyYc', allergen: 'fldoD1AfaMqY93Cl0', supplier: 'fldUg6KuxptVPNAFV', syn: 'fldx7Wdh6jU4Cptu0',
    cmr: 'fldXsSF04V49MwQqX', cmrH: 'fldcFQclshdrLCQAY', missing: 'fld1vYTPFlJ5Nmmts', dil: 'fldPqq80w2c23gtBW',
    strip: 'fldzJMqKELbSmaqhX', desc: 'fldX6a6hcfgjeD3cE', note: 'fldg2pj5b0ojX4l8I', subs: 'fldj8q6BKhL98kBjA',
    restricted: 'fldwZHAw6dpF5RHoV',
  },
  form: {
    name: 'fldW2NGB8xi2mHFvL', cat: 'fldbiWWpB1GF2TfZj', dil: 'fldNa06xOnk1IP15d', status: 'fldYuUftZ84VDoJ6i',
    prod: 'fldIbRReHjwG0Lhbo', ptype: 'fld495I0Gi3dBz5Wa', ver: 'fldrDz0a63hwwPAuV', lluch: 'fldnUqb9DhKY03wBW',
    pcw: 'fldxzE7n2kKpyleSp', n: 'fldoqp1b0F1qgWCbz', projects: 'fldC2bNsQRtTwhrZH', date: 'fldSOBOC0ffnstG4X',
  },
  comp: { formula: 'fldrDPO2nLJi9Q2xD', ing: 'fldakW3XT59PrhvX2', qty: 'fld0QAUDzs0umVhha' },
  proj: {
    title: 'fldQmFZqXHAltetHt', status: 'fldI1aAkmOX1DGIos', company: 'fldBS6FZ6KSD2HwvU', contact: 'fld7sYvvuy6HNNsBo',
    deadline: 'fld1bGInqQwJHwZWo', app: 'fldW6a2ea5neKK0q5', market: 'fldL0MsAwO3VGU0lC', brief: 'fld5nqcSx0kjE7D9C',
    qty: 'fld8OEUvkeKbs7SrH', formula: 'fldEYRCgkiQLpTZ8v', type: 'fldmRhnRky4LYrFSv', trials: 'fldOMNO3TpWOd48H6',
  },
};

const CATS = [
  { k: 'cat4', n: 'Cat 4', d: 'Fine fragrance (EDP, EDT, perfume)' },
  { k: 'cat9', n: 'Cat 9', d: 'Rinse-off: hand wash, soap, shampoo' },
  { k: 'cat10a', n: 'Cat 10A', d: 'Household care, pot-pourri, oil diffuser' },
  { k: 'cat10b', n: 'Cat 10B', d: 'Room spray, aerosol' },
  { k: 'cat12', n: 'Cat 12', d: 'Candle, air care' },
];
const catByKey = (k) => CATS.find((c) => c.k === k) || CATS[0];
const catKeyFromName = (n) => (n ? String(n).toLowerCase().replace(/\s+/g, '') : 'cat4');

const MATRIX_PRESETS = [
  { id: 'edp', label: 'Eau de parfum', cat: 'cat4', dil: 18, on: true },
  { id: 'candle', label: 'Scented candle', cat: 'cat12', dil: 8, on: true },
  { id: 'spray', label: 'Room spray', cat: 'cat10b', dil: 3, on: false },
  { id: 'wash', label: 'Hand wash', cat: 'cat9', dil: 1, on: false },
  { id: 'oil', label: 'Diffuser or pot-pourri oil', cat: 'cat10a', dil: 100, on: false },
];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9% ]+/g, ' ').replace(/\s+/g, ' ').trim();
const selName = (v) => (v && typeof v === 'object' ? v.name : v) ?? '';
const numOrNull = (v) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
function fmt(n, d = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return '–';
  const r = Number(n).toFixed(d);
  return r.includes('.') ? r.replace(/\.?0+$/, '') : r;
}

function parseIngredient(rec) {
  const f = rec.cellValuesByFieldId || {};
  const g = (k) => f[F.ing[k]];
  const suppliers = (g('supplier') || []).map((s) => s.name);
  const cmr = selName(g('cmr'));
  let cmrClass = 'ok';
  if (/1A|1B/i.test(cmr)) cmrClass = 'cmr1';
  else if (/cat\s*2/i.test(cmr)) cmrClass = 'cmr2';
  else if (!cmr || /not checked/i.test(cmr)) cmrClass = 'unchecked';
  const ing = {
    id: rec.id, name: g('name') || '(unnamed)', lluchE: g('lluchE') || '', cas: g('cas') || '', cost: numOrNull(g('cost')),
    cat4: numOrNull(g('cat4')), cat9: numOrNull(g('cat9')), cat10a: numOrNull(g('cat10a')), cat10b: numOrNull(g('cat10b')),
    cat12: numOrNull(g('cat12')), allergen: !!g('allergen'), suppliers, syn: g('syn') || '', cmr, cmrClass, cmrH: g('cmrH') || '',
    missing: (g('missing') || '').trim(), usualDil: numOrNull(g('dil')), strip: numOrNull(g('strip')), desc: g('desc') || '',
    note: selName(g('note')), subs: (g('subs') || []).map((s) => ({ id: s.id, name: s.name })), restricted: !!g('restricted'),
  };
  ing.atLluch = suppliers.some((s) => /lluch/i.test(s));
  ing.atPCW = suppliers.some((s) => /^pcw/i.test(s));
  ing.key = norm(ing.name);
  ing.search = norm([ing.name, ing.cas, ing.syn, ing.desc, ing.lluchE].join(' '));
  return ing;
}

function buildIndex(list) {
  const byId = new Map(), byKey = new Map();
  list.forEach((i) => {
    byId.set(i.id, i);
    if (!byKey.has(i.key)) byKey.set(i.key, i);
    String(i.syn || '').split(/[,;/\n]+/).map(norm).filter(Boolean).forEach((s) => { if (!byKey.has(s)) byKey.set(s, i); });
  });
  return { list, byId, byKey };
}

function findIngredient(idx, text) {
  const q = norm(text);
  if (!q) return null;
  if (idx.byKey.has(q)) return idx.byKey.get(q);
  const starts = idx.list.filter((i) => i.key.startsWith(q));
  if (starts.length) return starts.sort((a, b) => a.key.length - b.key.length)[0];
  const words = q.split(' ');
  const all = idx.list.filter((i) => words.every((w) => i.search.includes(w)));
  return all.length ? all.sort((a, b) => a.key.length - b.key.length)[0] : null;
}

function searchIngredients(idx, text, limit = 8) {
  const q = norm(text);
  if (!q) return [];
  const words = q.split(' ');
  const scored = [];
  for (const i of idx.list) {
    let s = 0;
    if (i.key === q) s = 100;
    else if (i.key.startsWith(q)) s = 80;
    else if (words.every((w) => i.key.includes(w))) s = 60;
    else if (words.every((w) => i.search.includes(w))) s = 40;
    if (s) scored.push([s - i.key.length / 100, i]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map((x) => x[1]);
}

/* Lines: [{ing, name, g, dil}]. dil is the strength the material is weighed at (100 = neat).
   % of concentrate counts aromatic mass: g x dil/100 over the total weight on the scale. */
function analyze(lines, D) {
  const total = lines.reduce((s, l) => s + (Number(l.g) || 0), 0);
  const out = {
    total, D, rows: [], cats: {}, cmr1: [], cmr2: [], unchecked: [], allergens: [], unmatched: [], restricted: [],
    pyramid: { Top: 0, Heart: 0, Base: 0, Unplaced: 0 }, cost: 0, costMissing: 0, n: 0, lluch: 0, pcw: 0, filled: 0,
  };
  for (const l of lines) {
    const g = Number(l.g) || 0;
    const dil = Number(l.dil) > 0 ? Number(l.dil) : 100;
    const pc = total > 0 ? (g * dil / 100 / total) * 100 : 0;
    const ing = l.ing || null;
    out.rows.push({ line: l, g, dil, pc, ing });
    if (!g && !l.name) continue;
    out.n += 1;
    if (!ing) { if (l.name) out.unmatched.push(l.name); continue; }
    out.filled += 1;
    if (ing.cmrClass === 'cmr1') out.cmr1.push(ing.name);
    else if (ing.cmrClass === 'cmr2') out.cmr2.push(ing.name);
    else if (ing.cmrClass === 'unchecked') out.unchecked.push(ing.name);
    if (ing.allergen) out.allergens.push(ing.name);
    if (ing.restricted) out.restricted.push(ing.name);
    if (ing.atLluch) out.lluch += 1;
    if (ing.atPCW) out.pcw += 1;
    const pos = ['Top', 'Heart', 'Base'].includes(ing.note) ? ing.note : 'Unplaced';
    out.pyramid[pos] += total > 0 ? (g / total) * 100 : 0;
    if (ing.cost !== null) out.cost += (g / 1000) * ing.cost; else if (g) out.costMissing += 1;
  }
  out.costPerKg = total > 0 ? (out.cost / total) * 1000 : null;
  for (const c of CATS) {
    let max = 100, lim = null;
    const nolimit = [];
    for (const r of out.rows) {
      if (!r.ing || !r.g) continue;
      const L = r.ing[c.k];
      if (L === null) { nolimit.push(r.ing.name); continue; }
      if (L >= 100 || r.pc <= 0) continue;
      const m = (L / r.pc) * 100;
      if (m < max) { max = m; lim = r.ing.name; }
    }
    out.cats[c.k] = { max: Math.min(100, max), lim, nolimit };
  }
  return out;
}

/* Lines over their limit at dilution D in category key. */
function overLines(an, key, D) {
  const res = [];
  for (const r of an.rows) {
    if (!r.ing || !r.g) continue;
    const L = r.ing[key];
    if (L === null || L >= 100) continue;
    const used = (r.pc * D) / 100;
    if (used > L + 1e-9) res.push({ name: r.ing.name, used, limit: L, pc: r.pc });
  }
  return res.sort((a, b) => b.used / b.limit - a.used / a.limit);
}

function matrixStatus(an, key, D) {
  const c = an.cats[key];
  const known = c.lim !== null;
  const over = known && D > c.max + 1e-9;
  return { max: c.max, lim: c.lim, nolimit: c.nolimit, known, over, ok: known && !over };
}

/* Parse pasted notebook text: one line per material, name then grams. */
function parseNotebook(text, idx) {
  const out = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    let m = line.match(/^(.*?)[\s:;\t,=-]+(\d+(?:[.,]\d+)?)\s*(?:g|gr|grams?)?\s*$/i)
      || line.match(/^(\d+(?:[.,]\d+)?)\s*(?:g|gr|grams?)?[\s:;\t,=-]+(.*)$/i);
    if (!m) { out.push({ name: line, g: 0, ing: findIngredient(idx, line), dil: 100 }); continue; }
    let name = m[1], g = m[2];
    if (/^\d/.test(m[1])) { g = m[1]; name = m[2]; }
    const ing = findIngredient(idx, name);
    out.push({ name: ing ? ing.name : name.trim(), g: Number(String(g).replace(',', '.')), ing, dil: 100 });
  }
  return out;
}
