/* Zweisprachigkeit Deutsch/Englisch.

   tr(de, en) liefert den Text in der aktuellen Sprache. Die Sprache kommt aus
   der gespeicherten Wahl in den Einstellungen, sonst aus der Gerätesprache:
   Deutsch für de-*, Englisch für alles andere. Ohne Browser (Node) gilt Deutsch.

   Texte in Datenobjekten (Stationen, Kontexte, Stufen …) werden erst beim
   Lesen aufgelöst – über Getter (zweisprachig) –, damit ein Sprachwechsel ohne
   Neustart wirkt. */
import { useCallback, useState } from "react";

const SPEICHER = "waagemodell-sprache";
const SPRACHEN = ["de", "en"];
let aktuell = null;

function erkennen() {
  try {
    const v = window.localStorage.getItem(SPEICHER);
    if (SPRACHEN.includes(v)) return v;
  } catch (e) { /* kein Speicher */ }
  try {
    const l = (navigator.languages && navigator.languages[0]) || navigator.language || "";
    if (typeof window !== "undefined" && l) return /^de\b/i.test(l) ? "de" : "en";
  } catch (e) { /* kein navigator */ }
  return "de";
}

const sprache = () => aktuell || (aktuell = erkennen());

function setzeSprache(l, merken = true) {
  if (!SPRACHEN.includes(l)) return;
  aktuell = l;
  if (merken) { try { window.localStorage.setItem(SPEICHER, l); } catch (e) { /* privater Modus */ } }
  try { document.documentElement.lang = l; } catch (e) { /* kein DOM */ }
}

/* Für Tests: Sprache neu aus Speicher/Gerät bestimmen */
const spracheNeuErkennen = () => { aktuell = null; return sprache(); };

const tr = (de, en) => (sprache() === "en" ? en : de);
const locale = () => (sprache() === "en" ? "en-US" : "de-DE");

/* Macht die Felder aus o.de / o.en als Getter lesbar: o.titel ist dann der
   Text in der aktuellen Sprache. Fehlt eine Übersetzung, gilt Deutsch. */
function zweisprachig(o) {
  for (const f of Object.keys(o.de || {})) {
    Object.defineProperty(o, f, {
      get() { const t = sprache() === "en" && o.en && f in o.en ? o.en : o.de; return t[f]; },
      enumerable: true, configurable: true,
    });
  }
  return o;
}

/* React: aktuelle Sprache als Zustand, damit ein Wechsel neu zeichnet */
function useSprache() {
  const [l, setL] = useState(() => { const s = sprache(); setzeSprache(s, false); return s; });
  const wechseln = useCallback((neu) => { setzeSprache(neu); setL(neu); }, []);
  return [l, wechseln];
}

export { tr, sprache, setzeSprache, spracheNeuErkennen, zweisprachig, useSprache, locale, SPRACHEN, SPEICHER };
