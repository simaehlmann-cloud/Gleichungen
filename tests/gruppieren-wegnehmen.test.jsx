import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { makeDom, tools } from './harness.mjs';
import App from '../src/WaagemodellApp.jsx';
// Fall aus dem iPad-Test: 3x+5=14, links und rechts je zwei Kugeln als Haufen markiert.
export default function(t) {
  const {fehler}=makeDom('',{frisch:true});
  const root=createRoot(document.getElementById('root'));
  const {txt,knopf,klick,taste,baue}=tools(act);
  try {
    act(()=>root.render(<App/>)); baue('3x+5=14');
    klick(knopf('Haufen markieren'));
    const pieces=(side,kind)=>[...document.querySelectorAll(`[data-group-side="${side}"][data-piece="${kind}"]:not([data-group-mark])`)];
    for (const s of ['L','R']) { for (const el of pieces(s,'k').slice(0,2)) taste(el,'Enter'); klick(knopf('Haufen bilden')); }
    const weg=[...document.querySelectorAll('button')].find(b=>b.textContent.startsWith('Auf beiden Seiten wegnehmen'));
    t('Gleiche Haufen links und rechts bieten Wegnehmen an',!!weg&&weg.textContent.includes('− 2'));
    t('Division bleibt gesperrt',knopf('Je einen Haufen behalten').disabled);
    klick(weg);
    t('Wegnehmen auf beiden Seiten: 3x + 3 = 12',txt().includes('3x + 3 = 12')&&!document.querySelector('[data-gruppierflaeche]'));
    t('Meldung nennt das Wegnehmen',txt().includes('Auf beiden Seiten 2 weggenommen'));
    t('Keine Ungleichung',!document.querySelector('[data-ungleichung]'));
    t('Keine Konsolenfehler',fehler.length===0);
  } finally {act(()=>root.unmount());}
}
