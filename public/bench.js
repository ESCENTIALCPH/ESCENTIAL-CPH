/* Formula bench: type a formula, see CMR, allergen and IFRA feedback for the chosen category and for every other application. */
const newLine = () => ({ name: '', g: '', dil: '', ing: null, ingId: null });
S.bench = { name: 'New formula', D: 18, cat: 'cat4', lines: [newLine()], alt: {}, from: null, an: null };
const B = () => S.bench;
const PRESET_DIL = Object.fromEntries(MATRIX_PRESETS.map((m) => [m.cat, m.dil]));

function benchLines() {
  const idx = S.data && S.data.idx;
  return B().lines.map((l) => {
    if (l.ingId && !l.ing && idx) l.ing = idx.byId.get(l.ingId) || null;
    return { ing: l.ing, name: l.name, g: Number(l.g) || 0, dil: Number(l.dil) > 0 ? Number(l.dil) : 100 };
  });
}
const rowHtml = (l, i) => `<tr data-i="${i}" class="${l.name && !l.ing && S.data ? 'unm' : ''}"><td class="num muted">${i + 1}</td>
  <td><input type="text" class="ingin" data-in="ing" value="${esc(l.name)}" placeholder="Type an ingredient, synonym or CAS" autocomplete="off" aria-label="Ingredient ${i + 1}"></td>
  <td><input type="number" class="g" data-in="g" value="${esc(l.g)}" step="any" min="0" placeholder="0" aria-label="Weight in grams"></td>
  <td><input type="number" class="d" data-in="dil" value="${esc(l.dil)}" step="any" min="0" placeholder="100" aria-label="Strength percent"></td>
  <td class="num" data-c="pc"></td><td class="num" data-c="fp"></td><td class="flags" data-c="fl"></td><td><button class="x" data-act="delline" title="Remove line" aria-label="Remove line ${i + 1}">×</button></td></tr>`;

function sideHtml(an) {
  const b = B(), c = catByKey(b.cat), D = Number(b.D) || 0;
  const st = matrixStatus(an, b.cat, D);
  const over = overLines(an, b.cat, D);
  let verdict;
  if (an.total <= 0) verdict = `<div class="verdict"><div class="muted">Add ingredients and weights to see the maximum dose for ${c.n}.</div></div>`;
  else if (!st.known) verdict = `<div class="verdict"><div class="muted small">Maximum dose in ${c.n}</div><div class="big">–</div><p style="margin:8px 0 0"><span class="chip warn">No limit entered</span> None of these ingredients has a ${c.n} limit in your library, so nothing can be checked yet.</p></div>`;
  else {
    const axis = Math.max(D, st.max, 0.5) * 1.25;
    verdict = `<div class="verdict"><div class="muted small">Maximum dose of this concentrate in ${c.n}</div>
      <div class="big">${fmt(st.max)}<small> %</small></div>
      <div class="track ${st.over ? 'over' : ''}" aria-hidden="true"><i style="width:${Math.min(100, (D / axis) * 100)}%"></i><b style="left:${Math.min(100, (st.max / axis) * 100)}%"></b></div>
      <div style="display:flex;justify-content:space-between" class="small"><span>Your dose <b>${fmt(D)}%</b></span><span>Limit ${fmt(st.max)}%</span></div>
      <p style="margin:10px 0 0">${st.over ? `<span class="chip bad">Over the limit</span> ` : `<span class="chip ok">Within the limit</span> `}${st.lim ? `Limited by <b>${esc(st.lim)}</b>.` : ''}</p></div>`;
  }
  const fl = [];
  if (an.cmr1.length) fl.push(['bad', '!', `CMR 1A/1B: ${esc(an.cmr1.join(', '))}`, 'Classified as carcinogenic, mutagenic or reprotoxic. Needs a decision before use.']);
  over.slice(0, 6).forEach((o) => fl.push(['bad', '!', `${esc(o.name)} exceeds ${c.n}`, `${fmt(o.used, 3)}% in the product against a limit of ${fmt(o.limit, 3)}%.`]));
  if (over.length > 6) fl.push(['bad', '!', `${over.length - 6} more ingredients over the ${c.n} limit`, '']);
  if (an.cmr2.length) fl.push(['warn', '!', `CMR 2: ${esc(an.cmr2.join(', '))}`, 'Suspected, not proven. Check the supplier SDS.']);
  if (an.unmatched.length) fl.push(['warn', '?', `${an.unmatched.length} line${an.unmatched.length > 1 ? 's' : ''} not in the library: ${esc(an.unmatched.slice(0, 4).join(', '))}${an.unmatched.length > 4 ? '…' : ''}`, 'These are ignored in every check. Pick a library name or add the material in Airtable.']);
  const nl = an.cats[b.cat].nolimit;
  if (nl.length) fl.push(['warn', '·', `${nl.length} ingredient${nl.length > 1 ? 's' : ''} without a ${c.n} limit`, `Unknown, not unrestricted: ${esc(nl.slice(0, 5).join(', '))}${nl.length > 5 ? '…' : ''}`]);
  if (an.unchecked.length) fl.push(['warn', '·', `CMR not checked on ${an.unchecked.length} ingredient${an.unchecked.length > 1 ? 's' : ''}`, esc(an.unchecked.slice(0, 5).join(', ')) + (an.unchecked.length > 5 ? '…' : '')]);
  if (an.allergens.length) fl.push(['info', 'i', `${an.allergens.length} declared allergen${an.allergens.length > 1 ? 's' : ''}`, esc(an.allergens.slice(0, 8).join(', '))]);
  if (!fl.length && an.total > 0) fl.push(['ok', '✓', 'No flags', `Everything checked against ${c.n} at ${fmt(D)}% is within limits.`]);
  const flags = `<section class="card"><header><h2>Flags for ${c.n}</h2><span class="grow"></span><span class="chip">${fl.filter((f) => f[0] === 'bad').length} critical</span></header><div class="flaglist">${fl.map((f) => `<div class="fl ${f[0]}"><span class="ic">${f[1]}</span><div>${f[2]}${f[3] ? `<small>${f[3]}</small>` : ''}</div></div>`).join('') || '<span class="muted">Nothing to check yet.</span>'}</div></section>`;
  const matrix = `<section class="card"><header><h2>Other applications</h2><span class="grow"></span><span class="small muted">Same formula, no changes</span></header><div class="tablewrap" style="max-height:none"><table class="mx"><thead><tr><th>Application</th><th class="num">Max dose</th><th class="num">Use at %</th><th>Result</th></tr></thead><tbody>
    ${CATS.map((k) => { const sel = k.k === b.cat; const dose = sel ? D : (b.alt[k.k] ?? PRESET_DIL[k.k] ?? 10); const s = matrixStatus(an, k.k, dose);
      return `<tr class="${sel ? 'sel' : ''}"><td><button class="btn ghost sm" style="height:auto;padding:0;text-align:left;font-weight:600" data-act="cat" data-k="${k.k}">${k.n}</button><div class="small muted">${k.d}</div></td>
      <td class="num">${an.total > 0 && s.known ? fmt(s.max) + '%' : '–'}</td><td class="num">${sel ? fmt(D) : `<input type="number" data-in="alt" data-k="${k.k}" value="${esc(dose)}" step="any" min="0" style="width:68px;text-align:right" aria-label="Dose in ${k.n}">`}</td>
      <td data-c="alt-${k.k}">${matrixCell(s, an.total)}</td></tr>`; }).join('')}
    </tbody></table></div></section>`;
  const p = an.pyramid, tot = Math.max(1e-9, p.Top + p.Heart + p.Base + p.Unplaced);
  const seg = (v, cl, l) => (v > 0 ? `<span class="${cl}" style="width:${(v / tot) * 100}%" title="${l} ${fmt(v, 1)}%"></span>` : '');
  const better = an.n ? (an.lluch === an.pcw ? 'Equal coverage' : an.lluch > an.pcw ? 'Lluch covers more' : 'PCW covers more') : '';
  const comp = `<section class="card"><header><h2>Composition</h2></header><div class="pad">
    <div class="pyr">${seg(p.Top, 'p-top', 'Top')}${seg(p.Heart, 'p-heart', 'Heart')}${seg(p.Base, 'p-base', 'Base')}${seg(p.Unplaced, 'p-un', 'No note position')}</div>
    <div class="legend"><span><i class="p-top"></i>Top ${fmt(p.Top, 1)}%</span><span><i class="p-heart"></i>Heart ${fmt(p.Heart, 1)}%</span><span><i class="p-base"></i>Base ${fmt(p.Base, 1)}%</span><span><i class="p-un"></i>Unplaced ${fmt(p.Unplaced, 1)}%</span></div>
    <dl class="kv" style="margin-top:14px"><dt>Total weight</dt><dd>${fmt(an.total, 3)} g</dd><dt>Lluch cost</dt><dd>${an.costPerKg === null || !an.total ? '–' : '€' + fmt(an.costPerKg) + ' per kg of concentrate'}${an.costMissing ? ` <span class="muted small">(${an.costMissing} without cost)</span>` : ''}</dd>
    <dt>Lab coverage</dt><dd>${an.n ? `Lluch ${an.lluch} of ${an.n} · PCW ${an.pcw} of ${an.n}. ${better}.` : '–'}</dd></dl></div></section>`;
  return `<section class="card">${verdict}</section>${flags}${matrix}${comp}`;
}
function matrixCell(s, total) {
  if (total <= 0) return '<span class="muted">–</span>';
  if (!s.known) return '<span class="chip warn">No limits</span>';
  return s.over ? '<span class="chip bad">Over limit</span>' : '<span class="chip ok">Fits</span>';
}

function updateRows(an) {
  const b = B(), D = Number(b.D) || 0;
  $$('#lines tr').forEach((tr) => {
    const i = +tr.dataset.i, r = an.rows[i]; if (!r) return;
    const l = b.lines[i];
    tr.classList.toggle('unm', !!(l.name && !l.ing && S.data));
    $('[data-c="pc"]', tr).textContent = r.g ? fmt(r.pc, 2) : '';
    $('[data-c="fp"]', tr).textContent = r.g ? fmt((r.pc * D) / 100, 3) : '';
    let h = '';
    const ing = r.ing;
    if (ing && r.g) {
      if (ing.cmrClass === 'cmr1') h += '<span class="flag cmr" title="CMR 1A/1B">CMR</span>';
      else if (ing.cmrClass === 'cmr2') h += '<span class="flag c2" title="CMR category 2">CMR 2</span>';
      if (ing.allergen) h += '<span class="flag al" title="Declared allergen">ALG</span>';
      const L = ing[b.cat];
      if (L === null) h += `<span class="flag nl" title="No ${catByKey(b.cat).n} limit entered">NO LIMIT</span>`;
      else if (L < 100 && (r.pc * D) / 100 > L + 1e-9) h += `<span class="flag over" title="${fmt((r.pc * D) / 100, 3)}% in product, limit ${fmt(L, 3)}%">OVER</span>`;
    }
    $('[data-c="fl"]', tr).innerHTML = h;
  });
  $('#tot').textContent = fmt(an.total, 3) + ' g';
}
const DRAFT_KEY = 'escential-studio-bench-v1';
function saveDraft() {
  try {
    const b = B();
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ name: b.name, D: b.D, cat: b.cat, lines: b.lines.map((l) => ({ name: l.name, g: l.g, dil: l.dil, ingId: l.ingId })) }));
  } catch { /* storage may be unavailable */ }
}
function loadDraft() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}'); } catch { return {}; } }
App.restore = (d) => {
  if (d && Array.isArray(d.lines) && d.lines.length) {
    Object.assign(S.bench, { name: d.name || 'New formula', D: d.D ?? 18, cat: d.cat || 'cat4' });
    S.bench.lines = d.lines.map((l) => ({ ...newLine(), ...l }));
  }
};
function updateBench() {
  const an = analyze(benchLines(), Number(B().D) || 0);
  B().an = an; saveDraft();
  updateRows(an);
  $('#side').innerHTML = sideHtml(an);
}
function setCat(k) { B().cat = k; $$('#cats button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.k === k)); updateBench(); }

App.views.bench = {
  sub: () => 'Type as you would in the notebook. Every line is checked live.',
  html() {
    const b = B();
    return `<div class="bench"><section class="card">
      <div class="head"><label class="f">Formula name<input type="text" id="bn" data-in="name" value="${esc(b.name)}"></label><label class="f">Dilution %<input type="number" id="bd" data-in="D" value="${esc(b.D)}" step="any" min="0"></label></div>
      <div class="toolbar" style="padding:10px 16px;margin:0;border-bottom:1px solid var(--line2)">
        <div class="seg" id="cats" role="group" aria-label="IFRA category to check against">${CATS.map((c) => `<button data-act="cat" data-k="${c.k}" aria-pressed="${c.k === b.cat}" title="${esc(c.d)}">${c.n}</button>`).join('')}</div>
        <span class="grow"></span><button class="btn sm" data-act="pickformula">Open formula</button><button class="btn sm" data-act="nbmodal">Paste notebook</button><button class="btn sm" data-act="copybench">Copy</button><button class="btn sm ghost" data-act="clearbench">Clear</button><button class="btn sm primary" data-act="savebench">Save to Airtable</button></div>
      <div class="tablewrap" style="max-height:calc(100vh - 330px)"><table class="lines"><thead><tr><th>#</th><th>Ingredient</th><th>Weight g</th><th>Strength %</th><th class="num">% conc.</th><th class="num">% product</th><th>Flags</th><th></th></tr></thead>
        <tbody id="lines">${b.lines.map(rowHtml).join('')}</tbody>
        <tfoot><tr><td></td><td><button class="btn sm ghost" data-act="addline">+ Add line</button></td><td class="num" id="tot" colspan="2"></td><td colspan="4"></td></tr></tfoot></table></div></section>
      <aside id="side" class="grid"></aside></div>`;
  },
  mount() { updateBench(); },
};

/* ---------- autocomplete ---------- */
const ac = { el: null, items: [], sel: 0, input: null };
function hideAc() { if (ac.el) { ac.el.remove(); ac.el = null; } ac.items = []; }
function showAc(input) {
  if (!S.data) return;
  const items = searchIngredients(S.data.idx, input.value, 8);
  if (!items.length || !input.value.trim()) { hideAc(); return; }
  ac.items = items; ac.sel = 0; ac.input = input;
  if (!ac.el) { ac.el = document.createElement('div'); ac.el.className = 'ac'; ac.el.setAttribute('role', 'listbox'); document.body.append(ac.el); }
  const r = input.getBoundingClientRect();
  ac.el.style.left = r.left + 'px'; ac.el.style.top = r.bottom + 4 + 'px'; ac.el.style.minWidth = Math.max(300, r.width) + 'px';
  paintAc();
}
function paintAc() {
  ac.el.innerHTML = ac.items.map((i, k) => `<div role="option" data-k="${k}" aria-selected="${k === ac.sel}"><span>${esc(i.name)}${i.cmrClass === 'cmr1' ? ' <span class="flag cmr">CMR</span>' : ''}</span><small>${esc(i.cas)}</small></div>`).join('');
  $$('div', ac.el).forEach((d) => d.addEventListener('mousedown', (e) => { e.preventDefault(); chooseIng(ac.input, ac.items[+d.dataset.k], true); }));
}
function chooseIng(input, ing, focusNext) {
  const tr = input.closest('tr'), i = +tr.dataset.i, l = B().lines[i];
  l.ing = ing; l.ingId = ing.id; l.name = ing.name; input.value = ing.name;
  if (l.dil === '' || l.dil === undefined) { l.dil = ing.usualDil && ing.usualDil !== 100 ? String(ing.usualDil) : ''; $('[data-in="dil"]', tr).value = l.dil; }
  hideAc(); ensureBlank(); updateBench();
  if (focusNext) $('[data-in="g"]', tr).focus();
}
function ensureBlank() {
  const ls = B().lines, last = ls[ls.length - 1];
  if (last.name || last.g !== '') { ls.push(newLine()); $('#lines').insertAdjacentHTML('beforeend', rowHtml(newLine(), ls.length - 1)); }
}
function rebuildLines() { $('#lines').innerHTML = B().lines.map(rowHtml).join(''); updateBench(); }

document.addEventListener('input', (e) => {
  if (S.route !== 'bench') return;
  const t = e.target, k = t.dataset && t.dataset.in; if (!k) return;
  const b = B();
  if (k === 'name') b.name = t.value;
  else if (k === 'D') { b.D = t.value; updateBench(); }
  else if (k === 'alt') {
    b.alt[t.dataset.k] = t.value;
    const s = matrixStatus(b.an, t.dataset.k, Number(t.value) || 0);
    $(`[data-c="alt-${t.dataset.k}"]`).innerHTML = matrixCell(s, b.an.total);
  } else {
    const tr = t.closest('tr'), l = b.lines[+tr.dataset.i];
    if (k === 'ing') {
      l.name = t.value; l.ing = null; l.ingId = null;
      const ex = S.data && S.data.idx.byKey.get(norm(t.value));
      if (ex) { l.ing = ex; l.ingId = ex.id; }
      showAc(t); ensureBlank(); updateBench();
    } else if (k === 'g') { l.g = t.value; ensureBlank(); updateBench(); }
    else if (k === 'dil') { l.dil = t.value; updateBench(); }
  }
});
document.addEventListener('keydown', (e) => {
  if (S.route !== 'bench' || !ac.el || !e.target.matches('.ingin')) return;
  if (e.key === 'ArrowDown') { ac.sel = (ac.sel + 1) % ac.items.length; paintAc(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { ac.sel = (ac.sel - 1 + ac.items.length) % ac.items.length; paintAc(); e.preventDefault(); }
  else if (e.key === 'Enter') { chooseIng(e.target, ac.items[ac.sel], true); e.preventDefault(); }
  else if (e.key === 'Escape') hideAc();
});
document.addEventListener('focusin', (e) => { if (S.route === 'bench' && e.target.matches && e.target.matches('.ingin')) showAc(e.target); });
document.addEventListener('focusout', (e) => {
  if (S.route !== 'bench' || !e.target.matches || !e.target.matches('.ingin')) return;
  setTimeout(() => {
    hideAc();
    const tr = e.target.closest('tr'); if (!tr || !tr.isConnected) return;
    const l = B().lines[+tr.dataset.i];
    if (l && l.name && !l.ing && S.data) { const f = findIngredient(S.data.idx, l.name); if (f) { l.ing = f; l.ingId = f.id; l.name = f.name; e.target.value = f.name; updateBench(); } }
  }, 120);
});

/* ---------- actions ---------- */
function roundG(g) { return String(Math.round(g * 1000) / 1000); }
const bench = App.bench = {
  loadLines(name, lines, D, cat) {
    const b = B();
    b.name = name; b.D = D; b.cat = cat; b.alt = {};
    b.lines = lines.map((l) => ({ name: l.name, g: roundG(l.g), dil: l.dil && l.dil !== 100 ? String(l.dil) : '', ing: l.ing || null, ingId: l.ing ? l.ing.id : null }));
    b.lines.push(newLine());
    if (S.route === 'bench') render(); else go('bench');
  },
  openFormula(id) { const f = S.data.formById.get(id); if (!f) return; this.loadLines(f.name + (f.ver ? ' ' + f.ver : ''), f.lines, f.dil || 18, f.cat); B().from = id; },
  addIngredient(id) {
    const ing = S.data.idx.byId.get(id), b = B();
    const last = b.lines[b.lines.length - 1];
    const l = { name: ing.name, g: '', dil: ing.usualDil && ing.usualDil !== 100 ? String(ing.usualDil) : '', ing, ingId: ing.id };
    if (!last.name && last.g === '') b.lines[b.lines.length - 1] = l; else b.lines.push(l);
    b.lines.push(newLine());
    if (S.route === 'bench') render(); else go('bench');
  },
};
App.actions = Object.assign(App.actions || {}, {
  cat(t) { if (S.route === 'bench') setCat(t.dataset.k); },
  addline() { B().lines.push(newLine()); $('#lines').insertAdjacentHTML('beforeend', rowHtml(newLine(), B().lines.length - 1)); $$('.ingin').pop().focus(); },
  delline(t) { const i = +t.closest('tr').dataset.i; B().lines.splice(i, 1); if (!B().lines.length) B().lines.push(newLine()); rebuildLines(); },
  clearbench() { Object.assign(S.bench, { name: 'New formula', lines: [newLine()], alt: {}, from: null }); render(); },
  pickformula() {
    const list = (q) => S.data.forms.filter((f) => !q || norm(f.name).includes(norm(q))).map((f) => `<tr class="click" data-act="openformula" data-id="${f.id}"><td><b>${esc(f.name)}</b></td><td>${esc(f.catName)}</td><td class="num">${f.lines.length} lines</td></tr>`).join('');
    modal(`<h2 style="font:600 20px var(--f-display)">Open a formula</h2><input type="search" id="pfq" placeholder="Search formulas" autofocus><div class="tablewrap" style="max-height:50vh"><table><tbody id="pflist">${list('')}</tbody></table></div>`);
    $('#pfq').addEventListener('input', (e) => { $('#pflist').innerHTML = list(e.target.value); });
  },
  nbmodal() {
    modal(`<h2 style="font:600 20px var(--f-display)">Paste from your notebook</h2><p class="muted" style="margin:0">One material per line, name then grams. Names are matched to your library, including synonyms.</p>
      <textarea id="nbtext" rows="10" placeholder="Hedione 120&#10;Iso E Super 85.5&#10;Linalool  40" autofocus></textarea>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="nbadd">Add to bench</button></div>`);
  },
  nbadd() {
    const parsed = parseNotebook($('#nbtext').value, S.data.idx), b = B();
    if (!parsed.length) { closeOverlay(); return; }
    if (!b.lines[b.lines.length - 1].name && b.lines[b.lines.length - 1].g === '') b.lines.pop();
    parsed.forEach((p) => b.lines.push({ name: p.name, g: p.g ? roundG(p.g) : '', dil: '', ing: p.ing, ingId: p.ing ? p.ing.id : null }));
    b.lines.push(newLine()); closeOverlay(); rebuildLines();
  },
  savebench() {
    const b = B(), ls = benchLines().filter((l) => l.name || l.g), probs = [];
    if (!ls.length) probs.push('Add at least one ingredient.');
    const unm = ls.filter((l) => l.name && !l.ing).map((l) => l.name);
    if (unm.length) probs.push(`Not in the library, pick a library name or remove: ${unm.join(', ')}.`);
    if (ls.some((l) => l.ing && !(l.g > 0))) probs.push('Every ingredient needs a weight above zero.');
    if (!(Number(b.D) > 0 && Number(b.D) <= 100)) probs.push('Set a dilution between 0 and 100.');
    if (!String(b.name).trim()) probs.push('Give the formula a name.');
    else if (S.data.forms.some((f) => norm(f.name) === norm(b.name))) probs.push('A formula with this name already exists. Choose another name; saving never overwrites.');
    const an = b.an || analyze(benchLines(), Number(b.D) || 0), st = matrixStatus(an, b.cat, Number(b.D) || 0);
    const warn = [];
    if (an.cmr1.length) warn.push('Contains CMR 1A/1B: ' + esc(an.cmr1.join(', ')));
    if (st.over) warn.push(`Over the ${catByKey(b.cat).n} limit at ${fmt(b.D)}% (max ${fmt(st.max)}%).`);
    modal(`<h2 style="font:600 20px var(--f-display)">Save to Airtable</h2>
      ${probs.length ? `<div class="banner bad" style="margin:0"><div class="grow">${probs.map(esc).join('<br>')}</div></div><div style="text-align:right"><button class="btn" data-act="close">Close</button></div>` : `
      <dl class="kv"><dt>Formula</dt><dd><b>${esc(b.name)}</b></dd><dt>Category</dt><dd>${catByKey(b.cat).n} at ${fmt(b.D)}%</dd><dt>Lines</dt><dd>${ls.length} ingredients, ${fmt(an.total, 3)} g scaled to 1000 g</dd><dt>Status</dt><dd>Draft, as a new formula</dd></dl>
      ${warn.length ? `<div class="banner warn" style="margin:0"><div class="grow">${warn.join('<br>')}<br>It can still be saved as a draft.</div></div>` : ''}
      <p class="muted small" style="margin:0">Creates a new formula and its component lines. Nothing existing is changed. Airtable then calculates its compliance.</p>
      <div id="saveerr" class="banner bad" style="margin:0" hidden></div>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-act="close">Cancel</button><button class="btn primary" id="confirmsave" data-act="confirmsave">Save draft</button></div>`}`);
  },
  async confirmsave(t) {
    const b = B(), ls = benchLines().filter((l) => l.ing && l.g > 0), btn = $('#confirmsave'), err = $('#saveerr');
    btn.disabled = true; btn.textContent = 'Saving…'; err.hidden = true;
    const weak = ls.filter((l) => l.dil !== 100).map((l) => `${l.ing.name} weighed at ${fmt(l.dil)}%`);
    try {
      const r = await fetch('/api/formulas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({
        name: b.name.trim(), category: catByKey(b.cat).n, dilution: Number(b.D), lines: ls.map((l) => ({ ingId: l.ing.id, ingName: l.ing.name, g: l.g })),
        notes: weak.length ? 'Line strengths on the bench: ' + weak.join('; ') + '. Airtable counts every line as neat.' : '',
      }) });
      if (r.status === 401) { location.href = '/login'; return; }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { err.textContent = j.message || 'Could not save. Try again.'; err.hidden = false; btn.disabled = false; btn.textContent = 'Save draft'; if (j.formulaId) { await loadData(true); } return; }
      closeOverlay(); await loadData(true);
      modal(`<h2 style="font:600 20px var(--f-display)">Saved</h2><p style="margin:0">${esc(b.name)} is in Airtable as a draft with ${j.lines} ingredient lines.</p>
        <div style="display:flex;gap:8px;justify-content:flex-end"><a class="btn" href="https://airtable.com/${BASE_ID}/${T.form}/${j.formulaId}" target="_blank" rel="noopener">Open in Airtable</a><button class="btn primary" data-act="close">Done</button></div>`);
    } catch { err.textContent = 'Could not reach the server. Check your connection and try again.'; err.hidden = false; btn.disabled = false; btn.textContent = 'Save draft'; }
  },
  async copybench() {
    const b = B(), an = b.an || analyze(benchLines(), Number(b.D) || 0), st = matrixStatus(an, b.cat, Number(b.D) || 0);
    const txt = `${b.name}\n${catByKey(b.cat).n} at ${fmt(b.D)}%${st.known ? `, max dose ${fmt(st.max)}%` : ''}\n\n` + b.lines.filter((l) => l.name).map((l) => `${l.name}\t${l.g || 0} g`).join('\n') + `\n\nTotal\t${fmt(an.total, 3)} g`;
    try { await navigator.clipboard.writeText(txt); const bt = $('[data-act="copybench"]'); bt.textContent = 'Copied'; setTimeout(() => { bt.textContent = 'Copy'; }, 1500); }
    catch { modal(`<h2 style="font:600 20px var(--f-display)">Copy this formula</h2><textarea rows="12" readonly>${esc(txt)}</textarea><div style="text-align:right"><button class="btn" data-act="close">Close</button></div>`); }
  },
});
