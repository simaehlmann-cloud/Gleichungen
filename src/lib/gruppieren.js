/* Gruppieren ist zunächst eine reine Auswahl, keine Veränderung der Gleichung. */
import { F, KIND, P, fEq, panAdd, panScale, panEmpty } from './fraction.js';

export const gleicheTerme = (a, b) => KIND.every(k => fEq(a[k], b[k]));
export const gruppenTerm = teile => teile.reduce((sum, t) => {
  const p = P(); p[t.kind] = F(t.n, t.d); return panAdd(sum, p);
}, P());

// Gleiche Anzahl auf beiden Schalen; jede Schale wird für sich vollständig
// und in identische symbolische Terme zerlegt (nicht bloß gleiche Objektzahl).
export function pruefeGruppen(scale, gruppen) {
  if (!scale || scale.anker) return { ok: false, grund: 'offen' };
  const links = gruppen.L, rechts = gruppen.R;
  const n = links.length;
  if (n < 2 || n > 12 || rechts.length !== n) return { ok: false, grund: 'anzahl' };
  for (const side of ['L', 'R']) {
    const gs = gruppen[side];
    const ids = gs.flatMap(g => g.ids);
    if (new Set(ids).size !== ids.length || gs.some(g => !g.ids.length || panEmpty(g.term))) return { ok: false, grund: 'doppelt' };
    if (!gs.every(g => gleicheTerme(g.term, gs[0].term))) return { ok: false, grund: 'verschieden' };
    if (!gleicheTerme(panScale(gs[0].term, F(n)), scale[side])) return { ok: false, grund: 'rest' };
  }
  return { ok: true, n, L: panScale(scale.L, F(1,n)), R: panScale(scale.R, F(1,n)) };
}

// Even-odd-Regel. Eine fast geschlossene Freihandlinie wird automatisch geschlossen.
export function punktImLasso(p, polygon) {
  if (polygon.length < 3) return false;
  let innen = false;
  for (let i=0, j=polygon.length-1; i<polygon.length; j=i++) {
    const a=polygon[i], b=polygon[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) innen = !innen;
  }
  return innen;
}
