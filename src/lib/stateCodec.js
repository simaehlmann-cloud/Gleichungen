import { F, KIND } from './fraction.js';
import { mkScale, resetUid } from './model.js';
import { tr } from './i18n.js';
const fail = () => { throw new Error(tr('Ungültiger oder zu großer Aufgabenstand.', 'Invalid or oversized task state.')); };
const number = s => { if (!/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(s)) fail(); const n=Number(s); if (!Number.isFinite(n) || Math.abs(n)>Number.MAX_SAFE_INTEGER) fail(); return n; };
const frac = s => { if (!/^-?\d+(?:\/[1-9]\d*)?$/.test(s)) fail(); const [n,d='1']=s.split('/').map(Number); if (!Number.isSafeInteger(n)||!Number.isSafeInteger(Number(d))) fail(); return F(n,Number(d)); };
const pan = s => { const a=s.split(','); if(a.length!==3) fail(); return Object.fromEntries(KIND.map((k,i)=>[k,frac(a[i])])); };
function note(s) {
 if (!s) return null;
 if (/^a[kxy]/.test(s)) return {op:'add',kind:s[1],n:number(s.slice(2))};
 if (s[0]==='m'||s[0]==='d') { const frei=s[0]==='d'&&s.endsWith('f'); const n=number(s.slice(1,frei?-1:undefined)); if(!n) fail(); return {op:s[0]==='m'?'mul':'div',n,frei}; }
 if(s==='s') return {op:'swap'};
 if(/^o[LR]$/.test(s)) return {op:'one',side:s[1]};
 if(s[0]==='A') {const a=s.slice(1).split(','); if(a.length!==3) fail(); const [x,y,k]=a.map(number); return {op:'addm',d:{x,y,k}};}
 fail();
}
export function decodeState(t) {
 if(typeof t!=='string'||t.length>250000) fail();
 const parts=t.split('|'); if(parts.length!==5) fail();
 const [mode,phase,ctxKey,tl,rest]=parts;
 if(!['einzeln','lgs'].includes(mode)||!['bauen','umformen'].includes(phase)||!/^\w{1,40}$/.test(ctxKey)||! /^(0|1|2)$/.test(tl)) fail();
 const blocks=rest.split('~'); const taskLen=Number(tl);
 if(blocks.length>64||taskLen>blocks.length||(mode==='einzeln'&&(blocks.length!==1||taskLen>1))||(mode==='lgs'&&blocks.length<2)) fail();
 const parsed=blocks.map(b=>{const sep=b.indexOf('!'); if(sep<1||sep>512) fail(); const label=b.slice(0,sep); const steps=b.slice(sep+1).split(';'); if(steps.length>2000) fail(); const prot=steps.map(st=>{const a=st.split('*'); if(a.length>2) fail(); const p=a[0].split(':'); if(p.length!==2) fail(); const bad=!!a[1]?.endsWith('!'); return {L:pan(p[0]),R:pan(p[1]),note:note(bad?a[1].slice(0,-1):a[1]),bad};}); return {label,prot};});
 resetUid(); const scales=parsed.map(({label,prot})=>{const last=prot.at(-1); return {...mkScale(label,last.L,last.R),prot};});
 return {mode,phase,ctxKey,taskLen,scales};
}
