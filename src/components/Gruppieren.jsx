import React, { useEffect, useRef, useState } from 'react';
import { tr } from '../lib/i18n.js';
import { termStr } from '../lib/fraction.js';
import { gruppenTerm, gleicheTerme, pruefeGruppen, pruefeWegnehmen, punktImLasso } from '../lib/gruppieren.js';
const leer = () => ({ L: [], R: [] });

// Nur im bewusst gewählten Werkzeug aktiv. Markierungen leben nicht im Rechenstand.
export function Gruppieren({ scale, ctx, children, onApply, onWegnehmen, onClose }) {
  const canvas = useRef(null), gesture = useRef(null);
  const [linie, setLinie] = useState([]);
  const [wahl, setWahl] = useState([]);
  const [gruppen, setGruppen] = useState(leer);
  const [hinweis, setHinweis] = useState(null);
  useEffect(() => { setWahl([]); setGruppen(leer()); setLinie([]); gesture.current = null; setHinweis(null); }, [scale]);
  useEffect(() => { const cancel=()=>{ gesture.current=null;setLinie([]); }; window.addEventListener('resize',cancel); return ()=>window.removeEventListener('resize',cancel); }, []);
  const belegt = new Set([...gruppen.L, ...gruppen.R].flatMap(g => g.ids));
  const marks = Object.fromEntries([...gruppen.L, ...gruppen.R].flatMap(g => g.ids.map(id => [id, g.nr])));
  wahl.forEach(t => { marks[t.id] = '?'; });
  const info = el => ({ id: el.dataset.groupId, side: el.dataset.groupSide, kind: el.dataset.piece, n: Number(el.dataset.groupN), d: Number(el.dataset.groupD) });
  const teile = () => [...canvas.current.querySelectorAll('[data-group-id]')];
  const teil = el => el?.closest?.('[data-group-id]');
  const waehle = (neu, toggle=false) => {
    const frei = neu.filter(t => !belegt.has(t.id));
    if (!frei.length) return;
    const side = wahl[0]?.side || frei[0].side;
    if (frei.some(t => t.side !== side)) { setHinweis(tr('Markiere immer nur auf einer Waagschale.','Select pieces on one pan at a time.')); return; }
    setHinweis(null);
    setWahl(prev => {
      const m = new Map(prev.map(t => [t.id,t]));
      frei.forEach(t => { if (toggle && m.has(t.id)) m.delete(t.id); else m.set(t.id,t); });
      return [...m.values()];
    });
  };
  const punkt = e => { const r=canvas.current.getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top}; };
  const start = e => {
    if (gesture.current || e.button != null && e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const p = punkt(e); const el=teil(e.target);
    gesture.current={ id:e.pointerId, points:[p], target:el ? info(el):null };
    setLinie([p]);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* alte Browser */ }
  };
  const move = e => {
    const g=gesture.current; if (!g || g.id!==e.pointerId) return;
    const p=punkt(e), last=g.points[g.points.length-1];
    if (Math.hypot(p.x-last.x,p.y-last.y)<3 || g.points.length>=1024) return;
    g.points.push(p); setLinie([...g.points]);
  };
  const ende = (e,cancel=false) => {
    const g=gesture.current; if (!g || g.id!==e.pointerId) return;
    gesture.current=null; setLinie([]);
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    if (cancel) return;
    const p=punkt(e); const path=[...g.points,p]; const first=path[0];
    if (path.every(q=>Math.hypot(q.x-first.x,q.y-first.y)<10)) {
      if(g.target) waehle([g.target],true); return;
    }
    const r=canvas.current.getBoundingClientRect();
    const selected=teile().filter(el=>{ const b=el.getBoundingClientRect(); return punktImLasso({x:b.left+b.width/2-r.left,y:b.top+b.height/2-r.top},path); }).map(info);
    if (!selected.length) setHinweis(tr('Keine Teile im Kreis. Versuche es noch einmal oder tippe sie an.','No pieces inside the loop. Try again or tap them.'));
    else waehle(selected);
  };
  const bilden = () => {
    if (!wahl.length) return;
    const side=wahl[0].side, gs=gruppen[side];
    if (gs.length>=12) { setHinweis(tr('Höchstens 12 Haufen pro Schale.','At most 12 piles per pan.')); return; }
    try {
      const term=gruppenTerm(wahl);
      if (gs.length && !gleicheTerme(term,gs[0].term)) { setHinweis(tr('Dieser Haufen passt noch nicht zum ersten Haufen auf dieser Seite.','This pile does not yet match the first pile on this side.')); return; }
      setGruppen(p=>({...p,[side]:[...p[side],{ids:wahl.map(t=>t.id),term,nr:gs.length+1}]})); setWahl([]); setHinweis(null);
    } catch (e) { setHinweis(e.message); }
  };
  let check={ok:false}; try { check=pruefeGruppen(scale,gruppen); } catch { /* zu große Zahlen */ }
  const ready=check.ok && wahl.length===0;
  let weg={ok:false}; try { weg=pruefeWegnehmen(scale,gruppen); } catch { /* zu große Zahlen */ }
  const wegBereit=!!onWegnehmen && weg.ok && !check.ok && wahl.length===0;
  const wegText=wegBereit?termStr(weg.weg,ctx.sym):'';
  return <>
    <div ref={canvas} className="waage-lasso" data-gruppierflaeche data-gruppen-bereit={ready ? "1" : undefined} onPointerDownCapture={start} onPointerMove={move}
      onPointerUp={e=>ende(e)} onPointerCancel={e=>ende(e,true)} onLostPointerCapture={e=>ende(e,true)}
      onClickCapture={e=>{ const el=teil(e.target); if(el && e.detail===0) { e.preventDefault();e.stopPropagation();waehle([info(el)],true); } }}
      onKeyDownCapture={e=>{ const el=teil(e.target); if(el && (e.key==='Enter'||e.key===' ')) { e.preventDefault();e.stopPropagation();if(!e.repeat)waehle([info(el)],true); } }}>
      {children(marks)}
      <svg className="waage-lasso-linie" aria-hidden="true"><polyline points={linie.map(p=>`${p.x},${p.y}`).join(' ')} fill="rgba(45,99,170,.10)" stroke="#2459A6" strokeWidth="3" strokeDasharray="5 3" strokeLinejoin="round"/></svg>
    </div>
    <section className="waage-gruppenkarte" aria-label={tr('Haufen bilden','Make piles')}>
      <strong>{tr('Kreise Teile ein oder tippe sie an.','Circle pieces or tap them.')}</strong>
      <div>{tr('Bilde auf jeder Schale gleichwertige Haufen. Links und rechts müssen es gleich viele sein.','Make identical piles on each pan. Both pans need the same number of piles.')}</div>
      <div className="waage-gruppenstatus">
        {['L','R'].map(s=><div key={s}><b>{s==='L'?tr('Links','Left'):tr('Rechts','Right')}: {gruppen[s].length}</b> {tr('Haufen','piles')}{gruppen[s][0]&&<><div>{tr('je','each')} {termStr(gruppen[s][0].term,ctx.sym)}</div><button type="button" className="waage-gruppe-loesen" onClick={()=>{setGruppen(p=>({...p,[s]:p[s].slice(0,-1)}));setWahl([]);setHinweis(null);}}>{tr('Letzten Haufen lösen','Undo last pile')}</button></>}</div>)}
      </div>
      <div role="status" aria-live="polite">{hinweis || (wegBereit?tr(`Links und rechts liegen gleiche Haufen. Du kannst sie auf beiden Seiten wegnehmen (− ${wegText}).`,`Both pans have matching piles. You can take them away on both sides (− ${wegText}).`):ready?tr('Geschafft! Die Haufen mit der Nummer 1 bleiben. Die blassen Haufen kannst du wegnehmen.','Great! Piles numbered 1 stay. You can remove the faded piles.'):wahl.length?tr(`${wahl.length} Teile markiert.`,`${wahl.length} pieces selected.`):tr('Alle Teile sollen zu einem Haufen gehören.','Every piece should belong to a pile.'))}</div>
      <div className="waage-werkzeuge">
        <button type="button" disabled={!wahl.length} onClick={bilden}>{tr('Haufen bilden','Make pile')}</button>
        <button type="button" disabled={!wahl.length} onClick={()=>{setWahl([]);setHinweis(null);}}>{tr('Markierung löschen','Clear selection')}</button>
        <button type="button" disabled={!gruppen.L.length&&!gruppen.R.length} onClick={()=>{setGruppen(leer());setWahl([]);setHinweis(null);}}>{tr('Haufen zurücksetzen','Reset piles')}</button>
        <button type="button" onClick={onClose}>{tr('Abbrechen','Cancel')}</button>
        {wegBereit && <button type="button" className="waage-werkzeug-primaer" onClick={()=>onWegnehmen(scale.id,gruppen)}>{tr(`Auf beiden Seiten wegnehmen (− ${wegText})`,`Take away on both sides (− ${wegText})`)}</button>}
        <button type="button" className="waage-werkzeug-primaer" disabled={!ready} onClick={()=>onApply(scale.id,gruppen)}>{tr('Je einen Haufen behalten','Keep one pile each')}{ready?` (:${check.n})`:''}</button>
      </div>
      <small>{tr('Bei Bündeln, Brüchen oder sehr großen Zahlen: Nutze alternativ „Automatisch aufteilen“ unter der Waage.','For bundles, fractions or very large numbers, use “Split automatically” below the scale instead.')}</small>
    </section>
  </>;
}
