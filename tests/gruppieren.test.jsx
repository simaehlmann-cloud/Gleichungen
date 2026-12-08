import { F, P, fEq } from '../src/lib/fraction.js';
import { mkScale, withStep } from '../src/lib/model.js';
import { gruppenTerm, gleicheTerme, pruefeGruppen, punktImLasso } from '../src/lib/gruppieren.js';
const gruppe = (term, id) => ({ term, ids:[id] });
const piles = (n, term, side) => Array.from({length:n},(_,i)=>gruppe(term,side+i));
export default function(t) {
  const s=mkScale('I',P(3,0,6),P(0,0,15));
  const g={L:piles(3,P(1,0,2),'L'),R:piles(3,P(0,0,5),'R')};
  const r=pruefeGruppen(s,g);
  t('3x+6=15: korrekt in drei Haufen je Schale',r.ok&&r.n===3&&gleicheTerme(r.L,P(1,0,2))&&gleicheTerme(r.R,P(0,0,5)));
  const result=withStep(s,r.L,r.R,{op:'div',n:r.n});
  t('Gruppierung erzeugt genau eine Division im Protokoll',result.prot.length===2&&result.prot[0].note.op==='div'&&result.prot[0].note.n===3);
  t('Nur links gruppiert ist noch keine Umformung',!pruefeGruppen(s,{...g,R:[]}).ok);
  t('Unterschiedliche Anzahl abgelehnt',!pruefeGruppen(s,{...g,R:piles(5,P(0,0,3),'R')}).ok);
  t('Unvollständige Schale abgelehnt',!pruefeGruppen(s,{...g,R:piles(3,P(0,0,4),'R')}).ok);
  t('Gleiche Anzahl, unterschiedliche Terme abgelehnt',!pruefeGruppen(s,{...g,L:[gruppe(P(2,0,1),'L0'),gruppe(P(0,0,3),'L1'),gruppe(P(1,0,2),'L2')]}).ok);
  t('Doppelt zugeordnete Objekte abgelehnt',!pruefeGruppen(s,{...g,R:piles(3,P(0,0,5),'R').map(x=>({...x,ids:['R0']}))}).ok);
  t('Offene einseitige Veränderung blockiert Division',!pruefeGruppen({...s,anker:{L:s.L,R:s.R}},g).ok);
  t('Auswahl mit Brüchen, Antikugeln und Bündeln exakt summiert',gleicheTerme(gruppenTerm([{kind:'x',n:1,d:2},{kind:'x',n:1,d:2},{kind:'k',n:10,d:1},{kind:'k',n:-2,d:1}]),P(1,0,8)));
  const f={x:F(1,2),y:F(0),k:F(-2)};
  const f2={x:F(0),y:F(1,3),k:F(1)};
  const fs=mkScale('II',{x:F(1),y:F(0),k:F(-4)},{x:F(0),y:F(2,3),k:F(2)});
  const fr=pruefeGruppen(fs,{L:piles(2,f,'L'),R:piles(2,f2,'R')});
  t('Auch negative und gebrochene Terme exakt teilbar',fr.ok&&fEq(fr.L.x,F(1,2))&&fEq(fr.R.y,F(1,3)));
  const polygon=[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20}];
  t('Lasso erkennt innen und außen',punktImLasso({x:10,y:10},polygon)&&!punktImLasso({x:25,y:10},polygon));
  t('Kurze Geste wird nicht als Polygon interpretiert',!punktImLasso({x:1,y:1},polygon.slice(0,2)));
  let ok=true; for(let n=2;n<=12;n++)for(let x=0;x<=8;x++)for(let k=1;k<=8;k++){
    const scale=mkScale('I',P(n*x,0,n*k),P(0,0,n*(x+k)));
    const r=pruefeGruppen(scale,{L:piles(n,P(x,0,k),'L'),R:piles(n,P(0,0,x+k),'R')});
    if(!r.ok||!gleicheTerme(r.L,P(x,0,k)))ok=false;
  }
  t('792 reproduzierbare Gruppierungen mit 2 bis 12 Haufen',ok);
}
