import { eqOf, termStr, noteStr, fSub, fMul, fDiv, fStr, fZero } from './fraction.js';
import { genTask } from './tasks.js';
import { sachtext } from './texts.js';
export function solution(scales) {
 const coeff=({L,R})=>[fSub(L.x,R.x),fSub(L.y,R.y),fSub(R.k,L.k)];
 const [a,b,c]=coeff(scales[0]);
 if(scales.length===1) return fZero(a)||!fZero(b)?null:`x = ${fStr(fDiv(c,a))}`;
 const [d,e,f]=coeff(scales[1]); const det=fSub(fMul(a,e),fMul(b,d));
 return fZero(det)?null:`x = ${fStr(fDiv(fSub(fMul(c,e),fMul(b,f)),det))}, y = ${fStr(fDiv(fSub(fMul(a,f),fMul(c,d)),det))}`;
}
export function series(level,count=8) {
 if(!Number.isInteger(level)||level<1||level>5||!Number.isInteger(count)||count<1||count>20) throw new RangeError('Invalid worksheet parameters');
 const result=[];const seen=new Set();
 for(let i=0;i<500&&result.length<count;i++){const {scales}=genTask(level);if(scales.length!==(level===5?2:1))continue;const equations=scales.map(s=>eqOf(s.L,s.R));const key=equations.join(';');const answer=solution(scales);if(!answer||seen.has(key))continue;seen.add(key);result.push({equations,answer});}
 if(result.length!==count) throw new Error('Not enough distinct tasks');return result;
}
// PDF 1.4 with ASCII transport and WinAnsi characters encoded as octal escapes.
// Courier gives exact line widths: 75 characters at 11 pt fit inside A4 margins.
const normalize = s => String(s).replace(/−|–|—/g,'-').replace(/·|×/g,'*').replace(/◇/g,'<>').replace(/′/g,"'").replace(/✓/g,'OK').replace(/✗/g,'X').replace(/⚠/g,'!').replace(/„|“|”/g,'"').replace(/’|‘/g,"'").replace(/…/g,'...').replace(/\u00a0/g,' ').replace(/[^\x20-\x7e\xa0-\xff€]/g,'?');
const literal = s => Array.from(normalize(s), c => {
 const n=c==='€'?128:c.charCodeAt(0);
 if(n>126) return '\\'+n.toString(8).padStart(3,'0');
 return /[\\()]/.test(c)?'\\'+c:c;
}).join('');
function wrap(line, max=75) {
 let rest=normalize(line), lines=[];
 while(rest.length>max){let cut=rest.lastIndexOf(' ',max);if(cut<Math.floor(max/2))cut=max;lines.push(rest.slice(0,cut));rest=rest.slice(cut).trimStart();}
 return [...lines,rest];
}
export function pdfPages(pages) {
 const actual=[];
 for(const page of pages){const lines=page.flatMap(l=>wrap(l));for(let i=0;i<Math.max(1,lines.length);i+=36)actual.push(lines.slice(i,i+36));}
 if(!actual.length)actual.push(['']);
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'];const kids=[];
 for(const [index,lines] of actual.entries()){
  const id=objs.length+1;kids.push(`${id} 0 R`);
  const stream='BT /F1 11 Tf 48 790 Td 19 TL\n'+lines.map((l,i)=>`${i?'T* ':''}(${literal(l)}) Tj`).join('\n')+'\nET\n'+`BT /F1 9 Tf 48 40 Td (Waagemodell | ${index+1}/${actual.length}) Tj ET\n`;
  objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${id+1} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
 }
 objs[1]=`<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`;let out='%PDF-1.4\n';const offsets=[0];objs.forEach((o,i)=>{offsets.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`;});const x=out.length;out+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+offsets.slice(1).map(o=>`${String(o).padStart(10,'0')} 00000 n \n`).join('')+`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;return out;
}
export function worksheetPDF(tasks,lang='de') {
 const de=lang==='de';const pages=[];
 // Four tasks per page give room for working, especially for equation systems.
 for(let i=0;i<tasks.length;i+=4){const lines=[de?'WAAGEMODELL - AUFGABEN':'BALANCE SCALE - EXERCISES','Name: ________________________',''];tasks.slice(i,i+4).forEach((t,j)=>lines.push(`${i+j+1}. ${t.equations[0]}`,...t.equations.slice(1).map(e=>'    '+e),'    __________________________________________________','    __________________________________________________','    __________________________________________________',''));pages.push(lines);}
 for(let i=0;i<tasks.length;i+=20)pages.push([de?'LÖSUNGSBLATT':'ANSWER SHEET','',...tasks.slice(i,i+20).map((t,j)=>`${i+j+1}. ${t.answer}`)]);return pdfPages(pages);
}
/* Export from the current worksheet: task, context and exact check are retained.
   Blank sheets never disclose the worked solution or recorded mistakes. */
export function currentWorksheetPDF({task,scales,ctx,lang='de',leer=false,loesung,probe,kalkuel=false,log=[]}) {
 const de=lang==='de', t=(d,e)=>de?d:e;
 const lines=[t('WAAGEMODELL - ARBEITSBLATT','BALANCE SCALE - WORKSHEET'),'Name: ________________________','',t('Kontext: ','Context: ')+ctx.name,ctx.story,'',t('Aufgabe','Task')];
 task.forEach((a,i)=>{lines.push((task.length>1?`(${i+1}) `:'')+eqOf(a.L,a.R,ctx.sym));const story=sachtext(a.L,a.R,ctx);if(story)lines.push(story);});
 lines.push('');
 if(leer){lines.push(t('Dein Rechenweg','Your working'),...Array(10).fill('____________________________________________________________'),'',t('Lösung: ','Solution: ')+'________________');return pdfPages([lines]);}
 for(const sc of scales){
  lines.push(t('Waage ','Scale ')+sc.label);
  for(const r of sc.prot)lines.push(eqOf(r.L,r.R,ctx.sym)+(r.note?' | '+(r.bad?'! ':'')+noteStr(r.note,ctx.sym):''));
  if(sc.anker)lines.push(t('Offene einseitige Änderung (noch keine Äquivalenzumformung):','Unfinished one-sided change (not an equivalence transformation yet):'),termStr(sc.L,ctx.sym)+' | '+termStr(sc.R,ctx.sym));
  lines.push('');
 }
 lines.push(t('Lösung: ','Solution: ')+loesung.text);
 if(probe?.length)for(const p of probe)lines.push(t('Probe: ','Check: ')+p.eq+' -> '+p.l+(p.ok?' = ':' != ')+p.r+(p.ok?' (OK)':' (X)'));
 else if(loesung.x)lines.push(t('Probe: nicht verfügbar (Zahlenbereich überschritten).','Check: unavailable (number range exceeded).'));
 if(kalkuel)lines.push('',t('Teile des Rechenwegs entstanden im Kalkülmodus, ohne die Grenzen der Waage.','Parts of the working were done in symbolic mode, without the limits of the scale.'));
 if(log.length){lines.push('',t('Notierte Stolperstellen','Recorded stumbling blocks'));for(const l of log)lines.push(`${l.when||''} | ${l.eq} | ${l.t}`);}
 return pdfPages([lines]);
}
