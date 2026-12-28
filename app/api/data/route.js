import { auth } from '@/auth';
import { listAll } from '@/lib/airtable';
import { T, F } from '@/lib/schema';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Airtable returns linked records as bare ids. The studio screens expect {id, name}, so names are resolved here.
const link = (ids, names) => (ids || []).map((id) => ({ id, name: names.get(id) || '' }));

export async function GET() {
  const session = await auth();
  if (!session?.user) return Response.json({ error: 'unauthenticated' }, { status: 401 });
  try {
    const [ings, forms, comps, projs, sups] = await Promise.all([
      listAll(T.ing, Object.values(F.ing)), listAll(T.form, Object.values(F.form).filter((f) => f !== F.form.notes)),
      listAll(T.comp, Object.values(F.comp).filter((f) => f !== F.comp.name)), listAll(T.proj, Object.values(F.proj)), listAll(T.sup, [F.sup.name]),
    ]);
    const nm = (recs, fld) => new Map(recs.map((r) => [r.id, r.cellValuesByFieldId[fld] || '']));
    const ingN = nm(ings, F.ing.name), formN = nm(forms, F.form.name), projN = nm(projs, F.proj.title), supN = nm(sups, F.sup.name);
    for (const r of ings) {
      const f = r.cellValuesByFieldId;
      f[F.ing.supplier] = link(f[F.ing.supplier], supN);
      f[F.ing.subs] = link(f[F.ing.subs], ingN);
    }
    for (const r of forms) r.cellValuesByFieldId[F.form.projects] = link(r.cellValuesByFieldId[F.form.projects], projN);
    for (const r of comps) {
      const f = r.cellValuesByFieldId;
      f[F.comp.formula] = link(f[F.comp.formula], formN);
      f[F.comp.ing] = link(f[F.comp.ing], ingN);
    }
    for (const r of projs) {
      const f = r.cellValuesByFieldId;
      f[F.proj.formula] = link(f[F.proj.formula], formN);
      f[F.proj.trials] = link(f[F.proj.trials], new Map());
    }
    return Response.json({ ingredients: ings, formulas: forms, components: comps, projects: projs, syncedAt: new Date().toISOString() });
  } catch (e) {
    console.error('[airtable]', e.message, e.cause || '');
    return Response.json({ error: e.code || 'error', status: e.status, message: e.message }, { status: e.code === 'config' ? 500 : 502 });
  }
}
