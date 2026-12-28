/* Escential Studio: shell, data loading and the Overview, Library, Formulas and Projects screens. */
const App = { views: {}, S: null };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const S = App.S = {
  route: 'overview', loading: true, err: null, syncedAt: null, progress: '', me: '',
  data: null,
  lib: { q: '', sup: 'all', cmr: 'all', note: 'all', gaps: false },
  forms: { q: '' },
};

const ICONS = {
  overview: '<path d="M4 13h6V4H4zM14 20h6V11h-6zM14 4h6v4h-6zM4 20h6v-3H4z"/>',
  bench: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>',
  library: '<path d="M5 4h4v16H5zM11 4h4v16h-4zM17.5 5l3 .8-3.6 14.2-3-.8"/>',
  formulas: '<path d="M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6"/>',
  projects: '<path d="M3 6h5v12H3zM10 6h5v8h-5zM17 6h4v5h-4z"/>',
  agent: '<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/>',
};
const ROUTES = [
  ['overview', 'Overview'], ['bench', 'Formula bench'], ['library', 'Ingredient library'], ['formulas', 'Formulas'],
  ['projects', 'Projects'],
];

/* ---------- data ---------- */
function payloadOf(r) {
  let p = r && r.payload;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch { p = null; } }
  if (p && typeof p === 'object') return p;
  const t = (r.content || []).find((c) => c.type === 'text');
  if (t) { try { return JSON.parse(t.text); } catch { /* fall through */ } }
  throw { code: 'transform_error', message: 'Airtable returned data in an unexpected shape.' };
}

async function loadData(refresh) {
  S.loading = true; S.err = null; S.progress = 'Loading Airtable'; render();
  try {
    const res = await fetch('/api/data', { cache: 'no-store', credentials: 'same-origin' });
    if (res.status === 401 || res.redirected) { location.href = '/login'; return; }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw { code: body.error || 'error', status: body.status, message: body.message || '' };
    const ingR = body.ingredients, formR = body.formulas, compR = body.components, projR = body.projects;
    const ings = ingR.map(parseIngredient).sort((a, b) => a.name.localeCompare(b.name));
    const idx = buildIndex(ings);
    const compsByFormula = new Map();
    for (const c of compR) {
      const f = c.cellValuesByFieldId;
      const fid = (f[F.comp.formula] || [])[0]?.id;
      if (!fid) continue;
      const il = (f[F.comp.ing] || [])[0];
      const arr = compsByFormula.get(fid) || [];
      arr.push({ ingId: il?.id || null, ingName: il?.name || '', g: numOrNull(f[F.comp.qty]) || 0 });
      compsByFormula.set(fid, arr);
    }
    const forms = formR.map((r) => {
      const f = r.cellValuesByFieldId;
      const o = {
        id: r.id, name: f[F.form.name] || '(unnamed)', cat: catKeyFromName(selName(f[F.form.cat])), catName: selName(f[F.form.cat]),
        dil: numOrNull(f[F.form.dil]), status: selName(f[F.form.status]), prod: selName(f[F.form.prod]), ptype: selName(f[F.form.ptype]),
        ver: f[F.form.ver] || '', lluch: numOrNull(f[F.form.lluch]), pcw: numOrNull(f[F.form.pcw]), n: numOrNull(f[F.form.n]),
        projects: (f[F.form.projects] || []).map((p) => p.name), date: f[F.form.date] || '',
      };
      const comps = compsByFormula.get(r.id) || [];
      o.lines = comps.map((c) => ({ ing: idx.byId.get(c.ingId) || null, name: idx.byId.get(c.ingId)?.name || c.ingName || '(unlinked)', g: c.g, dil: 100 }))
        .sort((a, b) => b.g - a.g);
      o.an = analyze(o.lines, o.dil || 100);
      return o;
    }).sort((a, b) => a.name.localeCompare(b.name));
    const projs = projR.map((r) => {
      const f = r.cellValuesByFieldId, p = F.proj;
      return {
        id: r.id, title: f[p.title] || '(untitled)', status: selName(f[p.status]) || 'No status', company: f[p.company] || '', contact: f[p.contact] || '',
        deadline: f[p.deadline] || '', app: (f[p.app] || []).map(selName), market: (f[p.market] || []).map(selName), brief: f[p.brief] || '',
        qty: f[p.qty] || '', formulas: (f[p.formula] || []).map((x) => ({ id: x.id, name: x.name })), type: selName(f[p.type]),
        trials: (f[p.trials] || []).length,
      };
    });
    S.data = { idx, ings, forms, projs, formById: new Map(forms.map((f) => [f.id, f])) };
    S.syncedAt = new Date(body.syncedAt || Date.now());
  } catch (e) { S.err = e; }
  S.loading = false; S.progress = '';
  render();
}

function errorBanner(e) {
  const c = e && e.code, st = e && e.status;
  let msg, retry = true;
  if (c === 'config') { msg = 'The server is missing its Airtable settings (AIRTABLE_TOKEN or AIRTABLE_BASE_ID). Add them in Vercel, then redeploy.'; retry = false; }
  else if (c === 'airtable' && (st === 401 || st === 403)) { msg = 'Airtable refused the token. Check that it has read access to this base and has not expired.'; retry = false; }
  else if (c === 'airtable' && st === 429) msg = 'Airtable is rate limiting requests. Wait a minute, then try again.';
  else msg = `Could not load Airtable data. ${esc((e && e.message) || '')}`;
  return `<div class="banner bad"><div class="grow"><b>Data not loaded.</b> ${msg}</div>${retry ? '<button class="btn" data-act="refresh">Try again</button>' : ''}</div>`;
}

/* ---------- shell ---------- */
function renderNav() {
  $('#nav').innerHTML = ROUTES.map(([k, l]) => {
    let n = '';
    if (S.data) {
      if (k === 'library') n = S.data.ings.length; else if (k === 'formulas') n = S.data.forms.length;
      else if (k === 'projects') n = S.data.projs.length;
    }
    return `<button class="nav" data-act="go" data-r="${k}" ${S.route === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24">${ICONS[k]}</svg><span>${l}</span><span class="count">${n}</span></button>`;
  }).join('');
  $('#who').innerHTML = `<b>${esc(S.me || 'Signed in')}</b><a href="/api/auth/signout" style="color:inherit">Sign out</a>`;
}
function renderTop() {
  const v = App.views[S.route];
  const title = ROUTES.find((r) => r[0] === S.route)[1];
  let status;
  if (S.loading) status = `<span class="chip info"><span class="spin"></span>${esc(S.progress || 'Loading Airtable')}</span>`;
  else if (S.err) status = '<span class="chip bad"><span class="dot"></span>Airtable not loaded</span>';
  else status = `<span class="chip ok"><span class="dot"></span>Airtable synced ${S.syncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>`;
  $('#top').innerHTML = `<h1>${esc(title)}</h1><span class="sub">${esc(v && v.sub ? v.sub() : '')}</span><span class="grow"></span>${status}<button class="btn" data-act="refresh" ${S.loading ? 'disabled' : ''}>Refresh</button>`;
}
function render() {
  renderNav(); renderTop();
  const host = $('#content'), v = App.views[S.route];
  if (S.loading && !S.data) { host.innerHTML = '<div class="empty"><span class="spin"></span><p>Loading your ingredients, formulas and projects from Airtable.</p></div>'; return; }
  if (S.err && !S.data) { host.innerHTML = errorBanner(S.err); return; }
  host.innerHTML = (S.err ? errorBanner(S.err) : '') + v.html();
  if (v.mount) v.mount(host);
  host.scrollTop = 0;
}
function go(r) { if (location.hash !== '#' + r) location.hash = r; else { S.route = r; render(); } }
function route() {
  const h = location.hash.replace('#', '');
  S.route = App.views[h] ? h : 'overview';
  render();
}

function drawer(html) { closeOverlay(); const d = document.createElement('div'); d.className = 'scrim'; d.id = 'overlay'; d.innerHTML = `<div class="drawer" role="dialog" aria-modal="true">${html}</div>`; document.body.append(d); d.addEventListener('mousedown', (e) => { if (e.target === d) closeOverlay(); }); return d; }
function modal(html) { closeOverlay(); const d = document.createElement('div'); d.className = 'scrim center'; d.id = 'overlay'; d.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`; document.body.append(d); d.addEventListener('mousedown', (e) => { if (e.target === d) closeOverlay(); }); return d; }
function closeOverlay() { $('#overlay')?.remove(); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeOverlay(); });

/* ---------- shared bits ---------- */
const cmrChip = (i) => ({ cmr1: '<span class="chip bad">CMR 1A/1B</span>', cmr2: '<span class="chip warn">CMR 2</span>', unchecked: '<span class="chip">Not checked</span>', ok: '<span class="chip ok">No CMR</span>' }[i.cmrClass]);
const supChips = (i) => (i.atLluch ? '<span class="chip acc">Lluch</span> ' : '') + (i.atPCW ? '<span class="chip info">PCW</span>' : '') || '<span class="muted small">none</span>';
const lim = (v) => (v === null ? '<span class="muted">–</span>' : fmt(v, 3));

/* ---------- Overview ---------- */
App.views.overview = {
  sub: () => 'Studio at a glance',
  html() {
    const d = S.data;
    const open = d.projs.filter((p) => !/closed|invoiced/i.test(p.status));
    const unchecked = d.ings.filter((i) => i.cmrClass === 'unchecked').length;
    const incomplete = d.ings.filter((i) => i.missing).length;
    const flagged = d.forms.filter((f) => {
      if (!f.lines.length) return false;
      const s = matrixStatus(f.an, f.cat, f.dil || 100);
      return s.over || f.an.cmr1.length;
    });
    const gaps = d.ings.filter((i) => i.missing).slice(0, 8);
    const order = ['New brief', 'In progress', 'Awaiting feedback', 'Formula approved'];
    const rank = (s) => { const i = order.indexOf(s); return i < 0 ? 9 : i; };
    return `<div class="grid">
      <div class="grid kpis">
        <div class="card kpi"><div class="v">${open.length}</div><div class="l">Open projects</div></div>
        <div class="card kpi"><div class="v">${d.forms.length}</div><div class="l">Formulas</div></div>
        <div class="card kpi"><div class="v">${d.ings.length}</div><div class="l">Ingredients</div></div>
        <div class="card kpi ${flagged.length ? 'attn' : ''}"><div class="v">${flagged.length}</div><div class="l">Formulas over a limit or with CMR 1A/1B</div></div>
        <div class="card kpi ${unchecked ? 'attn' : ''}"><div class="v">${unchecked}</div><div class="l">Ingredients with CMR not checked</div></div>
        <div class="card kpi ${incomplete ? 'attn' : ''}"><div class="v">${incomplete}</div><div class="l">Ingredients with data still missing</div></div>
      </div>
      <div class="grid two">
        <section class="card"><header><h2>Open projects</h2><span class="grow"></span><button class="btn sm" data-act="go" data-r="projects">Board</button></header>
          <div class="tablewrap" style="max-height:420px"><table><thead><tr><th>Project</th><th>Client</th><th>Status</th><th>Deadline</th></tr></thead><tbody>
          ${open.sort((a, b) => rank(a.status) - rank(b.status)).map((p) => `<tr class="click" data-act="proj" data-id="${p.id}"><td><b>${esc(p.title)}</b></td><td>${esc(p.company)}</td><td><span class="chip">${esc(p.status)}</span></td><td class="muted">${esc(p.deadline)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No open projects.</td></tr>'}
          </tbody></table></div></section>
        <section class="card"><header><h2>Formulas to review</h2></header>
          <div class="pad" style="display:flex;flex-direction:column;gap:8px">
          ${flagged.length ? flagged.map((f) => { const s = matrixStatus(f.an, f.cat, f.dil || 100); return `<button class="pc" data-act="openformula" data-id="${f.id}"><b>${esc(f.name)}</b><span class="small muted">${esc(f.catName)} at ${fmt(f.dil || 100)}%. ${s.over ? `Max dose ${fmt(s.max)}%, limited by ${esc(s.lim)}.` : ''} ${f.an.cmr1.length ? 'CMR 1A/1B: ' + esc(f.an.cmr1.join(', ')) : ''}</span></button>`; }).join('') : '<span class="muted">Every formula with a limit entered fits its own category and dilution.</span>'}
          </div></section>
      </div>
      <section class="card"><header><h2>Library gaps</h2><span class="grow"></span><button class="btn sm" data-act="libgaps">See all ${incomplete}</button></header>
        <div class="tablewrap" style="max-height:300px"><table><tbody>${gaps.map((i) => `<tr class="click" data-act="ing" data-id="${i.id}"><td><b>${esc(i.name)}</b></td><td class="muted">${esc(i.missing)}</td></tr>`).join('')}</tbody></table></div></section>
    </div>`;
  },
};

/* ---------- Library ---------- */
function libFiltered() {
  const L = S.lib, q = norm(L.q);
  return S.data.ings.filter((i) => {
    if (q && !q.split(' ').every((w) => i.search.includes(w))) return false;
    if (L.sup === 'lluch' && !i.atLluch) return false;
    if (L.sup === 'pcw' && !i.atPCW) return false;
    if (L.sup === 'none' && (i.atLluch || i.atPCW)) return false;
    if (L.cmr !== 'all' && i.cmrClass !== L.cmr) return false;
    if (L.note !== 'all' && i.note !== L.note) return false;
    if (L.gaps && !i.missing) return false;
    return true;
  });
}
function libRows() {
  const rows = libFiltered();
  $('#libcount').textContent = `${rows.length} of ${S.data.ings.length}`;
  $('#libbody').innerHTML = rows.slice(0, 500).map((i) => `<tr class="click" data-act="ing" data-id="${i.id}">
    <td><b>${esc(i.name)}</b>${i.desc ? `<div class="small muted">${esc(i.desc)}</div>` : ''}</td><td class="muted small">${esc(i.cas)}</td><td>${esc(i.note) || '<span class="muted">–</span>'}</td>
    ${CATS.map((c) => `<td class="num">${lim(i[c.k])}</td>`).join('')}<td>${cmrChip(i)}</td><td>${i.allergen ? '<span class="chip info">Allergen</span>' : ''}</td><td>${supChips(i)}</td><td class="num">${i.cost === null ? '–' : '€' + fmt(i.cost)}</td></tr>`).join('')
    + (rows.length > 500 ? '<tr><td colspan="13" class="muted">Showing the first 500. Narrow the search to see the rest.</td></tr>' : '');
}
App.views.library = {
  sub: () => 'IFRA limits are the maximum % in the finished product',
  html() {
    const L = S.lib;
    const sel = (id, opts, val) => `<select id="${id}">${opts.map(([v, l]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    return `<div class="toolbar"><input type="search" id="libq" placeholder="Search name, CAS, synonym or odour" value="${esc(L.q)}" style="width:300px">
      ${sel('libsup', [['all', 'Any supplier'], ['lluch', 'At Lluch'], ['pcw', 'At PCW'], ['none', 'No supplier linked']], L.sup)}
      ${sel('libcmr', [['all', 'Any CMR status'], ['cmr1', 'CMR 1A/1B'], ['cmr2', 'CMR 2'], ['unchecked', 'Not checked'], ['ok', 'No CMR']], L.cmr)}
      ${sel('libnote', [['all', 'Any note'], ['Top', 'Top'], ['Heart', 'Heart'], ['Base', 'Base']], L.note)}
      <label class="small"><input type="checkbox" id="libgaps" ${L.gaps ? 'checked' : ''}> Data missing</label>
      <span class="grow"></span><span class="muted" id="libcount"></span></div>
      <section class="card"><div class="tablewrap"><table><thead><tr><th>Ingredient</th><th>CAS</th><th>Note</th>${CATS.map((c) => `<th class="num">${c.n} %</th>`).join('')}<th>CMR</th><th></th><th>Supplier</th><th class="num">Cost/kg</th></tr></thead><tbody id="libbody"></tbody></table></div></section>`;
  },
  mount() {
    libRows();
    const L = S.lib;
    $('#libq').addEventListener('input', (e) => { L.q = e.target.value; libRows(); });
    [['libsup', 'sup'], ['libcmr', 'cmr'], ['libnote', 'note']].forEach(([id, k]) => $('#' + id).addEventListener('change', (e) => { L[k] = e.target.value; libRows(); }));
    $('#libgaps').addEventListener('change', (e) => { L.gaps = e.target.checked; libRows(); });
  },
};
function ingDrawer(id) {
  const i = S.data.idx.byId.get(id); if (!i) return;
  drawer(`<div style="display:flex;justify-content:space-between;gap:10px"><div><h2 style="font:600 22px var(--f-display)">${esc(i.name)}</h2><div class="muted small">${esc(i.cas) || 'No CAS yet'}${i.lluchE ? ' · Lluch ' + esc(i.lluchE) : ''}</div></div><button class="btn ghost" data-act="close">Close</button></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${cmrChip(i)}${i.allergen ? '<span class="chip info">Allergen</span>' : ''}${i.restricted ? '<span class="chip warn">Restricted somewhere</span>' : ''}${supChips(i)}</div>
    ${i.desc ? `<p style="margin:0">${esc(i.desc)}</p>` : ''}
    <dl class="kv"><dt>Note position</dt><dd>${esc(i.note) || '–'}</dd><dt>Usual dilution</dt><dd>${i.usualDil === null ? '–' : fmt(i.usualDil) + '%'}</dd><dt>Strip life</dt><dd>${i.strip === null ? '–' : fmt(i.strip) + ' days'}</dd>
    <dt>Cost</dt><dd>${i.cost === null ? '–' : '€' + fmt(i.cost) + ' / kg (Lluch)'}</dd><dt>Synonyms</dt><dd>${esc(i.syn) || '–'}</dd><dt>CMR statements</dt><dd>${esc(i.cmrH) || '–'}</dd>
    <dt>Substitutes</dt><dd>${i.subs.map((s) => `<a href="#" data-act="ing" data-id="${s.id}">${esc(s.name)}</a>`).join(', ') || '–'}</dd><dt>Still missing</dt><dd>${esc(i.missing) || 'Nothing'}</dd></dl>
    <div><h3 class="small muted" style="text-transform:uppercase;letter-spacing:.07em;margin-bottom:6px">IFRA maximum in finished product</h3>
    <table>${CATS.map((c) => `<tr><td>${c.n}<div class="small muted">${c.d}</div></td><td class="num">${i[c.k] === null ? '<span class="muted">no limit entered</span>' : fmt(i[c.k], 3) + ' %'}</td></tr>`).join('')}</table></div>
    <button class="btn primary" data-act="addtobench" data-id="${i.id}">Add to formula bench</button>`);
}

/* ---------- Formulas ---------- */
App.views.formulas = {
  sub: () => 'Checked against each formula’s own category and dilution',
  html() {
    const q = norm(S.forms.q);
    const rows = S.data.forms.filter((f) => !q || norm(f.name + ' ' + f.projects.join(' ')).includes(q));
    return `<div class="toolbar"><input type="search" id="formq" placeholder="Search formulas or projects" value="${esc(S.forms.q)}" style="width:300px"><span class="grow"></span><span class="muted">${rows.length} formulas</span></div>
    <section class="card"><div class="tablewrap"><table><thead><tr><th>Formula</th><th>Category</th><th class="num">Dilution</th><th class="num">Max dose</th><th>IFRA</th><th class="num">Lines</th><th class="num">Lluch</th><th class="num">PCW</th><th>Status</th><th>Project</th></tr></thead><tbody>
    ${rows.map((f) => { const s = f.lines.length ? matrixStatus(f.an, f.cat, f.dil || 100) : null;
      const pill = !s ? '<span class="chip">No lines</span>' : !s.known ? '<span class="chip warn">No limits entered</span>' : s.over ? '<span class="chip bad">Over limit</span>' : '<span class="chip ok">Within limits</span>';
      return `<tr class="click" data-act="openformula" data-id="${f.id}"><td><b>${esc(f.name)}</b>${f.ver ? ` <span class="muted small">${esc(f.ver)}</span>` : ''}</td><td>${esc(f.catName) || '–'}</td><td class="num">${f.dil === null ? '–' : fmt(f.dil) + '%'}</td>
      <td class="num">${s && s.known ? fmt(s.max) + '%' : '–'}</td><td>${pill}</td><td class="num">${f.lines.length}</td><td class="num">${f.lluch === null ? '–' : fmt(f.lluch, 0) + '%'}</td><td class="num">${f.pcw === null ? '–' : fmt(f.pcw, 0) + '%'}</td>
      <td>${f.status ? `<span class="chip">${esc(f.status)}</span>` : ''}</td><td class="small muted">${esc(f.projects.join(', '))}</td></tr>`; }).join('')}
    </tbody></table></div></section>`;
  },
  mount() { $('#formq').addEventListener('input', (e) => { S.forms.q = e.target.value; const p = e.target.selectionStart; render(); const el = $('#formq'); el.focus(); el.setSelectionRange(p, p); }); },
};

/* ---------- Projects ---------- */
App.views.projects = {
  sub: () => 'Briefs, status and linked formulas',
  html() {
    const pref = ['New brief', 'In progress', 'Awaiting feedback', 'Formula approved', 'Ready to invoice', 'Invoiced', 'Closed'];
    const seen = [...new Set(S.data.projs.map((p) => p.status))];
    const cols = [...pref.filter((s) => seen.includes(s)), ...seen.filter((s) => !pref.includes(s))];
    return `<div class="board">${cols.map((c) => { const ps = S.data.projs.filter((p) => p.status === c); return `<div class="col"><h3><span>${esc(c)}</span><span>${ps.length}</span></h3>
      ${ps.map((p) => `<button class="pc" data-act="proj" data-id="${p.id}"><b>${esc(p.title)}</b><span class="small muted">${esc(p.company)}${p.deadline ? ' · ' + esc(p.deadline) : ''}</span>
      ${p.app.length ? `<span>${p.app.map((a) => `<span class="chip">${esc(a)}</span>`).join(' ')}</span>` : ''}${p.brief ? `<span class="brief">${esc(p.brief)}</span>` : ''}</button>`).join('')}</div>`; }).join('')}</div>`;
  },
};
function projDrawer(id) {
  const p = S.data.projs.find((x) => x.id === id); if (!p) return;
  drawer(`<div style="display:flex;justify-content:space-between;gap:10px"><div><h2 style="font:600 22px var(--f-display)">${esc(p.title)}</h2><div class="muted small">${esc(p.company)}${p.contact ? ' · ' + esc(p.contact) : ''}</div></div><button class="btn ghost" data-act="close">Close</button></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><span class="chip acc">${esc(p.status)}</span>${p.type ? `<span class="chip">${esc(p.type)}</span>` : ''}${p.app.map((a) => `<span class="chip">${esc(a)}</span>`).join('')}${p.market.map((a) => `<span class="chip info">${esc(a)}</span>`).join('')}</div>
    <dl class="kv"><dt>Deadline</dt><dd>${esc(p.deadline) || '–'}</dd><dt>Quantity</dt><dd>${esc(p.qty) || '–'}</dd><dt>Trials</dt><dd>${p.trials}</dd></dl>
    <div><h3 class="small muted" style="text-transform:uppercase;letter-spacing:.07em;margin-bottom:6px">Scent brief</h3><p style="margin:0;white-space:pre-wrap">${esc(p.brief) || 'No brief written.'}</p></div>
    <div><h3 class="small muted" style="text-transform:uppercase;letter-spacing:.07em;margin-bottom:6px">Formulas</h3>${p.formulas.map((f) => `<button class="btn" style="margin:0 6px 6px 0" data-act="openformula" data-id="${f.id}">${esc(f.name)}</button>`).join('') || '<span class="muted">None linked yet.</span>'}</div>`);
}

/* ---------- events ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act, id = t.dataset.id;
  if (a === 'go') go(t.dataset.r);
  else if (a === 'refresh') loadData(true);
  else if (a === 'close') closeOverlay();
  else if (a === 'ing') { e.preventDefault(); ingDrawer(id); }
  else if (a === 'proj') projDrawer(id);
  else if (a === 'libgaps') { S.lib = { q: '', sup: 'all', cmr: 'all', note: 'all', gaps: true }; go('library'); }
  else if (a === 'openformula') { closeOverlay(); App.bench.openFormula(id); }
  else if (a === 'addtobench') { closeOverlay(); App.bench.addIngredient(id); }
  else if (App.actions && App.actions[a]) App.actions[a](t, e);
});

App.boot = async function () {
  window.addEventListener('hashchange', route);
  try {
    const r = await fetch('/api/auth/session', { credentials: 'same-origin' });
    const j = await r.json();
    S.me = (j && j.user && (j.user.name || j.user.email)) || '';
  } catch { /* the name is optional */ }
  if (App.restore) App.restore(loadDraft());
  route(); loadData(false);
};
