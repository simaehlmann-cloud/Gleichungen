/* Kompaktes, rückwärtskompatibles Format für URL und lokalen Rechenstand.
   ^L:R hält zusätzlich eine noch nicht ausgeglichene einseitige Änderung fest.
   Lernpfad-Aufgaben werden vom Aufrufer ausdrücklich nicht gespeichert. */
import { F, KIND } from './fraction.js';
import { mkScale, resetUid } from './model.js';
import { tr } from './i18n.js';
export const STATE_STORAGE_KEY = 'waagemodell-rechenstand-v1';
const LIMIT = 250000;
const contexts = ['algebra', 'markt', 'schachtel'];
const fail = () => { throw new Error(tr('Ungültiger oder zu großer Aufgabenstand.', 'Invalid or oversized task state.')); };
const number = s => { if (!/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(s)) fail(); const n=Number(s); if (!Number.isFinite(n) || Math.abs(n)>Number.MAX_SAFE_INTEGER) fail(); return n; };
const frac = s => { if (!/^-?\d+(?:\/[1-9]\d*)?$/.test(s)) fail(); const [n,d=1]=s.split('/').map(Number); if (!Number.isSafeInteger(n)||!Number.isSafeInteger(d)) fail(); return F(n,d); };
const pan = s => { const a=s.split(','); if(a.length!==3) fail(); return Object.fromEntries(KIND.map((k,i)=>[k,frac(a[i])])); };
const pair = s => { const a=s.split(':'); if(a.length!==2) fail(); return {L:pan(a[0]),R:pan(a[1])}; };
function note(s) {
 if (!s) return null;
 if (/^a[kxy]/.test(s)) return {op:'add',kind:s[1],n:number(s.slice(2))};
 if (s[0]==='m'||s[0]==='d') { const frei=s[0]==='d'&&s.endsWith('f'); const n=number(s.slice(1,frei?-1:undefined)); if(!n) fail(); return {op:s[0]==='m'?'mul':'div',n,frei}; }
 if(s==='s') return {op:'swap'};
 if(/^o[LR]$/.test(s)) return {op:'one',side:s[1]};
 if(s[0]==='A') {const a=s.slice(1).split(','); if(a.length!==3) fail(); const [x,y,k]=a.map(number); return {op:'addm',d:{x,y,k}};}
 fail();
}
const validShape = (mode, phase, taskLen, count) =>
 ['einzeln','lgs'].includes(mode) && ['bauen','umformen'].includes(phase) &&
 count >= 1 && count <= 64 && (mode==='einzeln' ? count===1 : count>=2) &&
 taskLen === (phase==='bauen' ? 0 : mode==='lgs' ? 2 : 1);
const codeF = f => f.d === 1 ? String(f.n) : `${f.n}/${f.d}`;
const codePan = p => KIND.map(k => codeF(p[k])).join(',');
const codePair = p => `${codePan(p.L)}:${codePan(p.R)}`;
const codeNote = n => {
 if (!n) return '';
 if (n.op==='add') return `a${n.kind}${n.n}`;
 if (n.op==='mul') return `m${n.n}`;
 if (n.op==='div') return `d${n.n}${n.frei?'f':''}`;
 if (n.op==='swap') return 's';
 if (n.op==='addm') return `A${n.d.x},${n.d.y},${n.d.k}`;
 if (n.op==='one') return `o${n.side}`;
 return '';
};
const labelOK = label => typeof label==='string' && label.length>0 && label.length<=512 && !/[|~!^\x00-\x1f]/.test(label);
export function encodeState({mode, phase, ctxKey, taskLen, scales}) {
 if (!validShape(mode,phase,taskLen,scales.length)||!contexts.includes(ctxKey)) return '';
 if (scales.some(sc => !labelOK(sc.label)||!sc.prot.length||sc.prot.length>2000)) return '';
 const blocks=scales.map(sc => sc.label+'!'+sc.prot.map(r => codePair(r)+(r.note?'*'+codeNote(r.note)+(r.bad?'!':''):'')).join(';')+(sc.anker?'^'+codePair(sc):''));
 const result=[mode,phase,ctxKey,taskLen,blocks.join('~')].join('|');
 return result.length<=LIMIT ? result : '';
}
export function decodeState(t) {
 if(typeof t!=='string'||t.length>LIMIT) fail();
 const parts=t.split('|'); if(parts.length!==5) fail();
 const [mode,phase,ctxKey,tl,rest]=parts;
 if(!contexts.includes(ctxKey)||! /^(0|1|2)$/.test(tl)) fail();
 const blocks=rest.split('~'), taskLen=Number(tl);
 if(!validShape(mode,phase,taskLen,blocks.length)) fail();
 const parsed=blocks.map(b=>{
   const sep=b.indexOf('!'); if(sep<1||sep>512) fail();
   const label=b.slice(0,sep); if(!labelOK(label)) fail();
   const split=b.slice(sep+1).split('^'); if(split.length>2||(split.length===2&&phase!=='umformen')) fail();
   const steps=split[0].split(';'); if(steps.length>2000) fail();
   const prot=steps.map(st=>{const a=st.split('*'); if(a.length>2) fail(); const bad=!!a[1]?.endsWith('!'); const n=note(bad?a[1].slice(0,-1):a[1]); if(a.length===2&&!n) fail(); return {...pair(a[0]),note:n,bad};});
   const last=prot.at(-1); if(last.note||last.bad) fail();
   return {label,prot,live:split.length===2?pair(split[1]):null};
 });
 resetUid();
 const scales=parsed.map(({label,prot,live})=>{const last=prot.at(-1); const sc={...mkScale(label,last.L,last.R),prot}; return live?{...sc,...live,anker:{L:last.L,R:last.R}}:sc;});
 return {mode,phase,ctxKey,taskLen,scales};
}
/* Ein Aufgabenlink darf dieselben Funktionen öffnen wie die kostenlose UI,
   aber weder die LGS- noch die Sachkontext-Sperre umgehen. */
export function blockedLinkFeature(mode, context, full) {
 if(full) return null;
 if(mode==='lgs') return 'lgs';
 if(context==='markt'||context==='schachtel') return 'kontext';
 return null;
}
