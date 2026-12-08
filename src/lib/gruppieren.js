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

// Gleiche Haufen links und rechts (nicht alle Teile): auf beiden Seiten wegnehmen.
// Beispiel 3x+5=14: links und rechts je einen Haufen „2“ markiert → 3x+3=12, Schritt „− 2“.
export function pruefeWegnehmen(scale, gruppen) {
  if (!scale || scale.anker) return { ok: false, grund: 'offen' };
  const n = gruppen.L.length;
  if (n < 1 || gruppen.R.length !== n) return { ok: false, grund: 'anzahl' };
  const T = gruppen.L[0].term;
  const alle = [...gruppen.L, ...gruppen.R];
  const ids = alle.flatMap(g => g.ids);
  if (new Set(ids).size !== ids.length || alle.some(g => !g.ids.length || panEmpty(g.term))) return { ok: false, grund: 'doppelt' };
  if (!alle.every(g => gleicheTerme(g.term, T))) return { ok: false, grund: 'verschieden' };
  const weg = panScale(T, F(n));
  const minus = panScale(weg, F(-1));
  return { ok: true, n, weg, d: minus, L: panAdd(scale.L, minus), R: panAdd(scale.R, minus) };
}
