/* Englische Oberfläche: Erkennung der Gerätesprache, Sprachwahl, vollständige
   Übersetzung der Bildschirme (Suche nach deutschen Resten) und der Lernpfade. */
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { makeDom, tools } from "./harness.mjs";
import * as AppModul from "../src/WaagemodellApp.jsx";
import { spracheNeuErkennen, setzeSprache, sprache, tr } from "../src/lib/i18n.js";
import { PFADE, STATIONEN, bewerte, pruefeVorstufe, loese } from "../src/lib/lernpfade.js";
import { MELDUNGEN, CONTEXTS, sachtext } from "../src/lib/texts.js";
import { LEVELS } from "../src/lib/tasks.js";
import { FUNKTIONEN } from "../src/lib/vollversion.js";
import { parseEquation } from "../src/lib/parser.js";
import { fStr, P } from "../src/lib/fraction.js";

/* Typisch deutsche Wörter und Zeichen, die in englischem Text nicht vorkommen dürfen.
   Eigennamen (Waagemodell, Parallelo, Simon Mählmann, Oderstraße …) werden vorher entfernt. */
const EIGENNAMEN = /Waagemodell|Wisdompeak|Simon Mählmann|Mählmann|smaehlmann\.appdev@gmail\.com|Parallelo|Deutsch/g;
const DEUTSCH = /[äöüßÄÖÜ„]|\b(und|der|die|das|nicht|Waage|Lösung|Gleichung|Kugel|Aufgabe|zurück|prüfen|Einstellungen|Lernpfad|Vollversion|schließen|Seiten|wegnehmen)\b/;
const reste = (text) => {
  const t = text.replace(EIGENNAMEN, "");
  const m = t.match(new RegExp(DEUTSCH.source, "g"));
  return m ? [...new Set(m)].join(" ") : "";
};

export default function (t) {
  /* ---- Gerätesprache ---- */
  makeDom("", { frisch: true, sprache: null });
  Object.defineProperty(window.navigator, "languages", { value: ["de-DE", "en"], configurable: true });
  t("Gerät de-DE → Deutsch", spracheNeuErkennen() === "de");
  Object.defineProperty(window.navigator, "languages", { value: ["en-GB"], configurable: true });
  t("Gerät en-GB → Englisch", spracheNeuErkennen() === "en");
  Object.defineProperty(window.navigator, "languages", { value: ["fr-FR"], configurable: true });
  t("Gerät fr-FR → Englisch", spracheNeuErkennen() === "en");
  window.localStorage.setItem("waagemodell-sprache", "de");
  t("gespeicherte Wahl geht vor", spracheNeuErkennen() === "de");
  window.localStorage.setItem("waagemodell-sprache", "xx");
  t("unbekannte gespeicherte Wahl → Gerät", spracheNeuErkennen() === "en");

  /* ---- Daten: jede Station, jede Meldung, jeder Kontext ist übersetzt ---- */
  setzeSprache("en", false);
  const fehlt = [];
  for (const p of PFADE) {
    if (!p.en || !p.en.titel) fehlt.push(p.id);
    for (const s of p.stationen) {
      for (const f of ["titel", "kurz", "merk", "beispiel", "tipps"]) {
        if (!s.en || !(f in s.en)) fehlt.push(`${s.id}.${f}`);
        else if (Array.isArray(s.de[f]) && s.de[f].length !== s.en[f].length) fehlt.push(`${s.id}.${f} (Länge)`);
      }
      const text = [s.titel, s.kurz, ...s.merk, ...s.tipps, ...s.beispiel.flat()].join(" ");
      if (reste(text)) fehlt.push(`${s.id}: ${reste(text)}`);
    }
  }
  t("Stationen vollständig übersetzt" + (fehlt.length ? ": " + fehlt.join(", ") : ""), fehlt.length === 0);
  t("Getter liefern Englisch", STATIONEN["gl-1"].titel === "Solving equations by trial and error" && PFADE[1].titel === "Systems of linear equations");
  const meld = Object.entries(MELDUNGEN).flatMap(([k, m]) => ["frage", "direkt"].map((s) => [k + "." + s, m[s]({ n: 3, label: "I" })]))
    .filter(([, v]) => reste(v));
  t("Meldungen englisch" + (meld.length ? ": " + meld.map((m) => m[0]).join(", ") : ""), meld.length === 0);
  t("Kontexte englisch", Object.values(CONTEXTS).every((c) => !reste([c.name, c.unit, c.xName, c.yName, c.story, c.frage].join(" "))));
  t("Stufen englisch", LEVELS.every((l) => /^Level \d/.test(l.name) && !reste(l.hint)));
  t("Vollversion-Funktionen englisch", Object.values(FUNKTIONEN).every((f) => !reste(f)));
  t("Sachtext englisch", sachtext(P(3, 0, 2), P(1, 0, 8), CONTEXTS.markt) === "3 flour sacks and 2 kilo weights weigh as much as one flour sack and 8 kilo weights. How heavy is a flour sack?");
  t("Sachtext Einzahl", /^One box weighs|^One box is as many as/.test(sachtext(P(1, 0, 0), P(0, 0, 8), CONTEXTS.schachtel)));
  let parserText = "";
  try { parseEquation("2x + 3"); } catch (e) { parserText = e.message; }
  t("Parserfehler englisch", parserText === "The input needs exactly one equals sign.");

  /* Erzeugte Aufgaben und Rückmeldungen */
  const sachFehler = [];
  for (let i = 0; i < 60; i++) {
    for (const id of ["gl-10", "lgs-8"]) {
      const a = STATIONEN[id].gen();
      const text = a.vorstufe.text + " " + Object.values(a.vorstufe.variablen).join(" ");
      if (reste(text) || /€/.test(text)) sachFehler.push(text);
    }
  }
  t("Sachaufgaben englisch" + (sachFehler.length ? ": " + sachFehler[0] : ""), sachFehler.length === 0);
  const auf = { art: "gleichung", gl: [parseEquation("2x + 3 = 11")], loesung: loese([parseEquation("2x + 3 = 11")]) };
  t("Bewertung englisch: richtig", bewerte(auf, { x: "4" }).text === "Correct: x = 4.");
  t("Bewertung englisch: falsch", !reste(bewerte(auf, { x: "5" }).text) && /^Check with x = 5/.test(bewerte(auf, { x: "5" }).text));
  const kl = STATIONEN["gl-7"].gen();
  t("Vorstufe englisch", !reste(pruefeVorstufe(kl, "").text) && !reste(pruefeVorstufe(kl, kl.vorstufe.text).text));

  /* ---- Oberfläche auf Englisch ---- */
  const { fehler } = makeDom("", { frisch: true, sprache: "en" });
  spracheNeuErkennen();
  const root = createRoot(document.getElementById("root"));
  const { txt, knopf, klick, tippe, eingabefeld } = tools(act);
  act(() => root.render(React.createElement(AppModul.default)));
  const pruefe = (name) => { const r = reste(txt()); t(`${name}: keine deutschen Reste${r ? " (" + r + ")" : ""}`, !r); };

  t("Startseite englisch", txt().includes("Equations in balance") && txt().includes("Systems of linear equations") && txt().includes("Learning paths"));
  t("html lang = en", document.documentElement.lang === "en");
  pruefe("Startseite");

  klick(knopf("About"));
  t("Über die App englisch", txt().includes("Substitution method") && txt().includes("collects no data"));
  pruefe("Über die App");
  klick(knopf("close"));

  klick(knopf("Privacy & legal notice"));
  const rahmen = () => document.querySelector("iframe");
  t("Datenschutz englisch eingebettet", rahmen().getAttribute("src") === "./datenschutz-en.html");
  klick(knopf("Legal notice"));
  t("Impressum englisch eingebettet", rahmen().getAttribute("src") === "./impressum-en.html");
  klick(knopf("close"));

  /* Gleichung lösen */
  klick(document.querySelector("#t-gl"));
  pruefe("Arbeitsfläche");
  klick(knopf("Task"));
  pruefe("Bereich Aufgabe");
  tippe(eingabefeld(), "3x + 2 = x + 8");
  klick(knopf("Build scale"));
  t("Waage gebaut (englisch)", txt().includes("Scale built."));
  klick(knopf("Mathematical transformations"));
  klick(knopf("− ball"));
  klick(knopf("− ball"));
  t("Umformung englisch gemeldet", txt().includes("on both sides – the scale stays balanced."));
  klick(knopf("− x-block"));
  klick(knopf("split into 2 piles"));
  t("Teilen englisch", txt().includes("Take 1 piles away") || txt().includes("Take 1 of 2 piles away"));
  klick(knopf("Take piles away"));
  t("Lösung erreicht", txt().includes("x = 3"));
  pruefe("Nach dem Umformen");

  /* Einstellungen und Sprachwechsel */
  klick(knopf("Settings"));
  t("Sprachwahl vorhanden", !!knopf("Deutsch") && !!knopf("English"));
  pruefe("Einstellungen");
  klick(knopf("Deutsch"));
  t("Wechsel auf Deutsch wirkt sofort", txt().includes("Einstellungen") && txt().includes("Erweiterungen") && sprache() === "de");
  t("Wahl gespeichert", window.localStorage.getItem("waagemodell-sprache") === "de");
  t("Aufgabe bleibt beim Wechsel erhalten", txt().includes("x = 3"));
  klick(knopf("English"));
  t("zurück auf Englisch", txt().includes("Extras") && window.localStorage.getItem("waagemodell-sprache") === "en");

  /* Lernpfade */
  klick(knopf("Home"));
  klick(document.querySelector("#t-lp"));
  t("Lernpfade englisch", txt().includes("Solving equations") && txt().includes("stations done"));
  pruefe("Lernpfad-Übersicht");
  klick(document.querySelector("[data-station='gl-1']"));
  t("Einführung englisch", txt().includes("Remember") && txt().includes("Example"));
  pruefe("Einführung");
  klick(knopf("Let’s go"));
  pruefe("Station");
  const zeile = [...document.querySelectorAll("[data-lp-aufgabe] > div")].map((d) => d.textContent).find((z) => z.includes("="));
  const l = loese([parseEquation(zeile)]);
  tippe(document.querySelector("[data-lp-x]"), fStr(l.x));
  klick(knopf("check"));
  t("Lernpfad: richtig auf Englisch", /^Correct: x = /.test(document.querySelector("section [role='status']").textContent));
  pruefe("Station nach Antwort");

  t("keine Konsolenfehler", fehler.length === 0);
  act(() => root.unmount());
  setzeSprache("de", false);
  window.localStorage.setItem("waagemodell-sprache", "de");
  t("tr nach Rücksetzen deutsch", tr("a", "b") === "a");
}
