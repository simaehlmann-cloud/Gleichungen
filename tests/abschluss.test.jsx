/* Regressionen aus dem Abschlussreview. Läuft im regulären Test-Workflow. */
import { F, fAdd, fSub, fMul, fDiv, fEq, P } from '../src/lib/fraction.js';
import { parseEquation } from '../src/lib/parser.js';
import { mkScale, einseitig, withStep } from '../src/lib/model.js';
import { loese, zahl, pruefeVorstufe } from '../src/lib/lernpfade.js';
import { decodeState, encodeState, blockedLinkFeature } from '../src/lib/stateCodec.js';
import { genTask } from '../src/lib/tasks.js';
import { CONTEXTS, sachtext } from '../src/lib/texts.js';
import { currentWorksheetPDF, worksheetPDF, series } from '../src/lib/worksheet.js';
import { setzeSprache } from '../src/lib/i18n.js';
export default function(t) {
 setzeSprache('de', false);
 const M=Number.MAX_SAFE_INTEGER;
 const rejects=fn=>{try{fn();return false;}catch{return true;}};
 t('Großer Zwischenwert wird exakt gekürzt',fEq(fMul(F(M,2),F(2,M)),F(1)));
 t('Addition mit großen Nennern kürzt exakt',fEq(fAdd(F(1,M),F(M-1,M)),F(1)));
 t('Bruchvergleich ohne Rundungsfehler',!fEq(F(M,M-1),F(M-1,M-2)));
 t('Ungekürzter Überlauf wird nicht gerundet',rejects(()=>fAdd(F(M),F(1)))&&rejects(()=>fMul(F(M),F(2)))&&rejects(()=>fDiv(F(1,M),F(M))));
 t('Unsichere und nicht ganzzahlige Komponenten abgelehnt',rejects(()=>F(M+1))&&rejects(()=>F(1.5))&&rejects(()=>F(NaN)));
 t('Negativer Nenner normalisiert',fEq(F(2,-4),F(-1,2)));
 t('Leerzeichen zwischen Ziffern nicht als Zahl gelesen', ['1 2 = x','1 .2 = x','0, 5 = x'].every(s=>rejects(()=>parseEquation(s))));
 t('Antworten exakt und defensiv gelesen',fEq(zahl(' 1 / 3 '),F(1,3))&&fEq(zahl('0,500000000000000000'),F(1,2))&&zahl('1 2')===undefined&&zahl('1/0')===undefined&&zahl(String(M+1))===undefined);
 t('Singuläres LGS: keine Lösung',loese(['x+y=3','2x+2y=7'].map(parseEquation)).art==='keine');
 t('Singuläres LGS: unendlich viele Lösungen',loese(['x+y=3','2x+2y=6'].map(parseEquation)).art==='alle');
 t('Widersprüchliche Nullzeile erkannt',loese(['0=1','x+y=3'].map(parseEquation)).art==='keine');
 const g=parseEquation('2x+3=11');
 const a={gl:[g],loesung:loese([g]),vorstufe:{typ:'sach',anzahl:1}};
 t('Sachaufgabe akzeptiert nicht mehrere Gleichungen statt einer',!pruefeVorstufe(a,['2x+3=11','x=4']).ok);
 const sc=mkScale('I',g.L,g.R), offen=einseitig(sc,'L',P(0,0,-1)).scale;
 const state={mode:'einzeln',phase:'umformen',ctxKey:'algebra',taskLen:1,scales:[offen]};
 const code=encodeState(state), restored=decodeState(code).scales[0];
 t('Offene Änderung bleibt beim Speichern erhalten',!!restored.anker&&fEq(restored.L.k,F(2))&&fEq(restored.anker.L.k,F(3)));
 const completed=einseitig(restored,'R',P(0,0,-1));
 t('Wiederhergestellte offene Änderung kann ausgeglichen werden',completed.art==='aequivalent'&&!completed.scale.anker&&completed.scale.prot.length===2);
 t('Fertigen Rechenstand verlustfrei wiederherstellen',encodeState({...state,scales:[decodeState(encodeState({...state,scales:[completed.scale]})).scales[0]]})===encodeState({...state,scales:[completed.scale]}));
 t('Zustand mit falscher Aufgabenanzahl abgelehnt',rejects(()=>decodeState(code.replace('|1|','|2|'))));
 t('Zustand mit unbekanntem Kontext abgelehnt',rejects(()=>decodeState(code.replace('algebra','__proto__'))));
 t('Einseitige Änderung im Aufbau abgelehnt',rejects(()=>decodeState(code.replace('umformen','bauen').replace('|1|','|0|'))));
 t('Letzter Protokolleintrag darf keine ausgehende Umformung haben',rejects(()=>decodeState(code.split('^')[0]+'*s')));
 t('LGS und Sachkontexte bleiben auch über Links gesperrt',blockedLinkFeature('lgs','algebra',false)==='lgs'&&blockedLinkFeature('einzeln','markt',false)==='kontext'&&blockedLinkFeature('lgs','markt',true)===null);
 const rand=Math.random; try{Math.random=()=>0;t('Stufe 5 bleibt auch bei ungünstigem Zufall ein lösbares LGS',genTask(5).scales.length===2&&loese(genTask(5).scales).art==='eine');}finally{Math.random=rand;}
 const params={task:[g],scales:[completed.scale],ctx:CONTEXTS.algebra,lang:'de',loesung:{text:'x = 4',x:F(4)},probe:[{eq:'2x + 3 = 11',l:'11',r:'11',ok:true}],log:[{when:'jetzt',eq:'2x+3=11',t:'TESTFEHLER'}]};
 const pdf=currentWorksheetPDF(params), blank=currentWorksheetPDF({...params,leer:true});
 t('PDF mit Lösung enthält Kontext, Probe und Fehlerprotokoll',pdf.includes('Kontext:')&&pdf.includes('Probe:')&&pdf.includes('x = 4')&&pdf.includes('TESTFEHLER'));
 t('Blanko-PDF gibt Lösung und Fehlerprotokoll nicht preis',!blank.includes('x = 4')&&!blank.includes('TESTFEHLER')&&!blank.includes('Probe:'));
 t('PDF enthält echte Umlautkodierung und ist ASCII-sicher',[pdf,blank,worksheetPDF(series(5))].every(p=>/^[\x00-\x7f]*$/.test(p)&&p.includes('WinAnsiEncoding'))&&pdf.includes('\\366'));
 t('Aufgabenserie kontrolliert Parameter',rejects(()=>series(0))&&rejects(()=>series(1,100)));
 // Reproduzierbare Zufallsrechnung: unabhängige BigInt-Referenz, kleine Ergebnisse.
 let seed=71439; const ri=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%2001-1000;};
 let ok=true; for(let i=0;i<5000;i++){
  const a=F(ri(),Math.abs(ri())+1),b=F(ri(),Math.abs(ri())+1);
  const n=BigInt(a.n),d=BigInt(a.d),m=BigInt(b.n),e=BigInt(b.d);
  for(const [r,nn,dd] of [[fAdd(a,b),n*e+m*d,d*e],[fSub(a,b),n*e-m*d,d*e],[fMul(a,b),n*m,d*e],...(m===0n?[]:[[fDiv(a,b),n*e,d*m]])]){
   if(BigInt(r.n)*dd!==nn*BigInt(r.d)||r.d<=0){ok=false;break;}
  }
 }
 t('5.000 Bruchpaare: vier Grundrechenarten gegen BigInt-Referenz',ok);
}
