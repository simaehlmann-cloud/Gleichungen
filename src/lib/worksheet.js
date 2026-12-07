import { eqOf, fSub, fMul, fDiv, fStr, fZero } from './fraction.js';
import { genTask } from './tasks.js';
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
 for(let i=0;i<500&&result.length<count;i++){const {scales}=genTask(level);const equations=scales.map(s=>eqOf(s.L,s.R));const key=equations.join(';');const answer=solution(scales);if(!answer||seen.has(key))continue;seen.add(key);result.push({equations,answer});}
 if(result.length!==count) throw new Error('Not enough distinct tasks');return result;
}
// ASCII-only PDF 1.4 with standard Helvetica; byte offsets equal string lengths.
const ascii=s=>String(s).replace(/−/g,'-').replace(/·/g,'*').replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/Ä/g,'Ae').replace(/Ö/g,'Oe').replace(/Ü/g,'Ue').replace(/ß/g,'ss').replace(/[^\x20-\x7e]/g,'?');
const literal=s=>ascii(s).replace(/[\\()]/g,'\\$&');
export function pdfPages(pages) {
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];const kids=[];
 for(const lines of pages){const id=objs.length+1;kids.push(`${id} 0 R`);const stream='BT /F1 13 Tf 48 790 Td 19 TL\n'+lines.map((l,i)=>`${i?'T* ':''}(${literal(l)}) Tj`).join('\n')+'\nET\n';objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${id+1} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);}
 objs[1]=`<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`;let out='%PDF-1.4\n';const offsets=[0];objs.forEach((o,i)=>{offsets.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`;});const x=out.length;out+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+offsets.slice(1).map(o=>`${String(o).padStart(10,'0')} 00000 n \n`).join('')+`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;return out;
}
export function worksheetPDF(tasks,lang='de') {
 const de=lang==='de';const pages=[];
 for(let i=0;i<tasks.length;i+=6){const lines=[de?'Waagemodell - Aufgaben':'Balance scale - Exercises','Name: ________________________',''];tasks.slice(i,i+6).forEach((t,j)=>lines.push(`${i+j+1}. ${t.equations[0]}`,...t.equations.slice(1).map(e=>'    '+e),'    _____________________________','    _____________________________',''));pages.push(lines);}
 for(let i=0;i<tasks.length;i+=20)pages.push([de?'Loesungsblatt':'Answer sheet','',...tasks.slice(i,i+20).map((t,j)=>`${i+j+1}. ${t.answer}`)]);return pdfPages(pages);
}
