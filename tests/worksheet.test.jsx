import { series, worksheetPDF } from '../src/lib/worksheet.js';
import { parseEquation } from '../src/lib/parser.js';
import { panVal } from '../src/lib/fraction.js';
export default function(t) {
 for(let level=1;level<=5;level++) {
  const tasks=series(level,8);
  t(`Stufe ${level}: 8 verschiedene Aufgaben`,new Set(tasks.map(a=>a.equations.join(';'))).size===8);
  t(`Stufe ${level}: Probe aller Lösungen`,tasks.every(a=>{const nums=a.answer.match(/-?\d+(?:\/\d+)?/g).map(s=>{const [n,d=1]=s.split('/').map(Number);return n/d;});return a.equations.every(e=>{const {L,R}=parseEquation(e);return Math.abs(panVal(L,nums[0],nums[1]||0)-panVal(R,nums[0],nums[1]||0))<1e-9;});}));
 }
 const pdf=worksheetPDF(series(5), 'de');t('PDF Header und Trailer',pdf.startsWith('%PDF-1.4')&&pdf.endsWith('%%EOF\n'));t('PDF xref korrekt',pdf.slice(Number(pdf.match(/startxref\n(\d+)/)[1])).startsWith('xref'));
}
