import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { makeDom, tools } from './harness.mjs';
import App from '../src/WaagemodellApp.jsx';
export default function(t) {
  const {fehler}=makeDom('',{frisch:true});
  const root=createRoot(document.getElementById('root'));
  const {txt,knopf,klick,taste,baue}=tools(act);
  try {
    act(()=>root.render(<App/>)); baue('3x+6=15');
    t('Rechenmenü standardmäßig geschlossen',!knopf('− Kugel'));
    klick(knopf('Mathematische Umformungen'));
    t('Klassische Werkzeuge weiterhin erreichbar',!!knopf('− Kugel'));
    klick(knopf('Mathematische Umformungen'));
    klick(knopf('Haufen markieren'));
    t('Gruppierungswerkzeug aktiv',!!document.querySelector('[data-gruppierflaeche]'));
    const pieces=(side,kind)=>[...document.querySelectorAll(`[data-group-side="${side}"][data-piece="${kind}"]:not([data-group-mark])`)];
    // Jsdom hat kein Layout. Bekannte Rechtecke machen die Pointer-Geste reproduzierbar.
    const area=document.querySelector('[data-gruppierflaeche]');
    const all=[...area.querySelectorAll('[data-group-id]')];
    const first=[pieces('L','x')[0],...pieces('L','k').slice(0,2)];
    const rect=(x,y)=>({left:x,top:y,width:10,height:10,right:x+10,bottom:y+10});
    area.getBoundingClientRect=()=>rect(0,0);
    all.forEach((el,i)=>{el.getBoundingClientRect=()=>first.includes(el)?rect(30+first.indexOf(el)*15,30):rect(200+i*15,100);});
    const ptr=(type,x,y)=>act(()=>area.dispatchEvent(new window.PointerEvent(type,{bubbles:true,clientX:x,clientY:y,pointerId:7,pointerType:'pen',button:0})));
    ptr('pointerdown',20,20);ptr('pointermove',90,20);ptr('pointermove',90,55);ptr('pointermove',20,55);ptr('pointercancel',20,20);
    t('Abgebrochene Stiftgeste verändert nichts',!area.querySelector('[data-group-mark]'));
    ptr('pointerdown',20,20);ptr('pointermove',90,20);ptr('pointermove',90,55);ptr('pointermove',20,55);ptr('pointerup',20,20);
    t('Lasso wählt genau die eingekreisten Teile',area.querySelectorAll('[data-group-mark="?"]').length===3);
    klick(knopf('Haufen bilden'));
    for(let i=1;i<3;i++){
      taste(pieces('L','x')[0],'Enter');for(const el of pieces('L','k').slice(0,2))taste(el,'Enter');klick(knopf('Haufen bilden'));
    }
    t('Linke Haufen ändern die Gleichung noch nicht',txt().includes('3x + 6 = 15')&&knopf('Je einen Haufen behalten').disabled);
    for(let i=0;i<3;i++){
      const p=pieces('R','k').slice(0,5);for(const el of p)taste(el,'Enter');klick(knopf('Haufen bilden'));
    }
    t('Beide Seiten vollständig gruppiert',!knopf('Je einen Haufen behalten').disabled);
    klick(knopf('Je einen Haufen behalten'));
    t('Division wird auf beiden Seiten zugleich angewandt',txt().includes('x + 2 = 5')&&!document.querySelector('[data-gruppierflaeche]'));
    t('Keine einseitige Veränderung durch Markieren',!document.querySelector('[data-ungleichung]'));
    // Geführtes Wegnehmen: links eine Kugel antippen, auf beiden Seiten −1.
    const leftBall=()=>document.querySelector('[data-drop="pan:1:L"] [data-piece="k"]');
    taste(leftBall(),'Enter');
    t('Geführt: eine Handlung verändert beide Seiten',txt().includes('x + 1 = 4'));
    klick(knopf('Beide Seiten gemeinsam'));
    taste(leftBall(),'Enter');
    t('Einseitige Handlung lässt sich passend ergänzen',!!knopf('Andere Seite genauso verändern'));
    klick(knopf('Andere Seite genauso verändern'));
    t('Andere Seite ergänzt: x = 3',txt().includes('x = 3'));
    klick(knopf('Einstellungen'));
    const modeButtons=document.querySelector('[aria-label="Bedienmodus"]');
    klick([...modeButtons.querySelectorAll('button')].find(b=>b.textContent==='Gruppieren'));
    t('Bedienmodus wird lokal gespeichert',window.localStorage.getItem('waagemodell-bedienmodus')==='group');
    t('Keine Konsolenfehler',fehler.length===0);
  } finally {act(()=>root.unmount());}
}
