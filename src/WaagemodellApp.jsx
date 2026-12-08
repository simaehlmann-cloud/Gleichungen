import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Eye, Divide, X as XIcon, ArrowLeftRight, Lightbulb,
  Check, Undo2, Redo2, Maximize2, Presentation, Trash2, Link2, Link2Off, Play,
  Dices, Printer, GraduationCap, Scissors, Copy, AlertTriangle, ChevronDown, ChevronUp, Link as LinkIcon,
  Settings2, ListChecks, Plus, Minus, Lock, Sparkles, Home,
} from "lucide-react";

import { C, MONO, SERIF } from "./lib/tokens.js";
import {
  F, fEq, fAdd, fSub, fMul, fDiv, fVal, fZero, fAbs, fStr, isInt,
  KIND, P, panAdd, panScale, panVal, panEmpty, termParts, termStr, eqOf, noteStr,
} from "./lib/fraction.js";
import { Capacitor } from "@capacitor/core";
import { exportPDF, exitAndroid } from "./lib/exportPDF.js";
import { series, worksheetPDF, currentWorksheetPDF } from "./lib/worksheet.js";
import { decodeState, encodeState, STATE_STORAGE_KEY, blockedLinkFeature } from "./lib/stateCodec.js";
import { parseEquation } from "./lib/parser.js";
import { representable, repairSteps, levelValues, mkScale, withStep, resetUid, einseitig, relation, panSub, deltaNote } from "./lib/model.js";
import { MELDUNGEN, CONTEXTS, sachtext } from "./lib/texts.js";
import { STILE, STIL_KEYS, stilOf, stilLaden, stilSpeichern } from "./lib/stile.js";
import { useVollversion, FUNKTIONEN } from "./lib/vollversion.js";
import { A1, A2, LEVELS, genTask, genNeg } from "./lib/tasks.js";
import { Piece } from "./components/Piece.jsx";
import { Waage } from "./components/Waage.jsx";
import { Gruppieren } from "./components/Gruppieren.jsx";
import { pruefeGruppen, pruefeWegnehmen } from "./lib/gruppieren.js";
import { Startseite, Ueber, Rechtliches } from "./components/Startseite.jsx";
import { LernpfadUebersicht, LernpfadLeiste } from "./components/Lernpfad.jsx";
import { STATIONEN, bewerte, pruefeVorstufe, loese, loesungsText, zahl } from "./lib/lernpfade.js";
import * as Fortschritt from "./lib/fortschritt.js";
import { tr, useSprache, locale } from "./lib/i18n.js";

const BEDIEN_KEY = "waagemodell-bedienmodus";
const bedienLaden = () => { try { const v = window.localStorage.getItem(BEDIEN_KEY); if (["guided","group","classic"].includes(v)) return v; } catch {} return "guided"; };

/* Kurznamen der Stolperstellen für die Lehrkraft-Übersicht (deutsch: wie bisher der Schlüssel) */
const STOLPER_EN = {
  eingabe: "input", einsetzen: "substitute", gleichsetzen: "equate", hinueber: "moved across", "leer-seite": "empty pan",
  "loesung-falsch": "wrong solution", "teilt-nicht": "doesn't divide", umtragen: "between scales", "zu-viel": "too many", lernpfad: "learning path",
};
const stolperName = (k) => tr(k, STOLPER_EN[k] || k);

/* ================= App ================= */
export default function WaagemodellApp() {
  const [lang, setLang] = useSprache();
  const [mode, setMode] = useState("einzeln");
  const [scales, setScales] = useState(() => [mkScale("I", P(), P())]);
  const [task, setTask] = useState([]);
  const [phase, setPhase] = useState("bauen");
  const [activeId, setActiveId] = useState(1);
  const [partnerId, setPartnerId] = useState(null);
  const [anti, setAnti] = useState(false);
  const [showY, setShowY] = useState(false);
  /* Geführtes Arbeiten ist die Voreinstellung. Klassisch erhält freie einseitige Züge. */
  const [bedienmodus, setBedienmodus] = useState(bedienLaden);
  const [coupled, setCoupled] = useState(() => bedienLaden() !== "classic");
  const [gruppenWerkzeug, setGruppenWerkzeug] = useState(false);
  const [rechenOffen, setRechenOffen] = useState(() => bedienLaden() === "classic");
  const bedienWaehlen = (m) => { setBedienmodus(m); setCoupled(m !== "classic"); setGruppenWerkzeug(m === "group"); setRechenOffen(m === "classic"); try { window.localStorage.setItem(BEDIEN_KEY,m); } catch {} };
  const [ctxKey, setCtxKey] = useState("algebra");
  const [xv, setXv] = useState(1);
  const [yv, setYv] = useState(1);
  const [edit, setEdit] = useState(false);
  const [amount, setAmount] = useState("1");
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [presenting, setPresenting] = useState(false);
  const [compact, setCompact] = useState(true);
  const [ansicht, setAnsicht] = useState("beides");
  const [eq1, setEq1] = useState("3x + 2 = x + 8");
  const [eq2, setEq2] = useState("2x + y = 12");
  const [pending, setPending] = useState(null);
  const [stage, setStage] = useState(null);
  const [level, setLevel] = useState(1);
  const [guessX, setGuessX] = useState("");
  const [guessY, setGuessY] = useState("");
  const [log, setLog] = useState([]);
  const [showTeacher, setShowTeacher] = useState(false);
  const [hintStyle, setHintStyle] = useState("frage");
  const [activeSide, setActiveSide] = useState("L");
  const [kalkuel, setKalkuel] = useState(false);
  const [ziel, setZiel] = useState("");
  const [zeigeLoesung, setZeigeLoesung] = useState(false);
  const [share, setShare] = useState(null);
  const [msg, setMsg] = useState(() => ({ t: tr("Zieh Teile aus der Kiste auf die Schalen – jede Seite für sich. Die Gleichung entsteht mit.", "Drag pieces from the box onto the pans – one side at a time. The equation builds up as you go."), ok: true }));
  const [probing, setProbing] = useState(false);
  const [probieren, setProbieren] = useState(false);
  /* Startseite oder Arbeitsfläche. Mit Aufgabe oder Stand im Link geht es direkt
     zur Arbeitsfläche. "panel" ist der aufgeklappte Bereich unter der Kopfleiste. */
  const mitLink = typeof window !== "undefined" && /[?&](st|eq)=/.test(window.location.search);
  const [seite, setSeite] = useState(mitLink ? "arbeit" : "start");
  /* Lernpfad: lp ist die laufende Aufgabe einer Station (null = freies Arbeiten). */
  const [lp, setLp] = useState(null);
  const [lpStand, setLpStand] = useState(Fortschritt.laden);
  const [lpAuswahl, setLpAuswahl] = useState(null);
  const [waageHilfe, setWaageHilfe] = useState(false);
  const lpStation = lp ? STATIONEN[lp.stationId] : null;
  const waageVerdeckt = !!(lpStation && lpStation.waage === "aus" && !waageHilfe);
  /* Probierstationen: nur Regler und Probe – Umformen kommt erst ab der nächsten Station */
  const nurProbieren = !!(lpStation && lpStation.probieren);
  const [stil, setStil] = useState(stilLaden);
  const [panel, setPanel] = useState(null);
  /* Rechte Spalte (Rechenweg) – anfangs aus, damit die Arbeitsfläche ruhig bleibt. */
  const [rechts, setRechts] = useState(() => { try { return window.localStorage.getItem("waagemodell-rechts") === "1"; } catch (e) { return false; } });
  const rechtsUmschalten = () => { const v = !rechts; setRechts(v); try { window.localStorage.setItem("waagemodell-rechts", v ? "1" : "0"); } catch (e) { /* privater Modus */ } };
  /* Vollversion: gesperrte Funktionen öffnen den Kaufbereich statt zu reagieren. */
  const V = useVollversion();
  const [gesperrt, setGesperrt] = useState(null);
  const frei = (funktion) => {
    if (V.voll) return true;
    setGesperrt(funktion); setPanel("vollversion");
    return false;
  };
  const waehleStil = (k) => { if (k === "real" && !frei("stil")) return; setStil(k); stilSpeichern(k); };
  const umschalten = (name) => setPanel((p) => (p === name ? null : name));
  const [hl, setHl] = useState(null);
  const [enter, setEnter] = useState(null);
  const [fly, setFly] = useState([]);
  const flyId = useRef(0);
  const enterTimer = useRef(null);
  const flyTimers = useRef([]);
  useEffect(() => () => { clearTimeout(enterTimer.current); flyTimers.current.forEach(clearTimeout); }, []);
  const rootRef = useRef(null);
  const startSuche = useRef(typeof window !== "undefined" ? window.location.search : "");
  const wiederhergestellt = useRef(false);

  /* Wurde der Kauf erstattet, fällt die realistische Waage auf Comic zurück. */
  const stilJetzt = !V.voll && stil === "real" ? "comic" : stil;
  const ctx = useMemo(() => ({ ...CONTEXTS[ctxKey], stil: stilJetzt }), [ctxKey, stilJetzt, lang]);
  const stilHoehe = stilOf(stilJetzt).hoehe;
  const active = scales.find((s) => s.id === activeId) || scales[0];
  const partner = scales.find((s) => s.id === partnerId && s.id !== active.id) || scales.find((s) => s.id !== active.id) || null;
  const hasY = mode === "lgs" || showY || scales.some((s) => !fZero(s.L.y) || !fZero(s.R.y));

  const [vp, setVp] = useState({ w: 1024, h: 768 });
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth || 1024, h: window.innerHeight || 768 });
    on();
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => { window.removeEventListener("resize", on); window.removeEventListener("orientationchange", on); };
  }, []);
  const landscape = vp.w >= vp.h;
  const twoUp = scales.length > 1;
  const bare = presenting && compact;
  const rechtsJetzt = rechts || !!(lpStation && lpStation.rechts);
  const zeigeWaage = (!presenting || ansicht !== "protokoll") && !waageVerdeckt;
  const zeigeProt = presenting ? ansicht !== "waage" : rechtsJetzt;
  const offen = scales.some((sc) => sc.anker);
  const gruppenMoeglich = phase === "umformen" && !nurProbieren && zeigeWaage && !presenting && !offen && !stage;
  const gruppenAktiv = gruppenWerkzeug && gruppenMoeglich;
  useEffect(() => { if (!gruppenMoeglich) setGruppenWerkzeug(false); }, [gruppenMoeglich]);
  useEffect(() => { setGruppenWerkzeug(bedienmodus === "group" && gruppenMoeglich); }, [seite, lp?.stationId, phase, task, bedienmodus]);
  useEffect(() => { if (lp) setRechenOffen(true); }, [lp?.stationId]);
  const alleinstehend = presenting && ansicht !== "beides";
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const z = useMemo(() => {
    if (!presenting) {
      if (vp.w < 900) return clamp((vp.w - 40) / 410, 0.62, 1);
      /* Tablet und Desktop: Die Waage wächst mit – begrenzt durch die linke Spalte
         (neben dem Rechenweg teilen sich beide Spalten den Rest) und die Bildschirmhöhe. */
      const breite = Math.min(vp.w - 32, 1120);
      const spalte = zeigeProt ? 460 + Math.max(0, breite - 16 - 460 - 320) / 2 : breite;
      const proWaage = twoUp && spalte >= 820 ? spalte / 2 - 8 : spalte;
      /* Im Lernpfad steht die Aufgabenleiste über der Waage: Dann darf die Waage
         kleiner werden, damit Waage und Kiste zusammen auf den Bildschirm passen. */
      if (lp) return clamp(Math.min((proWaage - 10) / 410, (vp.h - 470) / (stilHoehe + 7)), 0.7, 1.6);
      return clamp(Math.min((proWaage - 10) / 410, (vp.h - 330) / (stilHoehe + 7)), 1, 1.6);
    }
    const cols = twoUp && landscape ? 2 : 1;
    const anteil = ansicht === "waage" ? 1 : 0.58;
    const paneW = (landscape ? vp.w * anteil : vp.w) - 60;
    const paneH = (landscape ? vp.h - (bare ? 90 : 170) : vp.h * (twoUp ? 0.30 : 0.52) + (bare ? 60 : 0)) - 20;
    return clamp(Math.min(paneW / (cols * 410), paneH / (stilHoehe + 7)), 0.6, 2.6);
  }, [presenting, vp, landscape, twoUp, bare, ansicht, stilHoehe, zeigeProt, !!lp]);
  /* Eigener Faktor für die Schriftgröße im Protokoll */
  const zP = useMemo(() => {
    if (!presenting) return 1;
    if (ansicht !== "protokoll") return z;
    return clamp(Math.min(vp.w / 640, vp.h / 460), 1, 2.8);
  }, [presenting, ansicht, z, vp]);

  const amt = Math.max(1, Math.min(99, Math.round(Number(String(amount).replace(",", ".")) || 1)));
  const amtSplit = Math.max(2, amt);

  const meldung = (kind, a) => {
    const m = MELDUNGEN[kind];
    if (!m) return "";
    const v = m[hintStyle] || m.direkt;
    return typeof v === "function" ? v(a || {}) : v;
  };
  const warn = (kind, a, aktion) => {
    const t = MELDUNGEN[kind] ? meldung(kind, a) : String(a || "");
    setMsg({ t, ok: false, aktion });
    setLog((l) => [...l, { kind, t, when: new Date().toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" }), eq: eqOf(active.L, active.R, ctx.sym) }]);
  };

  /* ---- Lösung & Probe ---- */
  const loesung = useMemo(() => {
    try {
      const base = task.length ? task : scales.slice(0, mode === "lgs" ? 2 : 1);
      const l = loese(base);
      if (l.art === "zwei") return { text: tr("zwei Variablen – Lösungspaare probieren", "two variables – try pairs of solutions") };
      if (l.art === "keine") return { text: tr("keine Lösung", "no solution") };
      if (l.art === "alle") return { text: base.length === 2 ? tr("unendlich viele Lösungspaare", "infinitely many pairs of solutions") : tr("alle Zahlen sind Lösung", "every number is a solution") };
      return { x: l.x, y: l.y, text: `${ctx.sym.x} = ${fStr(l.x)}` + (l.y ? `,  ${ctx.sym.y} = ${fStr(l.y)}` : "") };
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      return { text: e.message, error: true };
    }
  }, [scales, task, mode, ctx, lang]);

  const probe = useMemo(() => {
    if (!loesung.x) return null;
    const base = task.length ? task : scales.slice(0, mode === "lgs" ? 2 : 1);
    const value = p => fAdd(fAdd(fMul(p.x, loesung.x), fMul(p.y, loesung.y || F(0))), p.k);
    try {
      return base.map((t, i) => { const l = value(t.L), r = value(t.R); return { i, l: fStr(l), r: fStr(r), eq: eqOf(t.L, t.R, ctx.sym), ok: fEq(l, r) }; });
    } catch (e) { if (!(e instanceof RangeError)) throw e; return null; }
  }, [loesung, task, scales, mode, ctx]);

  const solNums = useMemo(() => {
    if (phase !== "umformen" || !loesung.x) return null;
    return { x: fVal(loesung.x), y: loesung.y ? fVal(loesung.y) : 1 };
  }, [phase, loesung]);

  const anzeige = (s) => {
    if (probing) return { x: xv, y: yv, ok: true, hint: null };
    if (solNums) return { ...solNums, ok: true, hint: null };
    try {
    const lv = levelValues(s.L, s.R, xv, yv);
    if (!lv.ok) return { ...lv, hint: tr("so kommt sie nie ins Gleichgewicht", "it will never balance like this") };
    const nice = (f, v) => (f ? fStr(f) : Math.round(v * 100) / 100);
    let hint = null;
    if (!fZero(fSub(s.L.x, s.R.x)) && fZero(fSub(s.L.y, s.R.y))) hint = tr(`im Gleichgewicht, wenn ${ctx.sym.x} = ${nice(lv.xF, lv.x)}`, `balanced if ${ctx.sym.x} = ${nice(lv.xF, lv.x)}`);
    else if (fZero(fSub(s.L.x, s.R.x)) && !fZero(fSub(s.L.y, s.R.y))) hint = tr(`im Gleichgewicht, wenn ${ctx.sym.y} = ${nice(lv.yF, lv.y)}`, `balanced if ${ctx.sym.y} = ${nice(lv.yF, lv.y)}`);
    return { ...lv, hint };
    } catch (e) { if (!(e instanceof RangeError)) throw e; return { x: xv, y: yv, ok: false, hint: e.message }; }
  };

  /* ---- Zustand ---- */
  const commit = (next, message) => {
    if (next.length > 64 || next.some(sc => sc.label.length > 512 || sc.prot.length > 2000)) throw new RangeError(tr("Zu viele Waagen oder Rechenschritte. Schließe eine Hilfswaage oder beginne eine neue Aufgabe.", "Too many scales or steps. Close an auxiliary scale or start a new task."));
    setPast((p) => [...p.slice(-40), scales]); setFuture([]); setScales(next); setStage(null); if (message) setMsg(message); };
  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [scales, ...f].slice(0, 40));
    const previous = past[past.length - 1];
    setScales(previous); if (!previous.some(s => s.id === activeId)) setActiveId(previous[0].id); setPast(past.slice(0, -1)); setStage(null);
    setMsg({ t: tr("Ein Schritt zurück.", "One step back."), ok: true });
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p.slice(-40), scales]);
    setScales(future[0]); if (!future[0].some(s => s.id === activeId)) setActiveId(future[0][0].id); setFuture(future.slice(1)); setStage(null);
    setMsg({ t: tr("Wieder vorwärts.", "Forward again."), ok: true });
  };

  /* ---- Animationen ---- */
  const rectOf = (sel) => { const el = document.querySelector(sel); return el ? el.getBoundingClientRect() : null; };
  const animatePan = (id, kind, pairs) => {
    const target = rectOf('[data-drop="tray"]');
    const items = []; const entering = {};
    ["L", "R"].forEach((side, i) => {
      const pr = pairs[i]; if (!pr) return;
      const [o, nv] = pr.map(Math.abs);
      if (!Number.isInteger(o)) return;
      if (nv < o) {
        const els = document.querySelectorAll(`[data-drop="pan:${id}:${side}"] [data-piece="${kind}"]`);
        Array.from(els).slice(-(o - nv)).forEach((el) => {
          const r = el.getBoundingClientRect();
          items.push({
            id: ++flyId.current, kind, neg: el.getAttribute("data-neg") === "1",
            x: r.left, y: r.top,
            dx: target ? target.left + target.width / 2 - r.left - r.width / 2 : 0,
            dy: target ? target.top + 18 - r.top : 70,
          });
        });
      } else if (nv > o) entering[`${id}:${side}:${kind}`] = o;
    });
    if (items.length) {
      setFly((f) => [...f, ...items]);
      const t = setTimeout(() => {
        setFly((f) => f.filter((v) => !items.some((i2) => i2.id === v.id)));
        flyTimers.current = flyTimers.current.filter((x) => x !== t);
      }, 460);
      flyTimers.current.push(t);
    }
    if (Object.keys(entering).length) {
      setEnter(entering);
      clearTimeout(enterTimer.current);
      enterTimer.current = setTimeout(() => setEnter(null), 480);
    }
  };

  const bothSides = (id, kind, n) => {
    try {
    const s = scales.find((v) => v.id === id); if (!s || n === 0) return;
    if (s.anker) { setMsg({ t: meldung("erst-ausgleichen"), ok: false }); return; }
    const d = { x: F(0), y: F(0), k: F(0) }; d[kind] = F(n);
    const L = panAdd(s.L, d), R = panAdd(s.R, d);
    if (!anti && !kalkuel && [L, R].some((p) => KIND.some((k) => fVal(p[k]) < 0))) {
      warn("zu-viel", null, kalkuel ? null : { label: tr("ohne Waage weiterrechnen", "continue without the scale"), run: () => setKalkuel(true) }); return;
    }
    animatePan(id, kind, [[fVal(s.L[kind]), fVal(L[kind])], [fVal(s.R[kind]), fVal(R[kind])]]);
    const wort = kind === "k" ? (Math.abs(n) === 1 ? `${ctx.nomen.k.ein} ${ctx.nomen.k.sg}` : `${Math.abs(n)} ${ctx.nomen.k.pl}`) : `${Math.abs(n)}× ${kind === "x" ? ctx.xName : ctx.yName}`;
    commit(scales.map((v) => (v.id === id ? withStep(v, L, R, { op: "add", kind, n }) : v)),
      probing ? { t: n < 0 ? tr(`Auf beiden Seiten ${wort} weggenommen – die Waage bleibt, wie sie war.`, `Took ${wort} away on both sides – the scale stays as it was.`)
        : tr(`Auf beiden Seiten ${wort} dazugelegt – die Waage bleibt, wie sie war.`, `Added ${wort} on both sides – the scale stays as it was.`), ok: true }
      : { t: n < 0 ? tr(`Auf beiden Seiten ${wort} weggenommen – das Gleichgewicht bleibt.`, `Took ${wort} away on both sides – the scale stays balanced.`)
        : tr(`Auf beiden Seiten ${wort} dazugelegt – das Gleichgewicht bleibt.`, `Added ${wort} on both sides – the scale stays balanced.`), ok: true });
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };
  const oneSide = (id, side, kind, n) => {
    try {
    const s = scales.find((v) => v.id === id); if (!s) return;
    const d = { x: F(0), y: F(0), k: F(0) }; d[kind] = F(n);
    const np = panAdd(s[side], d);
    if (!anti && !kalkuel && KIND.some((k) => fVal(np[k]) < 0)) { warn("leer-seite"); return; }
    animatePan(id, kind, side === "L" ? [[fVal(s.L[kind]), fVal(np[kind])], null] : [null, [fVal(s.R[kind]), fVal(np[kind])]]);
    const r = einseitig(s, side, d);
    commit(scales.map((v) => (v.id === id ? r.scale : v)));
    if (r.art === "aequivalent") {
      setMsg({ t: probing
        ? tr(`Auf beiden Seiten ${noteStr(r.note, ctx.sym)}: Die Waage steht wieder wie vor der Umformung. Das ist eine Äquivalenzumformung.`, `${noteStr(r.note, ctx.sym)} on both sides: the scale is back to how it was before. That is an equivalence transformation.`)
        : tr(`Wieder im Gleichgewicht: auf beiden Seiten ${noteStr(r.note, ctx.sym)}. Das ist eine Äquivalenzumformung.`, `Balanced again: ${noteStr(r.note, ctx.sym)} on both sides. That is an equivalence transformation.`), ok: true });
    } else if (r.art === "zurueck") {
      setMsg({ t: probing ? tr("Wieder wie vorher.", "Back to how it was.") : tr("Wieder wie vorher – die Waage ist im Gleichgewicht.", "Back to how it was – the scale is balanced."), ok: true });
    } else {
      const sol = solNums || { x: xv, y: yv };
      const waagerecht = relation(r.scale.L, r.scale.R, sol.x, sol.y) === "=";
      setMsg({ t: meldung(waagerecht ? "einseitig-ungleich" : "einseitig"), ok: false });
    }
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };

  /* ---- Teilen & Vervielfachen als Handlung ---- */
  // Hilfestellung für einen noch nicht abgeschlossenen einseitigen Zug.
  const spiegelbar = (s) => {
    if (!s?.anker) return null;
    try {
      const dL=panSub(s.L,s.anker.L), dR=panSub(s.R,s.anker.R);
      if (panEmpty(dL) === panEmpty(dR)) return null;
      const side=panEmpty(dL)?"L":"R", d=side==="L"?dR:dL;
      if (!KIND.every(k=>isInt(d[k]))) return null;
      const p=panAdd(s[side],d);
      if (!anti && !kalkuel && KIND.some(k=>fVal(p[k])<0)) return null;
      return {side,d};
    } catch (e) { if (!(e instanceof RangeError)) throw e; return null; }
  };
  const spiegeln = () => {
    try {
      const r=spiegelbar(active); if (!r) return;
      const erg=einseitig(active,r.side,r.d);
      if (erg.art!=="aequivalent") return;
      commit(scales.map(v=>v.id===active.id?erg.scale:v),{t:tr("Jetzt ist auf beiden Seiten dasselbe passiert. Das ist eine Äquivalenzumformung.","Now both pans have changed in the same way. This is an equivalence transformation."),ok:true});
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({t:e.message,ok:false}); }
  };
  const gruppenAnwenden = (id, gruppen) => {
    try {
      const s = scales.find(v => v.id === id);
      if (!gruppenMoeglich || !s || s.id !== active.id) return;
      const r = pruefeGruppen(s, gruppen);
      if (!r.ok) { setMsg({t:tr("Die Haufen passen noch nicht.","The piles do not match yet."),ok:false}); return; }
      commit(scales.map(v=>v.id===id?withStep(v,r.L,r.R,{op:"div",n:r.n}):v), {t:tr(`Richtig! Auf beiden Seiten bleibt ein Haufen. Du hast durch ${r.n} geteilt.`,`Correct! One pile remains on each pan. You divided by ${r.n}.`),ok:true});
      setGruppenWerkzeug(false);
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({t:e.message,ok:false}); }
  };
  /* Gleiche Haufen links und rechts markiert → auf beiden Seiten wegnehmen (Subtraktion) */
  const gruppenWegnehmen = (id, gruppen) => {
    try {
      const s = scales.find(v => v.id === id);
      if (!gruppenMoeglich || !s || s.id !== active.id) return;
      const r = pruefeWegnehmen(s, gruppen);
      if (!r.ok) { setMsg({t:tr("Die Haufen passen noch nicht.","The piles do not match yet."),ok:false}); return; }
      const w = termStr(r.weg, ctx.sym);
      commit(scales.map(v=>v.id===id?withStep(v,r.L,r.R,deltaNote(r.d)):v), {t:tr(`Auf beiden Seiten ${w} weggenommen – das Gleichgewicht bleibt.`,`Took ${w} away on both sides – the scale stays balanced.`),ok:true});
      setGruppenWerkzeug(false);
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({t:e.message,ok:false}); }
  };
  const startStage = (type, anzahl = amtSplit) => {
    try {
    if (offen) { setMsg({ t: meldung("erst-ausgleichen"), ok: false }); return; }
    const n = anzahl;
    if (type === "div") {
      const teilbar = [active.L, active.R].every((p) => KIND.every((k) => isInt(fDiv(p[k], F(n)))));
      if (!teilbar) {
        if (kalkuel) {
          const f = F(1, n);
          commit(scales.map((v) => (v.id === active.id ? withStep(v, panScale(active.L, f), panScale(active.R, f), { op: "div", n, frei: true }) : v)),
            { t: tr(`Ohne Waage gerechnet: beide Seiten durch ${n} geteilt.`, `Calculated without the scale: both sides divided by ${n}.`), ok: true });
          return;
        }
        warn("teilt-nicht", { n }, { label: tr("ohne Waage weiterrechnen", "continue without the scale"), run: () => setKalkuel(true) });
        return;
      }
    }
    setStage({ scaleId: active.id, type, n });
    setMsg({ t: type === "div" ? tr(`Beide Waagschalen sind in ${n} gleich schwere Haufen zerlegt. Nimm auf beiden Seiten ${n - 1} Haufen weg – ein Haufen bleibt liegen.`, `Both pans are split into ${n} equally heavy piles. Take ${n - 1} piles away on both sides – one pile stays.`) : tr(`Beide Waagschalen ${n}-mal nebeneinander gelegt. Schütte sie zusammen – das Gleichgewicht bleibt.`, `Both pans laid out ${n} times side by side. Pour them together – the scale stays balanced.`), ok: true });
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };
  const applyStage = () => {
    try {
    if (!stage) return;
    const s = scales.find((v) => v.id === stage.scaleId);
    const f = stage.type === "div" ? F(1, stage.n) : F(stage.n);
    commit(scales.map((v) => (v.id === s.id ? withStep(v, panScale(s.L, f), panScale(s.R, f), { op: stage.type, n: stage.n }) : v)),
      { t: stage.type === "div" ? tr("Auf jeder Seite ist ein Haufen liegen geblieben.", "One pile is left on each side.") : tr("Zusammengeschüttet.", "Poured together."), ok: true });
    setStage(null);
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };
  const swapSides = () => {
    try { return offen ? setMsg({ t: meldung("erst-ausgleichen"), ok: false }) : commit(scales.map((v) => (v.id === active.id ? withStep(v, v.R, v.L, { op: "swap" }) : v)), { t: tr("Die Waagschalen wurden vertauscht.", "The pans have been swapped."), ok: true }); }
    catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); }
  };

  /* ---- Drag & Drop ---- */
  const dragRef = useRef(null);
  const [dragView, setDragView] = useState(null);
  const [hot, setHot] = useState(null);
  useEffect(() => { if (gruppenAktiv && dragRef.current) { dragRef.current=null; setDragView(null); setHot(null); } }, [gruppenAktiv]);
  const startDrag = (e, kind, from, sign = 1, menge = 1) => {
    e.preventDefault(); e.stopPropagation();
    if (nurProbieren || gruppenAktiv || dragRef.current) return;
    dragRef.current = { kind, from, sign, menge, pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
    setDragView({ kind, sign, menge, from, x: e.clientX, y: e.clientY });
  };
  const dropTargetAt = (cx2, cy2) => {
    if (typeof document === "undefined" || typeof document.elementFromPoint !== "function") return null;
    const el = document.elementFromPoint(cx2, cy2);
    const node = el && el.closest ? el.closest("[data-drop]") : null;
    return node ? node.getAttribute("data-drop") : null;
  };
  useEffect(() => {
    if (!dragView) return;
    /* Am oberen oder unteren Rand mitscrollen: Auf dem iPad passen Kiste und
       Waagschalen nicht immer zugleich auf den Bildschirm. */
    let rand = 0, raf = 0;
    const scrollen = () => { if (rand) { window.scrollBy(0, rand); raf = requestAnimationFrame(scrollen); } else raf = 0; };
    const move = (e) => {
      const d = dragRef.current; if (!d || (d.pointerId != null && e.pointerId != null && d.pointerId !== e.pointerId)) return;
      const h = window.innerHeight || 0;
      rand = e.clientY < 70 ? -14 : h && e.clientY > h - 70 ? 14 : 0;
      if (rand && !raf) raf = requestAnimationFrame(scrollen);
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 6) d.moved = true;
      setDragView({ kind: d.kind, sign: d.sign, menge: d.menge, from: d.from, x: e.clientX, y: e.clientY });
      setHot(dropTargetAt(e.clientX, e.clientY));
    };
    const up = (e) => {
      const d = dragRef.current; if (!d || (d.pointerId != null && e.pointerId != null && d.pointerId !== e.pointerId)) return;
      rand = 0; dragRef.current = null; setDragView(null); setHot(null);
      if (e.type !== "pointercancel") handleDrop(d, dropTargetAt(e.clientX, e.clientY));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => { rand = 0; if (raf) cancelAnimationFrame(raf); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, [dragView, scales, coupled, anti, activeId, ctxKey, phase, stage, gruppenAktiv]);

  const pieceActivate = (kind, from) => {
    if (nurProbieren || gruppenAktiv) return;
    const m = 1; /* Tastatur wie Tippen: ein Teil */
    if (phase === "bauen") buildDrop(from.scaleId, from.side, kind, -from.sign * m);
    else if (coupled && !scales.find(s=>s.id===from.scaleId)?.anker) bothSides(from.scaleId, kind, -from.sign * m);
    else oneSide(from.scaleId, from.side, kind, -from.sign * m);
  };
  const trayActivate = (kind, sign) => {
    if (nurProbieren || gruppenAktiv) return;
    if (phase === "bauen") buildDrop(activeId, activeSide, kind, sign);
    else if (coupled && !active.anker) bothSides(activeId, kind, sign);
    else oneSide(activeId, activeSide, kind, sign);
  };

  const jumpTo = (id, i) => {
    const s = scales.find((v) => v.id === id); if (!s || i >= s.prot.length - 1) return;
    const r = s.prot[i];
    const prot = s.prot.slice(0, i + 1).map((e, j) => (j === i ? { ...e, note: null, bad: false } : e));
    commit(scales.map((v) => (v.id === id ? { ...v, L: r.L, R: r.R, prot, anker: null } : v)),
      { t: tr(`Zurück zu Schritt ${i + 1}. Alles danach ist verworfen.`, `Back to step ${i + 1}. Everything after it has been discarded.`), ok: true });
  };

  /* Aufbauphase: eine oder mehrere Schalen in einem Schritt verändern.
     Mehrere Änderungen müssen zusammen angewandt werden, sonst überschreibt
     die zweite die erste, weil der Zustand aus der Closure noch der alte ist. */
  const buildApply = (id, aenderungen, text) => {
    try {
    const s = scales.find((v) => v.id === id); if (!s) return;
    const neu = { L: { ...s.L }, R: { ...s.R } };
    for (const { side, kind, n } of aenderungen) {
      if (!n) continue;
      const alt = fVal(neu[side][kind]);
      const nv = fAdd(neu[side][kind], F(n));
      if (!anti && !kalkuel && fVal(nv) < 0) { setMsg({ t: meldung("leer-seite"), ok: false }); return; }
      neu[side][kind] = nv;
      animatePan(id, kind, side === "L" ? [[alt, fVal(nv)], null] : [null, [alt, fVal(nv)]]);
    }
    const next = scales.map((v) => (v.id === id
      ? { ...v, L: neu.L, R: neu.R, anker: null, prot: [{ L: neu.L, R: neu.R, note: null }] }
      : v));
    commit(next, { t: text || tr("Aufbau: die Gleichung entsteht Stück für Stück mit.", "Build: the equation builds up piece by piece."), ok: true });
    setTask([]);
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };
  const buildDrop = (id, side, kind, n) => buildApply(id, [{ side, kind, n }]);

  function handleDrop(d, target) {
    if (gruppenAktiv) return;
    if (stage) { setMsg({ t: tr("Erst den Teilen-Schritt abschließen oder abbrechen.", "Finish or cancel the splitting step first."), ok: false }); return; }
    const bauen = phase === "bauen";
    const fromPan = d.from !== "tray";
    const m = d.menge || 1;
    const take = (mm = m) => (bauen ? buildDrop(d.from.scaleId, d.from.side, d.kind, -d.from.sign * mm)
      : coupled && !scales.find(s=>s.id===d.from.scaleId)?.anker ? bothSides(d.from.scaleId, d.kind, -d.from.sign * mm)
        : oneSide(d.from.scaleId, d.from.side, d.kind, -d.from.sign * mm));
    /* Tippen nimmt immer genau ein Teil – auch aus einem Zehnerbündel. Nur
       Ziehen bewegt das ganze Bündel. Sonst kämen x + 9 = 21 nicht zum Ziel. */
    if (!d.moved && fromPan) { take(1); return; }
    if (!d.moved && !fromPan) { trayActivate(d.kind, d.sign * m); return; }
    if (!target) { setMsg({ t: tr("Leg die Teile auf eine Waagschale oder zurück in die Kiste.", "Put the pieces on a pan or back into the box."), ok: false }); return; }
    if (target === "tray") { if (fromPan) take(); return; }
    const parts = target.split(":"); const scaleId = Number(parts[1]), side = parts[2];
    if (fromPan) {
      if (d.from.scaleId !== scaleId) { warn("umtragen"); return; }
      if (d.from.side !== side) {
        if (bauen) {
          buildApply(scaleId, [
            { side: d.from.side, kind: d.kind, n: -d.from.sign * m },
            { side, kind: d.kind, n: d.from.sign * m },
          ], tr("Im Aufbau darfst du Teile umlegen – beim Umformen nicht mehr.", "While building you may move pieces across – not anymore when transforming."));
          return;
        }
        warn("hinueber"); return;
      }
      return;
    }
    if (bauen) buildDrop(scaleId, side, d.kind, d.sign * m);
    else if (coupled && !scales.find(s=>s.id===scaleId)?.anker) bothSides(scaleId, d.kind, d.sign * m);
    else oneSide(scaleId, side, d.kind, d.sign * m);
  }

  /* ---- LGS ---- */
  const isolated = (s) => {
    const test = (p, q) => {
      if (fEq(p.x, F(1)) && fZero(p.y) && fZero(p.k)) return { v: "x", expr: q };
      if (fEq(p.y, F(1)) && fZero(p.x) && fZero(p.k)) return { v: "y", expr: q };
      return null;
    };
    return test(s.L, s.R) || test(s.R, s.L);
  };
  const einsetzen = (srcId, dstId) => {
    try {
    if (offen) { setMsg({ t: meldung("erst-ausgleichen"), ok: false }); return; }
    const src = scales.find((s) => s.id === srcId), dst = scales.find((s) => s.id === dstId);
    const iso = isolated(src);
    if (!iso) { warn("einsetzen", { label: src.label }); return; }
    const teile = (p) => {
      const c = iso.v === "x" ? p.x : p.y;
      const rest = iso.v === "x" ? { ...p, x: F(0) } : { ...p, y: F(0) };
      return { rest, dazu: panScale(iso.expr, c), neu: panAdd(rest, panScale(iso.expr, c)) };
    };
    const tl = teile(dst.L), tR = teile(dst.R);
    const neu = mkScale(`${dst.label}′`, tl.neu, tR.neu);
    const eintritt = {};
    [["L", tl], ["R", tR]].forEach(([side, t]) => {
      KIND.forEach((k) => {
        if (fZero(t.dazu[k])) return;
        const alt = Math.abs(fVal(t.rest[k]));
        if (Number.isInteger(alt) && Math.abs(fVal(t.neu[k])) > alt && Math.abs(fVal(t.neu[k])) <= 14) eintritt[`${neu.id}:${side}:${k}`] = alt;
      });
    });
    neu.via = "einsetzen";
    commit([...scales, neu], { t: tr(`Jeder ${iso.v === "x" ? ctx.xName : ctx.yName} aus (${dst.label}) wurde durch den Inhalt der anderen Waagschale von (${src.label}) ersetzt – beides wiegt ja gleich viel.`, `Every ${iso.v === "x" ? ctx.xName : ctx.yName} in (${dst.label}) was replaced by the contents of the other pan of (${src.label}) – after all, both weigh the same.`), ok: true });
    setActiveId(neu.id);
    if (Object.keys(eintritt).length) {
      setEnter(eintritt);
      clearTimeout(enterTimer.current);
      enterTimer.current = setTimeout(() => setEnter(null), 700);
    }
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };
  const gleichsetzen = (aId, bId) => {
    try {
    if (offen) { setMsg({ t: meldung("erst-ausgleichen"), ok: false }); return; }
    const A = scales.find((s) => s.id === aId), B = scales.find((s) => s.id === bId);
    const ia = isolated(A), ib = isolated(B);
    if (!ia || !ib || ia.v !== ib.v) { warn("gleichsetzen"); return; }
    const neu = mkScale(`${A.label}=${B.label}`, ia.expr, ib.expr);
    neu.via = "gleichsetzen";
    commit([...scales, neu], { t: tr("Beide Waagen tragen dasselbe – also wiegen auch die beiden anderen Waagschalen gleich viel.", "Both scales carry the same thing – so the two other pans weigh the same too."), ok: true });
    setActiveId(neu.id);
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };
  const addieren = (aId, bId, minus) => {
    try {
    if (offen) { setMsg({ t: meldung("erst-ausgleichen"), ok: false }); return; }
    const A = scales.find((s) => s.id === aId), B = scales.find((s) => s.id === bId), f = F(minus ? -1 : 1);
    const neu = mkScale(`${A.label}${minus ? "−" : "+"}${B.label}`, panAdd(A.L, panScale(B.L, f)), panAdd(A.R, panScale(B.R, f)));
    neu.via = "addieren";
    commit([...scales, neu], { t: minus ? tr(`Von jeder Waagschale von (${A.label}) wurde der Inhalt von (${B.label}) abgenommen.`, `The contents of (${B.label}) were taken off each pan of (${A.label}).`) : tr(`Der Inhalt von (${B.label}) wurde auf die passenden Waagschalen von (${A.label}) geschüttet.`, `The contents of (${B.label}) were poured onto the matching pans of (${A.label}).`), ok: true });
    setActiveId(neu.id);
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };

  /* ---- Laden ---- */
  const setup = (list, m, ph = "umformen") => {
    resetUid();
    const ns = list.map((p, i) => mkScale(i === 0 ? "I" : "II", p.L, p.R));
    setPast([]); setFuture([]); setPartnerId(null); setScales(ns); setTask(ph === "umformen" ? list.map((p) => ({ L: p.L, R: p.R })) : []);
    setActiveId(1); setMode(m); setXv(1); setYv(1); setStage(null); setPending(null); setGuessX(""); setGuessY(""); setPhase(ph); setProbing(false); setZeigeLoesung(false);
    if (ph === "umformen") setPanel(null);
    setSeite("arbeit");
  };
  const leereWaage = (m) => {
    setup(m === "lgs" ? [{ L: P(), R: P() }, { L: P(), R: P() }] : [{ L: P(), R: P() }], m, "bauen");
    setMsg({ t: tr("Leere Waage im Gleichgewicht. Leg Teile auf – die Gleichung entsteht rechts mit.", "Empty scale, balanced. Add pieces – the equation builds up alongside."), ok: true });
  };
  const zumAufbau = () => {
    setPhase("bauen"); setTask([]); setStage(null); setPast([]); setFuture([]);
    setScales((sc) => sc.map(v => ({ ...v, anker: null, prot: [{ L: v.L, R: v.R, note: null }] })));
    setMsg({ t: tr("Zurück im Aufbau: du kannst jede Seite wieder einzeln verändern.", "Back in build mode: you can change each side on its own again."), ok: true });
  };
  const startUmformen = () => {
    if (scales.every((s) => panEmpty(s.L) && panEmpty(s.R))) { setMsg({ t: tr("Die Waage ist noch leer. Leg erst Teile auf.", "The scale is still empty. Add some pieces first."), ok: false }); return; }
    const ns = scales.map((s) => ({ ...s, anker: null, prot: [{ L: s.L, R: s.R, note: null }] }));
    setScales(ns); setPast([]); setFuture([]); setStage(null);
    setMsg({ t: tr("Ab jetzt zählt nur noch, was auf beiden Seiten gleichzeitig passiert.", "From now on, only what happens on both sides at once counts."), ok: true });
    setTask(ns.slice(0, mode === "lgs" ? 2 : 1).map((s) => ({ L: s.L, R: s.R })));
    setPhase("umformen");
    setPanel(null);
  };
  const build = (id, side, item, delta) => {
    try {
    const next = scales.map((s) => {
      if (s.id !== id) return s;
      const p = { ...s[side], [item]: fAdd(s[side][item], F(delta)) };
      if (!anti && !kalkuel && fVal(p[item]) < 0) return s;
      const ns = { ...s, [side]: p };
      return { ...ns, prot: [{ L: ns.L, R: ns.R, note: null }] };
    });
    commit(next);
    setTask(phase === "bauen" ? [] : next.slice(0, mode === "lgs" ? 2 : 1).map((s) => ({ L: s.L, R: s.R })));
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };
  const load = (m, i) => {
    if (m === "einzeln") { const a = A1[i]; setup([{ L: a.L, R: a.R }], m); }
    else { const a = A2[i]; setup([a.A, a.B], m); }
    setMsg({ t: tr("Neue Aufgabe. Nimm auf beiden Seiten dasselbe weg, bis ein Block allein liegt.", "New task. Take the same away on both sides until a block is on its own."), ok: true });
  };
  const zufall = (lvl) => {
    const g = lvl === 4 ? genNeg() : genTask(lvl);
    setup(g.scales, g.mode);
    if (lvl === 4) setAnti(true);
    setLevel(lvl);
    setMsg({ t: (LEVELS.find((l) => l.id === lvl) || {}).hint || tr("Los geht's.", "Let's go."), ok: true });
  };
  const buildFromInput = () => {
    try {
      const list = mode === "einzeln" ? [eq1] : [eq1, eq2];
      const parsed = list.map(parseEquation);
      if (parsed.some((p) => !representable(p.L, p.R))) {
        setPending(parsed);
        setSeite("arbeit"); setPanel("aufgabe");
        setMsg({ t: meldung("nicht-darstellbar"), ok: false });
        return;
      }
      setup(parsed, mode);
      setMsg({ t: tr("Waage aufgebaut. Jedes Teil steht für einen Summanden der Gleichung.", "Scale built. Each piece stands for a term of the equation."), ok: true });
    } catch (err) { setPending(null); setSeite("arbeit"); setPanel("aufgabe"); warn("eingabe", String(err.message || err)); }
  };
  const fixPending = () => {
    try {
    if (!pending) return;
    resetUid();
    const ns = pending.map((p, i) => {
      const r = repairSteps(p.L, p.R);
      let cur = mkScale(i === 0 ? "I" : "II", p.L, p.R), L = p.L, R = p.R;
      r.steps.forEach((st) => {
        let nl, nr;
        if (st.op === "mul") { nl = panScale(L, F(st.n)); nr = panScale(R, F(st.n)); }
        else { const d = { x: F(0), y: F(0), k: F(0) }; d[st.kind] = F(st.n); nl = panAdd(L, d); nr = panAdd(R, d); }
        cur = withStep(cur, nl, nr, st); L = nl; R = nr;
      });
      return cur;
    });
    setPast([]); setFuture([]); setPartnerId(null); setScales(ns); setTask(pending.map((p) => ({ L: p.L, R: p.R }))); setActiveId(1); setPending(null); setStage(null); setPhase("umformen"); setPanel(null);
    setMsg({ t: tr("Die nötigen Umformungen stehen im Protokoll – danach liegt alles im positiven Bereich und passt auf die Waage.", "The necessary steps are in the log – after them everything is positive and fits on the scale."), ok: true });
    } catch (e) { if (!(e instanceof RangeError)) throw e; setMsg({ t: e.message, ok: false }); setStage(null); }
  };

  /* ---- Lernpfade ---- */
  const lpFrei = (id) => STATIONEN[id].index === 0 || V.voll;
  const lpLaden = (gl, st) => {
    setup(gl.map((g) => ({ L: g.L, R: g.R })), gl.length === 2 ? "lgs" : "einzeln");
    /* Probierstationen: die Waage wiegt sofort mit dem eingestellten Wert */
    if (st && st.probieren) setProbing(true);
    setMsg({ t: st && st.probieren ? tr("Bewege den Regler, bis die Waage waagerecht steht. Deine Lösung trägst du oben ein.", "Move the slider until the scale is level. Enter your solution above.")
      : st && st.waage === "aus" ? tr("Forme mit den Tasten um, bis x allein steht. Jede Umformung erscheint im Rechenweg. Deine Lösung trägst du oben ein.", "Transform with the buttons until x is on its own. Every step appears in the working. Enter your solution above.")
        : gl.length === 2 ? tr("Forme an den Waagen um. Deine Lösung trägst du oben ein.", "Transform on the scales. Enter your solution above.") : tr("Forme an der Waage um, bis ein Block allein liegt. Deine Lösung trägst du oben ein.", "Transform on the scale until a block is on its own. Enter your solution above."), ok: true });
  };
  const lpAufgabe = (id) => {
    const st = STATIONEN[id];
    if (!st || !Fortschritt.erreichbar(lpStand, id)) return;
    if (!lpFrei(id)) { frei("lernpfade"); return; }
    const a = st.gen();
    if (a.vorstufe) { setSeite("arbeit"); setPanel(null); setPending(null); setStage(null); }
    /* Jede Station bringt ihre eigenen Werkzeuge mit */
    setAnti(!!st.anti); setKalkuel(false); setCoupled(false); setShowY(false); setProbieren(!!st.probieren);
    setProbing(false); setCtxKey("algebra");
    setWaageHilfe(false); setPresenting(false);
    if (!a.vorstufe) lpLaden(a.gl, st);
    setLp({ stationId: id, aufgabe: a, stufe: a.vorstufe ? "vor" : "loesen", tipp: 0, versucht: false, gezeigt: false, erledigt: false, meldung: null });
  };
  /* Beim Verlassen die Stationswerkzeuge wieder abbauen, damit das freie Arbeiten wie gewohnt startet */
  const lpUebersicht = (auswahl = null) => {
    /* Die Lernpfad-Aufgabe nicht ins freie Arbeiten mitnehmen: dort gäbe es
       „Lösung anzeigen“. Stattdessen eine leere Waage. */
    if (lp) {
      setup([{ L: P(), R: P() }], "einzeln", "bauen");
      setMsg({ t: tr("Zieh Teile aus der Kiste auf die Schalen – jede Seite für sich. Die Gleichung entsteht mit.", "Drag pieces from the box onto the pans – one side at a time. The equation builds up as you go."), ok: true });
      setAnti(false); setProbieren(false); setProbing(false); setWaageHilfe(false);
    }
    setCoupled(bedienmodus !== "classic"); setRechenOffen(bedienmodus === "classic"); setLp(null); setLpAuswahl(auswahl); setSeite("lernpfade"); setPanel(null); setPresenting(false);
  };
  const lpVorstufe = (eingaben) => {
    if (!lp || lp.stufe !== "vor") return;
    const r = pruefeVorstufe(lp.aufgabe, eingaben);
    if (!r.ok) { setLp({ ...lp, versucht: true, meldung: { t: r.text, ok: false } }); return; }
    lpLaden(r.gl, lpStation);
    setLp({ ...lp, aufgabe: { ...lp.aufgabe, gl: r.gl }, stufe: "loesen", versucht: false, meldung: { t: r.text, ok: true } });
  };
  const lpPruefen = (antwort) => {
    if (!lp || lp.erledigt || lp.stufe !== "loesen") return;
    /* Welche Verfahren benutzt wurden, steht an den Waagen selbst (via): Was mit
       „zurück“ zurückgenommen oder geschlossen wurde, zählt damit auch nicht mehr. */
    const benutzt = new Set(scales.map((sc) => sc.via).filter(Boolean));
    const r = bewerte(lp.aufgabe, antwort, lpStation, benutzt);
    /* Probierstationen: Die Waage wiegt mit der eingetragenen Zahl – das ist die
       Probe an der Waage. Richtig → waagerecht, falsch → sie neigt sich. */
    if (lpStation.probieren && !r.leer && !antwort.art) {
      const px = zahl(antwort.x), py = zahl(antwort.y);
      if (px) setXv(fVal(px));
      if (py && (lp.aufgabe.art === "lgs" || lp.aufgabe.art === "paar")) setYv(fVal(py));
      setProbing(true);
    }
    if (r.leer) { setLp({ ...lp, meldung: { t: r.text, ok: false } }); return; }
    if (!r.ok) {
      setLp({ ...lp, versucht: true, meldung: { t: r.text, ok: false } });
      if (!r.richtigOhneVerfahren) setLog((l) => [...l, { kind: "lernpfad", t: `${lpStation.titel}: ${r.text}`, when: new Date().toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" }), eq: lp.aufgabe.zeige.join(" / ") }]);
      return;
    }
    if (lp.gezeigt) { setLp({ ...lp, erledigt: true, meldung: { t: `${r.text} ${tr("Weil die Lösung angezeigt wurde, zählt diese Aufgabe nicht mit.", "Because the solution was shown, this task doesn’t count.")}`, ok: true } }); return; }
    const id = lpStation.id, vorher = Fortschritt.geschafft(lpStand, id);
    const neu = Fortschritt.richtigGeloest(lpStand, id);
    setLpStand(neu);
    const rest = lpStation.ziel - neu[id];
    const zusatz = !vorher && Fortschritt.geschafft(neu, id)
      ? (lpStation.test ? tr(" Abschlusstest bestanden – du hast den ganzen Lernpfad geschafft!", " Final test passed – you’ve completed the whole learning path!") : tr(" Station geschafft! Die nächste Station ist jetzt frei.", " Station complete! The next station is now unlocked."))
      : rest > 0 ? tr(` Noch ${rest} richtig, dann ist die Station geschafft.`, ` ${rest} more correct and the station is complete.`) : "";
    setLp({ ...lp, versucht: true, erledigt: true, meldung: { t: r.text + zusatz, ok: true } });
  };
  /* Lösung erst nach einem eigenen Versuch – sonst bricht die Selbstkontrolle */
  const lpLoesung = () => {
    if (!lp || !lp.versucht || lp.gezeigt) return;
    if (lp.stufe === "vor") {
      lpLaden(lp.aufgabe.gl, lpStation);
      setLp({ ...lp, stufe: "loesen", gezeigt: true, versucht: false, meldung: { t: tr(`So lautet die Gleichung: ${lp.aufgabe.gl.map((g) => eqOf(g.L, g.R)).join("  und  ")}. Diese Aufgabe zählt nicht mit – löse sie trotzdem zu Ende.`, `This is the equation: ${lp.aufgabe.gl.map((g) => eqOf(g.L, g.R)).join("  and  ")}. This task doesn’t count – but solve it to the end anyway.`), ok: true } });
      return;
    }
    /* Probierstationen: Regler auf die Lösung stellen, damit die Waage waagerecht steht */
    const l = lp.aufgabe.loesung;
    if (lpStation.probieren && l.art === "eine") { setXv(fVal(l.x)); if (l.y) setYv(fVal(l.y)); setProbing(true); }
    setLp({ ...lp, gezeigt: true, erledigt: true, meldung: { t: tr(`Lösung: ${loesungsText(lp.aufgabe)}. Diese Aufgabe zählt nicht mit. Vollzieh den Weg an der Waage nach und mach dann mit der nächsten Aufgabe weiter.`, `Solution: ${loesungsText(lp.aufgabe)}. This task doesn’t count. Retrace the steps on the scale, then go on to the next task.`), ok: true } });
  };
  const lpZuruecksetzen = (pfadId) => setLpStand(Fortschritt.zuruecksetzen(pfadId));

  /* ---- Selbstkontrolle ---- */
  const pruefen = () => {
    if (loesung.error) { setMsg({ t: loesung.text, ok: false }); return; }
    if (!loesung.x) { setMsg({ t: tr("Für diese Aufgabe gibt es keine eindeutige Lösung.", "This task doesn’t have a unique solution."), ok: false }); return; }
    const gx = zahl(guessX), gy = zahl(guessY);
    const brauchtY = !!loesung.y;
    if (gx === null || (brauchtY && gy === null)) {
      setMsg({ t: tr(`Trag deine Lösung erst in das Feld „meine Lösung ${ctx.sym.x} =${brauchtY ? `" und „${ctx.sym.y} ="` : "\u201c"} ein – dann vergleiche ich.`,
        `First enter your solution in the field “my solution ${ctx.sym.x} =${brauchtY ? `” and “${ctx.sym.y} =”` : "\u201d"} – then I’ll compare.`), ok: true });
      return;
    }
    if (gx === undefined || (brauchtY && gy === undefined)) {
      setMsg({ t: tr("Das kann ich nicht als Zahl lesen. Erlaubt sind zum Beispiel 3, −2, 1,5 oder 3/2.", "I can’t read that as a number. Allowed are, for example, 3, −2, 1.5 or 3/2."), ok: false });
      return;
    }
    const okX = fEq(gx, loesung.x);
    const okY = !brauchtY || fEq(gy, loesung.y);
    if (okX && okY) {
      setMsg({ t: tr("Richtig – setze zur Sicherheit noch in die Ausgangsgleichung ein, die Probe steht rechts.", "Correct – to be sure, put it into the original equation; the check is on the right."), ok: true });
      setXv(fVal(loesung.x)); if (loesung.y) setYv(fVal(loesung.y)); setProbing(true); setZeigeLoesung(true);
    } else warn("loesung-falsch");
  };

  /* ---- Arbeitsblatt ---- */
  const exportBusy = useRef(false);
  const sendPDF = async (makePDF) => {
    if (exportBusy.current) return;
    exportBusy.current = true;
    try {
      const result = await exportPDF(makePDF());
      setMsg({ t: result === "cancelled" ? tr("Export abgebrochen.", "Export cancelled.") : result === "requested" ? tr("PDF-Download angefordert.", "PDF download requested.") : tr("PDF an das Teilen-Menü übergeben.", "PDF handed to the share menu."), ok: true });
    } catch (e) {
      if (e?.name === "AbortError") setMsg({ t: tr("Export abgebrochen.", "Export cancelled."), ok: true });
      else setMsg({ t: tr("PDF-Export fehlgeschlagen. Bitte erneut versuchen.", "PDF export failed. Please try again."), ok: false });
    } finally { exportBusy.current = false; }
  };
  const download = (leer, mitLog) => sendPDF(() => currentWorksheetPDF({
    task: task.length ? task : scales.slice(0, mode === "lgs" ? 2 : 1),
    scales, ctx, lang, leer, loesung, probe, kalkuel, log: mitLog ? log : [],
  }));
  const exportSeries = level => sendPDF(() => worksheetPDF(series(level,8),lang));

  /* ---- Zustand in der Adresszeile ---- */
  useEffect(() => {
    if (typeof window === "undefined" || !window.history.replaceState || !wiederhergestellt.current) return;
    try {
      const q = new URLSearchParams(window.location.search);
      q.delete("eq"); q.delete("eq2"); q.delete("ctx");
      const encoded = lp ? "" : encodeState({ mode, phase, ctxKey, taskLen: task.length, scales });
      if (Capacitor.isNativePlatform()) {
        if (!lp) {
          try { if (encoded) window.localStorage.setItem(STATE_STORAGE_KEY, encoded); } catch (e) { /* Speicher nicht verfügbar */ }
        }
        q.delete("st");
      } else if (encoded) q.set("st", encoded);
      else q.delete("st");
      if (!lp && !encoded) setMsg({ t: tr("Dieser lange Rechenstand kann nicht vollständig gespeichert werden.", "This long working session cannot be saved in full."), ok: false });
      const query = q.toString();
      window.history.replaceState(window.history.state || { waage: 1 }, "", window.location.pathname + (query ? `?${query}` : ""));
    } catch (e) { /* Adresszeile nicht änderbar */ }
  }, [scales, phase, mode, ctxKey, task, lp]);

  /* ---- Aufgabe als Link ---- */
  const linkFor = () => {
    const basis = task && task.length ? task : scales.slice(0, mode === "lgs" ? 2 : 1).map((s) => ({ L: s.L, R: s.R }));
    const q = new URLSearchParams();
    q.set("eq", eqOf(basis[0].L, basis[0].R));
    if (basis[1]) q.set("eq2", eqOf(basis[1].L, basis[1].R));
    if (ctxKey !== "algebra") q.set("ctx", ctxKey);
    const loc = typeof window !== "undefined" ? window.location : { origin: "", pathname: "" };
    return `${Capacitor.isNativePlatform() || loc.origin === "null" ? "https://simaehlmann-cloud.github.io/Gleichungen/" : loc.origin + loc.pathname}?${q.toString()}`;
  };
  const teilen = () => {
    const url = linkFor();
    setShare(url);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(
          () => setMsg({ t: tr("Link kopiert – wer ihn öffnet, bekommt genau diese Aufgabe.", "Link copied – whoever opens it gets exactly this task."), ok: true }),
          () => setMsg({ t: tr("Der Link steht unten zum Kopieren bereit.", "The link is below, ready to copy."), ok: true }));
        return;
      }
    } catch (e) { /* Zwischenablage nicht verfügbar */ }
    setMsg({ t: tr("Der Link steht unten zum Kopieren bereit.", "The link is below, ready to copy."), ok: true });
  };
  useEffect(() => {
    try {
      const q = new URLSearchParams(startSuche.current);
      const explicit = q.has("st") || q.has("eq") || q.has("eq2");
      let st = q.get("st");
      if (!explicit && Capacitor.isNativePlatform()) {
        try { st = window.localStorage.getItem(STATE_STORAGE_KEY); } catch (e) { /* kein Speicher */ }
      }
      if (st) {
        const d = decodeState(st);
        const feature = blockedLinkFeature(d.mode, d.ctxKey, V.voll);
        if (feature === "lgs") { wiederhergestellt.current = true; setSeite("arbeit"); frei(feature); return; }
        setScales(d.scales); setMode(d.mode); setPhase(d.phase);
        if (!feature && Object.hasOwn(CONTEXTS, d.ctxKey)) setCtxKey(d.ctxKey);
        // Negative und gebrochene gespeicherte Terme müssen wieder bearbeitbar sein.
        const terms = d.scales.flatMap(sc => [sc.L, sc.R]);
        setAnti(terms.some(p => KIND.some(k => p[k].n < 0)));
        setKalkuel(terms.some(p => KIND.some(k => p[k].d !== 1)));
        setTask(d.taskLen ? d.scales.slice(0, d.taskLen).map((sc) => ({ L: sc.prot[0].L, R: sc.prot[0].R })) : []);
        setActiveId(d.scales[0].id); setPast([]); setFuture([]); setPartnerId(null);
        setMsg({ t: explicit ? tr("Stand aus der Adresszeile wiederhergestellt.", "Restored your work from the address bar.") : tr("Letzten Rechenstand wiederhergestellt.", "Restored your last work."), ok: true });
        wiederhergestellt.current = true;
        return;
      }
      const e1 = q.get("eq"), e2 = q.get("eq2"), c = q.get("ctx");
      wiederhergestellt.current = true;
      if (!e1) return;
      const feature = blockedLinkFeature(e2 ? "lgs" : "einzeln", c, V.voll);
      if (feature === "lgs") { setSeite("arbeit"); frei(feature); return; }
      if (!feature && c && Object.hasOwn(CONTEXTS, c)) setCtxKey(c);
      const parsed = (e2 ? [e1, e2] : [e1]).map(parseEquation);
      const fertig = parsed.map((pp) => (representable(pp.L, pp.R) ? pp : repairSteps(pp.L, pp.R)));
      setup(fertig.map((pp) => ({ L: pp.L, R: pp.R })), e2 ? "lgs" : "einzeln");
      setEq1(e1); if (e2) setEq2(e2);
      setMsg({ t: feature === "kontext" ? tr("Aufgabe im Algebra-Kontext geladen. Der Sachkontext gehört zur Vollversion.", "Task loaded in the algebra context. Real-life contexts are part of the full version.") : tr("Aufgabe aus dem Link geladen.", "Task loaded from the link."), ok: true });
    } catch (err) {
      wiederhergestellt.current = true;
      setMsg({ t: tr(`Der Link lässt sich nicht lesen: ${err.message || err}`, `The link can’t be read: ${err.message || err}`), ok: false });
    }
  }, []);

  // Kaufstatus kann sich während der Sitzung ändern (z. B. Erstattung).
  useEffect(() => {
    if (V.voll) return;
    if (ctxKey !== "algebra") setCtxKey("algebra");
    if (presenting) setPresenting(false);
    if (showTeacher) setShowTeacher(false);
    if (lp && lpStation?.index > 0) lpUebersicht();
    else if (!lp && mode === "lgs") {
      setup([{ L: P(), R: P() }], "einzeln", "bauen");
      setMsg({ t: tr("Gleichungssysteme gehören zur Vollversion.", "Systems of equations are part of the full version."), ok: false });
    }
  }, [V.voll, ctxKey, presenting, showTeacher, lp, mode]);

  const gefunden = loesung.x && Math.abs(fVal(loesung.x) - xv) < 1e-9 && (!loesung.y || Math.abs(fVal(loesung.y) - yv) < 1e-9);
  const goFullscreen = () => {
    const el = rootRef.current;
    if (!document.fullscreenElement && el && el.requestFullscreen) el.requestFullscreen().catch(() => { });
    else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
  };
  const undoRef = useRef(undo);
  const pastRef = useRef(past);
  useEffect(() => { undoRef.current = undo; pastRef.current = past; });
  useEffect(() => {
    if (Capacitor.getPlatform() === "android") return;
    let armed = false;
    const arm = () => {
      try {
        const st = window.history.state;
        if (!st || !st.waage) window.history.pushState({ waage: Date.now() }, "");
        armed = true;
      } catch (e) { armed = false; }
    };
    arm();
    const onPop = () => {
      if (!armed) return;
      arm();
      if (pastRef.current.length) undoRef.current();
      else setMsg({ t: tr("Die Zurück-Taste nimmt hier nur Rechenschritte zurück – die App bleibt offen.", "The back button only undoes steps here – the app stays open."), ok: true });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") return;
    const back = () => {
      if (dragRef.current) { dragRef.current = null; setDragView(null); setHot(null); }
      else if (presenting) setPresenting(false);
      else if (gruppenAktiv) setGruppenWerkzeug(false);
      else if (stage) setStage(null);
      else if (gesperrt && panel === "vollversion") { setGesperrt(null); setPanel(null); }
      else if (pending) setPending(null);
      else if (share) setShare(null);
      else if (showTeacher) setShowTeacher(false);
      else if (panel) setPanel(null);
      else if (lp) lpUebersicht();
      else if (seite === "lernpfade" && lpAuswahl) setLpAuswahl(null);
      else if (seite !== "start") setSeite("start");
      else if (window.confirm(tr("App verlassen?", "Leave the app?"))) exitAndroid().catch(() => {});
    };
    window.addEventListener("waage-native-back", back);
    return () => window.removeEventListener("waage-native-back", back);
  });
  useEffect(() => {
    const key = (e) => {
      const imFeld = e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
      if (!imFeld && e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if (e.key === "Escape" && gruppenAktiv) setGruppenWerkzeug(false);
      else if (e.key === "Escape" && presenting) setPresenting(false);
      // Pfeiltasten nur in der Präsentation, sonst kollidieren sie mit der
      // Tastaturnavigation durch die Spielsteine.
      if (imFeld || !presenting) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); undo(); }
      if (e.key === "ArrowRight") { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [presenting, past, future, scales, gruppenAktiv]);

  /* ---- UI ---- */
  /* Die Kiste passt sich dem Stil der Waage an. */
  const kisteStil = stilJetzt === "comic"
    ? { background: "#E9B872", border: "3px solid #1B1B1B", borderRadius: 14, padding: 12, color: "#1B1B1B", boxShadow: "3px 3px 0 #1B1B1B", fontFamily: '"Chalkboard SE", "Comic Sans MS", system-ui, sans-serif' }
    : stilJetzt === "real"
      ? { background: "repeating-linear-gradient(90deg, #7A4E2D 0 38px, #6A4024 38px 40px)", border: "2px solid #3E2614", borderRadius: 6, padding: 12, color: "#F3E6CF", boxShadow: "inset 0 2px 6px rgba(0,0,0,.45)", fontFamily: "Georgia, serif" }
      : { background: "#fff", border: `1px solid ${C.grid}`, borderRadius: 10, padding: 12, color: C.ink, fontFamily: MONO };
  const btn = (extra = {}) => ({
    fontFamily: MONO, fontSize: 12 * (presenting ? 1.15 : 1), padding: presenting ? "8px 12px" : "6px 10px",
    borderRadius: 6, border: `1px solid ${C.ink2}`, background: "#fff", color: C.ink, cursor: "pointer", ...extra,
  });
  const chip = (on) => btn({ background: on ? C.ink : "#fff", color: on ? C.paper : C.ink, borderColor: C.ink });
  const card = { background: "#fff", border: `1px solid ${C.grid}`, borderRadius: 10, padding: 12 };
  const eyebrow = { fontFamily: MONO, fontSize: 11, letterSpacing: ".14em", textTransform: "uppercase", color: C.brassDark, marginBottom: 8 };
  const miniPan = (p) => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
      {KIND.filter((k) => !fZero(p[k])).map((k) => (
        <span key={k} style={{ display: "inline-flex", alignItems: "center", fontFamily: MONO, fontSize: 9, color: C.ink2 }}>
          {fStr(fAbs(p[k]))}
          <span style={{
            display: "inline-block", width: 8, height: 8, marginLeft: 2,
            borderRadius: k === "k" ? "50%" : 2,
            background: k === "k" ? C.ball : k === "x" ? C.x : C.y,
            border: `1px solid ${k === "k" ? C.ballEdge : "transparent"}`,
            opacity: fVal(p[k]) < 0 ? 0.5 : 1,
          }} />
        </span>
      ))}
      {panEmpty(p) && <span style={{ fontFamily: MONO, fontSize: 9, color: C.ink2 }}>–</span>}
    </span>
  );

  return (
    <div ref={rootRef} style={{
      minHeight: "100%", padding: presenting ? "14px 16px 32px" : "20px 16px 48px", color: C.ink,
      background: `repeating-linear-gradient(0deg, ${C.grid} 0 1px, transparent 1px 26px), repeating-linear-gradient(90deg, ${C.grid} 0 1px, transparent 1px 26px), ${C.paper}`,
      fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
    }}>
      <style>{`
        @keyframes waageFly { to { transform: translate(var(--dx), var(--dy)) scale(.35); opacity: 0 } }
        @keyframes waageDrop { from { transform: translateY(-26px) scale(.75); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes waagePulse { 0%,100% { box-shadow: 0 0 0 3px rgba(168,130,60,.60) } 50% { box-shadow: 0 0 0 8px rgba(168,130,60,.14) } }
        [data-piece]:focus-visible, button:focus-visible { outline: 3px solid #2C5F8A; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { * { animation-duration: .01ms !important; transition-duration: .01ms !important } }
      `}</style>
      {fly.map((f) => (
        <div key={f.id} style={{
          position: "fixed", left: f.x, top: f.y, zIndex: 55, pointerEvents: "none",
          "--dx": `${f.dx}px`, "--dy": `${f.dy}px`, animation: "waageFly .45s ease-in forwards",
        }}>
          <Piece kind={f.kind} neg={f.neg} ctx={ctx} z={z} />
        </div>
      ))}
      {dragView && (
        <div style={{ position: "fixed", left: dragView.x, top: dragView.y, transform: "translate(-50%,-50%)", pointerEvents: "none", zIndex: 60 }}>
          <Piece kind={dragView.kind} neg={dragView.sign < 0} ctx={ctx} z={z} ghost />
        </div>
      )}

      <div style={{ maxWidth: presenting ? 1400 : 1120, margin: "0 auto" }}>
        {seite === "start" && !presenting && (
          <Startseite ctx={ctx} stil={stilJetzt} voll={V.voll} kaufbar={V.kaufbar} level={level}
            onGleichungen={() => zufall(level === 5 ? 1 : level)}
            onLgs={() => { if (frei("lgs")) zufall(5); }}
            onLernpfade={() => lpUebersicht()}
            weiter={scales.some((sc) => !panEmpty(sc.L) || !panEmpty(sc.R))} onWeiter={() => { setSeite("arbeit"); setPanel(null); }}
            panel={panel} onPanel={umschalten} />
        )}

        {/* Zone A: Kopfleiste – nur, was jede Stunde gebraucht wird */}
        {seite === "arbeit" && <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 10 }}>
          {!presenting && (lp
            ? <button style={btn()} onClick={() => lpUebersicht()} title={tr("Zur Übersicht der Lernpfade", "To the learning paths overview")}><Home size={12} style={{ display: "inline" }} /> {tr("Lernpfade", "Learning paths")}</button>
            : <button style={btn()} onClick={() => { setSeite("start"); setPanel(null); }} title={tr("Zur Startseite", "To the home screen")}><Home size={12} style={{ display: "inline" }} /> {tr("Start", "Home")}</button>)}
          {!presenting && !lp && <button style={chip(panel === "aufgabe")} aria-expanded={panel === "aufgabe"} onClick={() => umschalten("aufgabe")}>
            <ListChecks size={12} style={{ display: "inline" }} /> {tr("Aufgabe", "Task")}</button>}
          {!(lp && lp.stufe === "vor") && <>
          <button style={btn({ opacity: past.length ? 1 : 0.45 })} onClick={undo} title={tr("Strg+Z, in der Präsentation auch Pfeil links", "Ctrl+Z, in presentation mode also left arrow")}><Undo2 size={12} style={{ display: "inline" }} /> {tr("zurück", "undo")}</button>
          <button style={btn({ opacity: future.length ? 1 : 0.45 })} onClick={redo} title={tr("Pfeil rechts in der Präsentation", "Right arrow in presentation mode")}><Redo2 size={12} style={{ display: "inline" }} /> {tr("vor", "redo")}</button>
          </>}
          {!lp && <button style={chip(presenting)} onClick={() => { if (!presenting && !frei("praesentation")) return; setPresenting(!presenting); }}>
            {!V.voll && !presenting ? <Lock size={12} style={{ display: "inline" }} /> : <Presentation size={12} style={{ display: "inline" }} />} {presenting ? tr("Präsentation beenden", "End presentation") : tr("Präsentation", "Presentation")}</button>}
          {presenting && <button style={btn()} onClick={goFullscreen}><Maximize2 size={12} style={{ display: "inline" }} /> {tr("Vollbild", "Full screen")}</button>}
          {presenting && ["beides", "waage", "protokoll"].map((a) => (
            <button key={a} style={chip(ansicht === a)} onClick={() => setAnsicht(a)}
              title={a === "beides" ? tr("Waage und Umformungen nebeneinander", "Scale and steps side by side") : a === "waage" ? tr("nur die Waage", "only the scale") : tr("nur die Äquivalenzumformungen", "only the equivalence transformations")}>
              {a === "beides" ? tr("beides", "both") : a === "waage" ? tr("nur Waage", "scale only") : tr("nur Umformungen", "steps only")}
            </button>
          ))}
          {presenting && <button style={chip(compact)} onClick={() => setCompact(!compact)}>
            {compact ? <ChevronDown size={12} style={{ display: "inline" }} /> : <ChevronUp size={12} style={{ display: "inline" }} />} {compact ? tr("Bedienung einblenden", "Show controls") : tr("Bedienung ausblenden", "Hide controls")}
          </button>}
          {!presenting && <button style={{ ...chip(panel === "einstellungen"), marginLeft: "auto" }} aria-expanded={panel === "einstellungen"} onClick={() => umschalten("einstellungen")}>
            <Settings2 size={12} style={{ display: "inline" }} /> {tr("Einstellungen", "Settings")}{log.length ? ` · ${log.length}` : ""}</button>}
        </div>}

        {panel === "aufgabe" && !presenting && (
          <div style={{ ...card, marginBottom: 12, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
            <div>
              <div style={eyebrow}>{tr("Aufgabe wählen", "Choose a task")}</div>
              <div className="flex flex-wrap items-center gap-2">
                <button style={chip(mode === "einzeln")} onClick={() => leereWaage("einzeln")}>{tr("Eine Waage", "One scale")}</button>
                <button style={chip(mode === "lgs")} onClick={() => { if (frei("lgs")) leereWaage("lgs"); }}>{!V.voll && <Lock size={11} style={{ display: "inline", marginRight: 3 }} aria-label={tr("Vollversion", "Full version")} />}{tr("Zwei Waagen", "Two scales")}</button>
                <select style={btn()} value="" onChange={(e) => load(mode, +e.target.value)} aria-label={tr("Beispielaufgabe", "Example task")}>
                  <option value="" disabled>{tr("Beispiel …", "Example …")}</option>
                  {(mode === "einzeln" ? A1 : A2).map((a, i) => <option key={i} value={i}>{a.name}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2" style={{ marginTop: 8 }}>
                <select style={btn()} value={level} onChange={(e) => setLevel(+e.target.value)} aria-label={tr("Niveaustufe", "Level")}>
                  {LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}{l.id === 5 && !V.voll ? tr(" · Vollversion", " · full version") : ""}</option>)}
                </select>
                <button style={btn({ background: C.ink, color: C.paper, borderColor: C.ink })} onClick={() => { if (level === 5 && !frei("lgs")) return; zufall(level); }}>
                  <Dices size={12} style={{ display: "inline" }} /> {tr("Zufallsaufgabe", "Random task")}
                </button>
              </div>
              <div style={{ fontSize: 12.5, color: C.ink2, marginTop: 6 }}>{(LEVELS.find((l) => l.id === level) || {}).hint}</div>
            </div>
            <div>
              <div style={eyebrow}>{tr("Gleichung eintippen", "Type an equation")}</div>
              <div className="flex flex-wrap items-center gap-2">
                <input value={eq1} onChange={(e) => setEq1(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buildFromInput()}
                  placeholder={tr("z. B. 2(x + 3) = 4x − 2", "e.g. 2(x + 3) = 4x − 2")} aria-label={tr("Gleichung", "Equation")}
                  style={{ flex: "1 1 180px", fontFamily: MONO, fontSize: 14, padding: "8px 10px", border: `1px solid ${C.ink2}`, borderRadius: 6 }} />
                {mode === "lgs" && <input value={eq2} onChange={(e) => setEq2(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buildFromInput()}
                  placeholder={tr("zweite Gleichung", "second equation")} aria-label={tr("zweite Gleichung", "second equation")}
                  style={{ flex: "1 1 180px", fontFamily: MONO, fontSize: 14, padding: "8px 10px", border: `1px solid ${C.ink2}`, borderRadius: 6 }} />}
              </div>
              <div className="flex flex-wrap items-center gap-2" style={{ marginTop: 8 }}>
                <button style={btn({ background: C.ink, color: C.paper, borderColor: C.ink })} onClick={buildFromInput}><Play size={12} style={{ display: "inline" }} /> {tr("Waage bauen", "Build scale")}</button>
                {pending && <button style={btn({ borderColor: C.brassDark, color: C.brassDark })} onClick={fixPending}>{tr("waagentauglich machen", "make it fit the scale")}</button>}
                <button style={btn()} onClick={() => leereWaage(mode)} title={tr("Leere Waage im Gleichgewicht, Aufbau Schale für Schale", "Empty balanced scale, build it pan by pan")}>{tr("leere Waage", "empty scale")}</button>
                <button style={btn()} onClick={teilen} title={tr("Erzeugt einen Link, der genau diese Aufgabe öffnet", "Creates a link that opens exactly this task")}><LinkIcon size={12} style={{ display: "inline" }} /> Link</button>
              </div>
            </div>
          </div>
        )}

        {panel === "einstellungen" && !presenting && (
          <div style={{ ...card, marginBottom: 12, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            <div>
              <div style={eyebrow}>{tr("Sprache · Language", "Language · Sprache")}</div>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tr("Sprache", "Language")} style={{ marginBottom: 8 }}>
                {[["de", "Deutsch"], ["en", "English"]].map(([k, name]) => <button key={k} lang={k} style={chip(lang === k)} aria-pressed={lang === k} onClick={() => { setLang(k); setMsg({ t: k === "en" ? "Language: English." : "Sprache: Deutsch.", ok: true }); }}>{name}</button>)}
              </div>
              <div style={eyebrow}>{tr("Ansicht", "View")}</div>
              <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 8 }}>
                <button style={chip(rechts)} aria-pressed={rechts} onClick={rechtsUmschalten} title={tr("Rechenweg mit allen Äquivalenzumformungen neben der Waage", "Working with all equivalence transformations next to the scale")}>{rechts ? tr("Rechenweg rechts an", "Working on the right: on") : tr("Rechenweg rechts aus", "Working on the right: off")}</button>
              </div>
              <div style={eyebrow}>{tr("Waage", "Scale")}</div>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tr("Stil der Waage", "Scale style")}>
                {["comic", "klassisch", "real"].map((k) => <button key={k} style={chip(stilJetzt === k)} aria-pressed={stilJetzt === k} onClick={() => waehleStil(k)}>{!V.voll && k === "real" && <Lock size={11} style={{ display: "inline", marginRight: 3 }} aria-label={tr("Vollversion", "Full version")} />}{STILE[k].name}</button>)}
              </div>
              <div className="flex flex-wrap items-center gap-2" style={{ marginTop: 8 }}>
                <select style={btn()} value={ctxKey} onChange={(e) => { const k = e.target.value; if (k !== "algebra" && !frei("kontext")) return; setCtxKey(k); }} aria-label={tr("Sachkontext", "Real-life context")}>
                  {Object.entries(CONTEXTS).map(([k, v]) => <option key={k} value={k}>{v.name}{k !== "algebra" && !V.voll ? tr(" · Vollversion", " · full version") : ""}</option>)}
                </select>
              </div>
            </div>
            <div>
              <div style={eyebrow}>{tr("Wie möchtest du umformen?", "How do you want to transform?")}</div>
              <div className="waage-werkzeuge" role="group" aria-label={tr("Bedienmodus", "Interaction mode")}>
                {[["guided",tr("Geführt", "Guided")],["group",tr("Gruppieren", "Grouping")],["classic",tr("Klassisch", "Classic")]].map(([m,label])=><button key={m} style={chip(bedienmodus===m)} aria-pressed={bedienmodus===m} onClick={()=>bedienWaehlen(m)}>{label}</button>)}
              </div>
              <p style={{fontSize:12,margin:"4px 0 10px"}}>{bedienmodus==="classic"?tr("Freie einseitige Züge und Rechenmenü.","Free one-sided moves and calculation menu."):bedienmodus==="group"?tr("Haufen markieren und teilen; Bewegen wirkt beidseitig.","Mark and split piles; moving affects both pans."):tr("Beim Bewegen verändert die App beide Seiten gleich. Gruppieren ist jederzeit möglich.","Moving changes both pans equally. Grouping is always available.")}</p>
              <div style={eyebrow}>{tr("Erweiterungen", "Extras")}</div>
              <div className="flex flex-wrap items-center gap-2">
                <button style={chip(anti)} onClick={() => setAnti(!anti)} title={tr("Rote Antikugeln: eine Kugel und eine Antikugel heben sich auf", "Red anti-balls: a ball and an anti-ball cancel each other out")}>{tr("Antikugeln", "Anti-balls")} {anti ? tr("an", "on") : tr("aus", "off")}</button>
                {mode !== "lgs" && <button style={chip(showY)} onClick={() => setShowY(!showY)} title={tr("Stellt zusätzlich y-Blöcke bereit", "Also provides y-blocks")}>{tr("y-Blöcke", "y-blocks")} {showY ? tr("an", "on") : tr("aus", "off")}</button>}
                <button style={chip(kalkuel)} onClick={() => setKalkuel(!kalkuel)} title={tr("Rechnen ohne die Grenzen des Waagemodells", "Calculating without the limits of the scale model")}>{tr("Kalkül", "Symbolic")} {kalkuel ? tr("an", "on") : tr("aus", "off")}</button>
                <button style={chip(coupled)} onClick={() => { setCoupled(!coupled); }} title={tr("An: Ein Tippen auf ein Teil nimmt es auf beiden Seiten zugleich weg. Aus: Jeder Zug wirkt nur auf eine Schale, die Waage kippt.", "On: tapping a piece takes it away on both sides at once. Off: every move affects one pan only and the scale tips.")}>
                  {coupled ? <Link2 size={12} style={{ display: "inline" }} /> : <Link2Off size={12} style={{ display: "inline" }} />} {tr("Automatisch beidseitig", "Both sides automatically")} {coupled ? tr("an", "on") : tr("aus", "off")}</button>
              </div>
            </div>
            <div>
              <div style={eyebrow}>{tr("Lehrkraft", "Teacher")}</div>
              <div className="flex flex-wrap items-center gap-2">
                <button style={chip(hintStyle === "frage")} onClick={() => setHintStyle(hintStyle === "frage" ? "direkt" : "frage")}
                  title={tr("Fragend regt zum Nachdenken an, direkt sagt sofort, was zu tun ist", "Questioning makes students think, direct says straight away what to do")}>
                  {tr("Hinweise", "Hints")}: {hintStyle === "frage" ? tr("fragend", "questioning") : tr("direkt", "direct")}
                </button>
                <button style={chip(showTeacher)} onClick={() => { if (!showTeacher && !frei("lehrkraft")) return; setShowTeacher(!showTeacher); }}>{V.voll ? <GraduationCap size={12} style={{ display: "inline" }} /> : <Lock size={12} style={{ display: "inline" }} />} {tr("Lehrkraft", "Teacher")}{log.length ? ` (${log.length})` : ""}</button>
              </div>
            </div>
            {V.kaufbar && (
              <div>
                <div style={eyebrow}>{tr("Vollversion", "Full version")}</div>
                {V.voll
                  ? <div style={{ fontSize: 13, color: C.ok }}><Check size={12} style={{ display: "inline" }} /> {tr("freigeschaltet – danke!", "unlocked – thank you!")}</div>
                  : <button style={btn({ background: C.ink, color: C.paper, borderColor: C.ink })} onClick={() => { setGesperrt(null); setPanel("vollversion"); }}>
                    <Sparkles size={12} style={{ display: "inline" }} /> {tr("Vollversion ansehen", "See full version")}</button>}
              </div>
            )}
          </div>
        )}

        {panel === "vollversion" && !presenting && (
          <div role="dialog" aria-label={tr("Vollversion", "Full version")} style={{ ...card, marginBottom: 12, borderColor: C.brassDark, maxWidth: 640 }}>
            <div style={eyebrow}>{tr("Vollversion", "Full version")}</div>
            {gesperrt && !V.voll && <p style={{ margin: "0 0 8px", fontSize: 14 }}><strong>{FUNKTIONEN[gesperrt]}</strong> {tr("gehört zur Vollversion.", "is part of the full version.")}</p>}
            {V.voll
              ? <p style={{ margin: "0 0 8px", fontSize: 14, color: C.ok }}>{tr("Die Vollversion ist freigeschaltet. Alle Funktionen stehen bereit.", "The full version is unlocked. All features are ready.")}</p>
              : <>
                <p style={{ margin: "0 0 6px", fontSize: 14 }}>{tr("Zum Üben ist vieles kostenlos: Waage aufbauen, umformen, Aufgaben erzeugen, Lösung prüfen und die erste Station jedes Lernpfads. Die Vollversion schaltet frei:", "A lot is free for practice: building the scale, transforming, creating tasks, checking solutions and the first station of every learning path. The full version unlocks:")}</p>
                <ul style={{ margin: "0 0 10px", paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
                  {Object.values(FUNKTIONEN).map((f) => <li key={f}>{f}</li>)}
                </ul>
                <div className="flex flex-wrap items-center gap-2">
                  <button style={btn({ background: C.ok, color: "#fff", borderColor: C.ok, opacity: V.beschaeftigt ? 0.6 : 1 })} disabled={V.beschaeftigt || !V.verfuegbar || !V.preis} onClick={V.kaufen}>
                    <Sparkles size={12} style={{ display: "inline" }} /> {tr("Vollversion kaufen", "Buy full version")}{V.preis ? ` · ${V.preis}` : ""}</button>
                  <button style={btn({ opacity: V.beschaeftigt ? 0.6 : 1 })} disabled={V.beschaeftigt || !V.verfuegbar} onClick={V.wiederherstellen}>{tr("Kauf wiederherstellen", "Restore purchase")}</button>
                  <button style={btn()} onClick={() => setPanel(null)}>{tr("schließen", "close")}</button>
                </div>
                {V.verfuegbar && !V.preis && <p role="status" style={{ color: C.ink2 }}>{tr("Der Preis ist momentan nicht verfügbar. Bitte versuche es später erneut. Einen früheren Kauf kannst du weiterhin wiederherstellen.", "The price is currently unavailable. Try again later. You can still restore a previous purchase.")}</p>}
                {!V.verfuegbar && <p role="status" style={{ color: C.neg }}>{tr("Der Kaufdienst ist derzeit nicht verfügbar. Bitte starte die App später erneut.", "The purchase service is currently unavailable. Please restart the app later.")}</p>}
                <p style={{ margin: "8px 0 0", fontSize: 12.5, color: C.ink2 }}>{tr("Einmaliger Kauf, kein Abo, keine Werbung. Bezahlt wird über Apple; die App erfährt nur, ob die Vollversion gekauft ist. Auf einem neuen Gerät genügt „Kauf wiederherstellen“.", "One-time purchase, no subscription, no ads. Payment is handled by Apple; the app only learns whether the full version has been bought. On a new device, just tap “Restore purchase”.")}</p>
              </>}
            {V.hinweis && <div role="status" style={{ marginTop: 8, fontSize: 13.5, color: V.hinweis.ok ? C.ok : C.neg }}>{V.hinweis.t}</div>}
          </div>
        )}

        {panel === "ueber" && !presenting && <div style={{ marginBottom: 12 }}><Ueber onZu={() => setPanel(null)} /></div>}
        {panel === "rechtliches" && !presenting && <div style={{ marginBottom: 12 }}><Rechtliches onZu={() => setPanel(null)} /></div>}

        {seite === "lernpfade" && !presenting && (
          <LernpfadUebersicht stand={lpStand} voll={V.voll} auswahl={lpAuswahl} setAuswahl={setLpAuswahl}
            onStart={lpAufgabe} onSperre={() => frei("lernpfade")} onStartseite={() => { setSeite("start"); setPanel(null); setLpAuswahl(null); }}
            onZuruecksetzen={lpZuruecksetzen} />
        )}

        {seite === "arbeit" && lp && !presenting && (
          <LernpfadLeiste key={lp.aufgabe.id} station={lpStation} lp={lp} stand={lpStand} waageHilfe={waageHilfe} onWaageHilfe={() => setWaageHilfe(!waageHilfe)}
            onPruefen={lpPruefen} onVorstufe={lpVorstufe} onTipp={() => setLp({ ...lp, tipp: lp.tipp + 1 })} onLoesung={lpLoesung}
            onNaechste={() => lpAufgabe(lp.stationId)} onWeiter={(id) => lpUebersicht(id)} onUebersicht={() => lpUebersicht()} />
        )}

        {seite === "arbeit" && !(lp && lp.stufe === "vor") && <>
        {/* Zone B: Phase – ersetzt Bestücken, zurück zum Aufbau und den Kopplungsschalter */}
        {!bare && !lp && (
          <div role="group" aria-label={tr("Phase", "Phase")} style={{ display: "inline-flex", gap: 2, padding: 3, marginBottom: 12, background: "#fff", border: `1px solid ${C.grid}`, borderRadius: 999 }}>
            {[["bauen", tr("1 · Aufbauen", "1 · Build")], ["umformen", tr("2 · Umformen", "2 · Transform")]].map(([ph, lbl]) => (
              <button key={ph} aria-pressed={phase === ph}
                onClick={() => { if (phase === ph) return; if (ph === "bauen") zumAufbau(); else startUmformen(); }}
                style={{
                  border: "none", borderRadius: 999, padding: presenting ? "8px 18px" : "6px 16px", cursor: "pointer",
                  fontFamily: MONO, fontSize: 12.5, fontWeight: 600,
                  background: phase === ph ? C.ink : "transparent", color: phase === ph ? C.paper : C.ink2,
                }}>{lbl}</button>
            ))}
          </div>
        )}

        {V.voll && showTeacher && !presenting && (
          <div style={{ ...card, marginBottom: 12 }}>
            <div style={eyebrow}>{tr("Stolperstellen in dieser Sitzung", "Stumbling blocks in this session")}</div>
            {log.length === 0 ? <div style={{ fontSize: 13, color: C.ink2 }}>{tr("Noch nichts notiert. Hier sammeln sich typische Fehlversuche: einseitiges Verändern, Hinüberschieben, zu viel wegnehmen, nicht aufgehende Teilungen, falsche Lösungen.", "Nothing recorded yet. Typical mistakes collect here: changing one side only, moving pieces across, taking away too much, divisions that don’t work out, wrong solutions.")}</div> : (
              <>
                <div className="flex flex-wrap gap-2" style={{ marginBottom: 8 }}>
                  {Object.entries(log.reduce((m, l) => ({ ...m, [l.kind]: (m[l.kind] || 0) + 1 }), {})).map(([k, v]) => (
                    <span key={k} style={{ fontFamily: MONO, fontSize: 12, border: `1px solid ${C.grid}`, borderRadius: 20, padding: "3px 10px" }}>{stolperName(k)} · {v}</span>
                  ))}
                </div>
                <div style={{ maxHeight: 160, overflow: "auto", fontSize: 12.5, lineHeight: 1.55 }}>
                  {log.slice().reverse().map((l, i) => (
                    <div key={i} style={{ borderBottom: `1px dotted ${C.grid}`, padding: "3px 0" }}>
                      <AlertTriangle size={11} color={C.neg} style={{ display: "inline", marginRight: 4 }} />
                      <span style={{ fontFamily: MONO, color: C.ink2 }}>{l.when} · {l.eq}</span> — {l.t}
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="flex flex-wrap gap-2" style={{ marginTop: 10 }}>
              <button style={btn()} onClick={() => download(false, true)}><Printer size={12} style={{ display: "inline" }} /> {tr("Arbeitsblatt mit Lösung", "Worksheet with solution")}</button>
              <button style={btn()} onClick={() => download(true, false)}><Printer size={12} style={{ display: "inline" }} /> {tr("Blanko zum Ausfüllen", "Blank to fill in")}</button>
              <button style={btn({ color: C.neg, borderColor: C.neg })} onClick={() => setLog([])}>{tr("Protokoll leeren", "Clear log")}</button>
              <button style={chip(hintStyle === "frage")} onClick={() => setHintStyle(hintStyle === "frage" ? "direkt" : "frage")}
                title={tr("Fragend regt zum Nachdenken an, direkt sagt sofort, was zu tun ist", "Questioning makes students think, direct says straight away what to do")}>
                {tr("Hinweise", "Hints")}: {hintStyle === "frage" ? tr("fragend", "questioning") : tr("direkt", "direct")}
              </button>
            </div>
            <div className="flex flex-wrap gap-2" style={{ marginTop: 10 }}>
              <span>{tr("PDF-Aufgabenserie (8 Aufgaben + Lösungsblatt)", "PDF exercise set (8 tasks + answer sheet)")}</span>
              {LEVELS.map(l => <button key={l.id} style={btn()} onClick={() => exportSeries(l.id)}>{l.name}</button>)}
            </div>
          </div>
        )}

        {share && !presenting && (
          <div style={{ ...card, marginBottom: 12 }}>
            <div style={eyebrow}>{tr("Link zu dieser Aufgabe", "Link to this task")}</div>
            <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
              <input readOnly value={share} onFocus={(e) => e.target.select()}
                style={{ flex: "1 1 260px", fontFamily: MONO, fontSize: 12, padding: "6px 8px", border: `1px solid ${C.ink2}`, borderRadius: 6 }} />
              <button style={btn()} onClick={() => setShare(null)}>{tr("schließen", "close")}</button>
            </div>
          </div>
        )}

        <div className="flex gap-4" style={{
          alignItems: "flex-start",
          flexWrap: presenting && landscape ? "nowrap" : "wrap",
        }}>
          <div style={{
            flex: alleinstehend ? "1 1 100%" : presenting && landscape ? "1 1 58%" : "1 1 460px",
            minWidth: presenting ? 0 : 340,
          }}>
            {phase === "umformen" && task.length > 0 && ctxKey !== "algebra" && sachtext(task[0].L, task[0].R, ctx) && (
              <div style={{ ...card, marginBottom: 8, borderLeft: `4px solid ${C.brass}` }}>
                <div style={eyebrow}>{tr("Sachsituation", "Situation")}</div>
                <div style={{ fontSize: 14.5, lineHeight: 1.5 }}>
                  {task.map((t, i) => <div key={i}>{sachtext(t.L, t.R, ctx)}</div>)}
                </div>
              </div>
            )}

            {zeigeWaage && <div className="flex flex-wrap" style={{ gap: 8 }}>
              {scales.map((s, idx) => {
                const az = anzeige(s);
                const renderWaage = (groupMarks = null) => <Waage groupMarks={groupMarks} scale={s} xv={az.x} yv={az.y} hint={az.hint} z={z} ctx={ctx} stil={stilJetzt} ohneLabel={scales.length === 1} hot={hot} stage={stage}
                    drag={dragView} coupled={coupled && phase === "umformen" && !s.anker} hl={hl} setHl={setHl} enter={enter}
                    broken={!!s.anker || s.prot.some((r) => r.bad)} phase={phase} kalkuel={kalkuel}
                    active={scales.length > 1 && s.id === activeId}
                    onFocus={() => setActiveId(s.id)}
                    onPieceDown={(e, kind, from) => { setActiveId(s.id); startDrag(e, kind, from, from.sign, from.menge || 1); }}
                    onPieceActivate={(kind, from) => { setActiveId(s.id); pieceActivate(kind, from); }} />;
                return (
                <div key={s.id} style={{ flex: `1 1 ${400 * z}px`, minWidth: 0 }}>
                  {gruppenAktiv && s.id === active.id ? <Gruppieren scale={s} ctx={ctx} onApply={gruppenAnwenden} onWegnehmen={gruppenWegnehmen} onClose={()=>setGruppenWerkzeug(false)}>{renderWaage}</Gruppieren> : renderWaage()}
                  {idx >= (task.length || (mode === "lgs" ? 2 : 1)) && (
                    <div style={{ textAlign: "center", marginTop: -6 }}>
                      <button style={btn({ padding: "2px 8px", color: C.ink2 })}
                        onClick={() => { const next = scales.filter((v) => v.id !== s.id); commit(next); if (activeId === s.id) setActiveId(next[0].id); }}>
                        {tr(`Waage (${s.label}) schließen`, `Close scale (${s.label})`)}
                      </button>
                    </div>
                  )}
                  {edit && !presenting && phase === "bauen" && (
                    <div style={{ ...card, marginTop: 4, padding: 8 }}>
                      {["L", "R"].map((side) => (
                        <div key={side} className="flex items-center gap-2" style={{ marginBottom: 4, flexWrap: "wrap" }}>
                          <span style={{ fontFamily: MONO, fontSize: 12, width: 52 }}>{side === "L" ? tr("links", "left") : tr("rechts", "right")}</span>
                          {KIND.map((it) => (
                            <span key={it} className="flex items-center gap-1">
                              <button style={btn({ padding: "2px 7px" })} onClick={() => build(s.id, side, it, -1)}>−</button>
                              <span style={{ fontFamily: MONO, fontSize: 12, minWidth: 28, textAlign: "center" }}>{fStr(s[side][it])}{it === "k" ? "●" : ctx.sym[it]}</span>
                              <button style={btn({ padding: "2px 7px" })} onClick={() => build(s.id, side, it, 1)}>+</button>
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                );
              })}
            </div>}

            {phase === "umformen" && zeigeWaage && !nurProbieren && !presenting && <div className="waage-werkzeugleiste" role="group" aria-label={tr("Werkzeuge an der Waage","Scale tools")}>
              <button type="button" aria-pressed={!gruppenAktiv} onClick={()=>setGruppenWerkzeug(false)}>{tr("Bewegen / Wegnehmen","Move / remove")}</button>
              <button type="button" aria-pressed={gruppenAktiv} disabled={!gruppenMoeglich} onClick={()=>setGruppenWerkzeug(!gruppenAktiv)}><Scissors size={15}/>{tr("Haufen markieren","Mark piles")}</button>
              {bedienmodus!=="classic" && <button type="button" aria-pressed={coupled} onClick={()=>{setGruppenWerkzeug(false);setCoupled(!coupled);}}>{coupled?tr("Beide Seiten gemeinsam","Both pans together"):tr("Jede Seite einzeln","Each pan separately")}</button>}
              {offen && <small>{tr("Eine Änderung ist noch offen. Verändere die andere Schale entsprechend oder nutze Zurück. Erst dann kannst du wieder gruppieren.","A change is unfinished. Match it on the other pan or use Undo before grouping again.")}</small>}
              {offen && !lp && bedienmodus!=="classic" && spiegelbar(active) && <button type="button" onClick={spiegeln}>{tr("Andere Seite genauso verändern","Match the other pan")}</button>}
              {bedienmodus==="group" && !gruppenAktiv && <small>{tr("Wähle Haufen markieren, um mit Finger oder Stift einzukreisen.","Choose Mark piles to circle with a finger or pen.")}</small>}
              {!gruppenAktiv && !offen && !stage && <div className="waage-auto-teilen"><span>{tr("Automatisch aufteilen:","Split automatically:")}</span>{[2,3,4,5].map(n=><button key={n} type="button" onClick={()=>startStage("div",n)}>{n}</button>)}</div>}
            </div>}

            <div role="status" aria-live="polite" style={{
              display: bare ? "none" : "flex", gap: 8, marginTop: 8, padding: 12, borderRadius: 10,
              background: msg.ok ? "rgba(62,122,86,.10)" : "rgba(176,69,58,.10)",
              border: `1px solid ${msg.ok ? C.ok : C.neg}`,
            }}>
              <Lightbulb size={16} color={msg.ok ? C.ok : C.neg} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13.5 * Math.min(zP, 1.6), lineHeight: 1.45 }}>
                {msg.t}
                {msg.aktion && (
                  <div style={{ marginTop: 8 }}>
                    <button style={btn({ borderColor: C.ink, background: C.ink, color: C.paper })}
                      onClick={() => { msg.aktion.run(); setMsg({ t: tr("Kalkülmodus: Die Waage ist verlassen, negative Anzahlen und ungerade Teilungen sind jetzt erlaubt. Das Protokoll läuft weiter.", "Symbolic mode: you’ve left the scale behind; negative amounts and uneven divisions are now allowed. The log carries on."), ok: true }); }}>
                      {msg.aktion.label}
                    </button>
                  </div>
                )}
              </div>
            </div>


            {/* Die Kiste: hier liegen die Teile. Herausziehen legt dazu, hineinlegen nimmt weg. */}
            <div data-drop="tray" style={{
              ...kisteStil, marginTop: 10, display: bare || waageVerdeckt || nurProbieren || gruppenAktiv ? "none" : "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
              outline: hot === "tray" ? `3px dashed ${kisteStil.color}` : "none",
            }}>
              <span style={{ fontFamily: kisteStil.fontFamily, fontWeight: 800, fontSize: 15, letterSpacing: ".04em" }}>{tr("Kiste", "Box")}</span>
              {["k", "x", ...(hasY ? ["y"] : [])].map((k) => (
                <Piece key={k} kind={k} ctx={ctx} z={z} title={k === "k" ? ctx.unit : k === "x" ? ctx.xName : ctx.yName}
                  onPointerDown={(e) => startDrag(e, k, "tray", 1)} onActivate={() => trayActivate(k, 1)} />
              ))}
              {anti && <span style={{ display: "flex", gap: 6, alignItems: "center", paddingLeft: 8, borderLeft: `1px dashed ${kisteStil.color}` }}>
                {["k", "x", ...(hasY ? ["y"] : [])].map((k) => <Piece key={"n" + k} kind={k} neg ctx={ctx} z={z} title={tr("Antiteil", "anti-piece")}
                  onPointerDown={(e) => startDrag(e, k, "tray", -1)} onActivate={() => trayActivate(k, -1)} />)}
              </span>}
              <span style={{ fontSize: 13, flex: "1 1 170px", opacity: .9 }}>
                {anti ? tr("Ein rotes Antiteil und ein normales Teil heben sich gegenseitig auf.", "A red anti-piece and a normal piece cancel each other out.") : tr("Teile auf eine Schale ziehen legt dazu – von der Schale in die Kiste ziehen nimmt weg.", "Dragging pieces onto a pan adds them – dragging them from the pan into the box takes them away.")}
              </span>
              {(phase === "bauen" || !coupled) && (
                <button style={btn({ padding: "4px 8px" })} onClick={() => setActiveSide(activeSide === "L" ? "R" : "L")}
                  title={tr("Wohin ein Tippen auf ein Teil in der Kiste legt", "Where tapping a piece in the box puts it")}>{activeSide === "L" ? tr("Tippen legt links ab", "Tap adds on the left") : tr("Tippen legt rechts ab", "Tap adds on the right")}</button>
              )}
            </div>

            {rechtsJetzt && active.prot.length > 1 && !bare && zeigeWaage && !nurProbieren && (
              <div style={{ ...card, marginTop: 10 }}>
                <div style={eyebrow}>{tr(`Schritte — Waage (${active.label})`, `Steps — scale (${active.label})`)}</div>
                <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                  {active.prot.map((r, i) => {
                    const jetzt = i === active.prot.length - 1;
                    return (
                      <button key={i} onClick={() => jumpTo(active.id, i)} title={jetzt ? tr("aktueller Stand", "current state") : tr(`zurück zu Schritt ${i + 1}`, `back to step ${i + 1}`)}
                        style={{
                          flex: "0 0 auto", textAlign: "left", padding: "6px 8px", borderRadius: 8, cursor: jetzt ? "default" : "pointer",
                          border: `1px solid ${jetzt ? C.brassDark : C.grid}`, background: jetzt ? "rgba(168,130,60,.12)" : "#fff",
                        }}>
                        <div style={{ fontFamily: MONO, fontSize: 9, color: C.ink2, marginBottom: 3 }}>{i + 1}{r.note ? `  ${r.bad ? "⚠" : "|"} ${noteStr(r.note, ctx.sym)}` : ""}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                          {miniPan(r.L)}<span style={{ fontFamily: MONO, fontSize: 10 }}>=</span>{miniPan(r.R)}
                        </div>
                        <div style={{ fontFamily: MONO, fontSize: 11, marginTop: 3, color: jetzt ? C.ink : C.ink2 }}>{eqOf(r.L, r.R, ctx.sym)}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {stage && (
              <div style={{ ...card, marginTop: 10, borderColor: C.brassDark, background: "rgba(168,130,60,.10)" }}>
                <div className="flex flex-wrap items-center gap-2">
                  <Scissors size={14} color={C.brassDark} />
                  <span style={{ fontSize: 13.5, flex: "1 1 220px" }}>
                    {stage.type === "div" ? tr(`Nimm auf beiden Seiten ${stage.n - 1} von ${stage.n} Haufen weg – der grüne bleibt liegen.`, `Take ${stage.n - 1} of ${stage.n} piles away on both sides – the green one stays.`) : tr(`Beide Waagschalen liegen ${stage.n}-mal da. Alles zusammenschütten?`, `Both pans are there ${stage.n} times. Pour everything together?`)}
                  </span>
                  <button style={btn({ background: C.ok, color: "#fff", borderColor: C.ok })} onClick={applyStage}>
                    {stage.type === "div" ? tr("Haufen wegnehmen", "Take piles away") : tr("zusammenschütten", "pour together")}
                  </button>
                  <button style={btn()} onClick={() => setStage(null)}>{tr("abbrechen", "cancel")}</button>
                </div>
              </div>
            )}

            {phase === "bauen" && (
              <div style={{ ...card, marginTop: 10, borderColor: C.ok }}>
                <div style={eyebrow}>{tr("Aufbau", "Build")}</div>
                <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                  <span style={{ fontSize: 13.5, flex: "1 1 220px" }}>
                    {tr("Teile aus der Kiste auf die Schalen ziehen – jede Seite für sich. Rechts wächst die Gleichung mit.", "Drag pieces from the box onto the pans – one side at a time. The equation grows alongside.")}
                  </span>
                  <button style={chip(edit)} onClick={() => setEdit(!edit)} title={tr("Zähler für jede Schale einblenden", "Show counters for each pan")}>{tr("Bestücken", "Counters")}</button>
                  <button style={btn({ background: C.ok, color: "#fff", borderColor: C.ok })} onClick={startUmformen}>{tr("Umformen starten", "Start transforming")}</button>
                </div>
                <div className="flex items-center gap-2" style={{ flexWrap: "wrap", marginTop: 8, borderTop: `1px dashed ${C.grid}`, paddingTop: 8 }}>
                  <span style={{ fontFamily: MONO, fontSize: 12 }}>{tr("Ziel", "Target")}: {ctx.sym.x} =</span>
                  <input value={ziel} onChange={(e) => setZiel(e.target.value)} placeholder={tr("z. B. 3", "e.g. 3")}
                    style={{ width: 64, fontFamily: MONO, fontSize: 13, padding: "4px 6px", border: `1px solid ${C.ink2}`, borderRadius: 6 }} />
                  {ziel.trim() !== "" && (() => {
                    const soll = Number(String(ziel).replace(",", "."));
                    const lv = levelValues(active.L, active.R, xv, yv);
                    const passt = lv.ok && Number.isFinite(soll) && Math.abs(lv.x - soll) < 1e-9;
                    return <span style={{ fontFamily: MONO, fontSize: 12, color: passt ? C.ok : C.ink2 }}>
                      {passt ? tr("✓ die Waage passt zum Ziel", "✓ the scale matches the target") : lv.ok ? tr(`noch nicht – aktuell ${ctx.sym.x} = ${Math.round(lv.x * 100) / 100}`, `not yet – currently ${ctx.sym.x} = ${Math.round(lv.x * 100) / 100}`) : tr("so geht die Waage nie ins Gleichgewicht", "the scale will never balance like this")}
                    </span>;
                  })()}
                </div>
              </div>
            )}

            {/* Zone C: Umformungsleiste – jede Taste ist genau eine Äquivalenzumformung */}
            {phase === "umformen" && !nurProbieren && !gruppenAktiv && <div style={{ ...card, marginTop: 10, opacity: offen ? 0.5 : 1 }}>
              <button type="button" className="waage-rechenmenue" aria-expanded={rechenOffen || waageVerdeckt || presenting} onClick={()=>setRechenOffen(!rechenOffen)} disabled={waageVerdeckt || presenting}>{tr("Mathematische Umformungen", "Mathematical transformations")}{rechenOffen || waageVerdeckt || presenting ? <ChevronUp size={18}/> : <ChevronDown size={18}/>}</button>
              {(rechenOffen || waageVerdeckt || presenting) && <div style={{marginTop:8}}>
              <div style={eyebrow}>{tr("Auf beiden Seiten zugleich", "On both sides at once")}{scales.length > 1 ? tr(` — Waage (${active.label})`, ` — scale (${active.label})`) : ""}</div>
              {offen && <div style={{ fontSize: 13, color: C.neg, marginBottom: 8 }}>{tr("Erst die Waage wieder ins Gleichgewicht bringen – oder mit „zurück“ den letzten Zug zurücknehmen.", "First balance the scale again – or take back the last move with “undo”.")}</div>}
              <div className="flex items-center gap-2" style={{ flexWrap: "wrap", marginBottom: 8 }}>
                <span style={{ fontFamily: MONO, fontSize: 12 }}>{tr("Anzahl", "Amount")}</span>
                <span className="flex items-center" style={{ gap: 2 }}>
                  <button style={btn({ padding: "4px 7px" })} aria-label={tr("Anzahl verringern", "Decrease amount")} onClick={() => setAmount(String(Math.max(1, amt - 1)))}><Minus size={12} /></button>
                  <input type="number" min={1} max={99} value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    onBlur={() => setAmount(String(amt))}
                    aria-label={tr("Anzahl der Teile je Umformung", "Number of pieces per step")}
                    style={{ width: 48, textAlign: "center", fontFamily: MONO, fontSize: 13, padding: "4px 4px", border: `1px solid ${C.ink2}`, borderRadius: 6 }} />
                  <button style={btn({ padding: "4px 7px" })} aria-label={tr("Anzahl erhöhen", "Increase amount")} onClick={() => setAmount(String(Math.min(99, amt + 1)))}><Plus size={12} /></button>
                </span>
                {[{ it: "k", lbl: ctx.unit }, { it: "x", lbl: ctx.xName }, ...(hasY ? [{ it: "y", lbl: ctx.yName }] : [])].map((b) => (
                  <span key={b.it} className="flex items-center gap-1">
                    <button title={tr(`${amt} ${b.lbl} auf beiden Seiten wegnehmen`, `take ${amt} ${b.lbl} away on both sides`)} style={btn({ borderColor: C.neg, color: C.neg })} onClick={() => bothSides(activeId, b.it, -amt)}>− {b.lbl}</button>
                    <button title={tr(`${amt} ${b.lbl} auf beiden Seiten dazulegen`, `add ${amt} ${b.lbl} on both sides`)} style={btn({ borderColor: C.ok, color: C.ok })} onClick={() => bothSides(activeId, b.it, amt)}>+ {b.lbl}</button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                <button style={btn()} onClick={() => startStage("div")}><Divide size={11} style={{ display: "inline" }} /> {tr(`in ${amtSplit} Haufen teilen`, `split into ${amtSplit} piles`)}</button>
                <button style={btn()} onClick={() => startStage("mul")}><XIcon size={11} style={{ display: "inline" }} /> {tr(`${amtSplit}-mal nebeneinander`, `${amtSplit} times side by side`)}</button>
                <button style={btn()} onClick={swapSides}><ArrowLeftRight size={11} style={{ display: "inline" }} /> {tr("Seiten tauschen", "Swap sides")}</button>
              </div>
              {scales.length >= 2 && partner && (
                <div style={{ borderTop: `1px dashed ${C.grid}`, marginTop: 10, paddingTop: 10 }}>
                  <div style={eyebrow}>{tr(`Waage (${active.label}) verbinden mit`, `Combine scale (${active.label}) with`)}</div>
                  <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                    <select style={btn()} value={partner.id} onChange={(e) => setPartnerId(+e.target.value)}>
                      {scales.filter((s) => s.id !== active.id).map((s) => <option key={s.id} value={s.id}>{tr("Waage", "Scale")} ({s.label})</option>)}
                    </select>
                    <button style={btn()} onClick={() => einsetzen(partner.id, active.id)}>{tr(`(${partner.label}) in (${active.label}) einsetzen`, `substitute (${partner.label}) into (${active.label})`)}</button>
                    <button style={btn()} onClick={() => einsetzen(active.id, partner.id)}>{tr(`(${active.label}) in (${partner.label}) einsetzen`, `substitute (${active.label}) into (${partner.label})`)}</button>
                    <button style={btn()} onClick={() => gleichsetzen(active.id, partner.id)}>{tr("gleichsetzen", "equate")}</button>
                    <button style={btn()} onClick={() => addieren(active.id, partner.id, false)}>({active.label}) + ({partner.label})</button>
                    <button style={btn()} onClick={() => addieren(active.id, partner.id, true)}>({active.label}) − ({partner.label})</button>
                  </div>
                </div>
              )}
              </div>}
            </div>}

            <div style={{ ...card, marginTop: 10, display: phase === "bauen" || bare || (lp && !probieren) ? "none" : "block" }}>
              <div style={eyebrow}>{lp ? tr("Ausprobieren", "Try it out") : tr("Lösung prüfen", "Check solution")}</div>
              {probieren && <div style={{ fontSize: 12.5, color: C.ink2, marginBottom: 8 }}>
                {probing
                  ? tr("Probiermodus: die Waage wiegt mit deinem eingestellten Wert. Stimmt er, steht sie waagerecht.", "Try-out mode: the scale weighs with the value you set. If it’s right, the scale is level.")
                  : tr("Die Waage steht waagerecht, weil die Gleichung gilt. Zum Ausprobieren den Regler bewegen.", "The scale is level because the equation holds. Move the slider to try things out.")}
              </div>}
              {probieren && [["x", xv, setXv, ctxKey === "algebra" ? C.x : C.sack], ...(hasY ? [["y", yv, setYv, C.y]] : [])].map(([sym, val, set, col]) => (
                <div key={sym} className="flex items-center gap-3" style={{ marginBottom: 6 }}>
                  <span style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, color: col, width: 18 }}>{ctx.sym[sym]}</span>
                  <input type="range" min={-6} max={14} step={0.5} value={val} onChange={(e) => { set(+e.target.value); setProbing(true); }} style={{ flex: 1, accentColor: col }} />
                  <span style={{ fontFamily: MONO, fontSize: 13, width: 42, textAlign: "right" }}>{val}</span>
                </div>
              ))}
              {!lp && <div className="flex items-center gap-2" style={{ marginTop: 6, flexWrap: "wrap" }}>
                <span style={{ fontFamily: MONO, fontSize: 12 }}>{tr("meine Lösung", "my solution")} {ctx.sym.x} =</span>
                <input value={guessX} onChange={(e) => setGuessX(e.target.value)} style={{ width: 60, fontFamily: MONO, fontSize: 13, padding: "4px 6px", border: `1px solid ${C.ink2}`, borderRadius: 6 }} />
                {hasY && <>
                  <span style={{ fontFamily: MONO, fontSize: 12 }}>{ctx.sym.y} =</span>
                  <input value={guessY} onChange={(e) => setGuessY(e.target.value)} style={{ width: 60, fontFamily: MONO, fontSize: 13, padding: "4px 6px", border: `1px solid ${C.ink2}`, borderRadius: 6 }} />
                </>}
                <button style={btn()} onClick={pruefen}><Check size={11} style={{ display: "inline" }} /> {tr("prüfen", "check")}</button>
                <button style={btn()} onClick={() => { if (loesung.x) setXv(fVal(loesung.x)); if (loesung.y) setYv(fVal(loesung.y)); setProbing(true); setZeigeLoesung(true); }}><Eye size={11} style={{ display: "inline" }} /> {tr("zeigen", "show")}</button>
                <button style={chip(probieren)} onClick={() => { if (probieren) setProbing(false); setProbieren(!probieren); }} title={tr("Gewicht der Blöcke mit einem Regler einstellen", "Set the weight of the blocks with a slider")}>{tr("Ausprobieren", "Try it out")}</button>
                {gefunden && <span style={{ fontFamily: MONO, fontSize: 12, color: C.ok }}>{tr("alle Waagen waagerecht", "all scales level")}</span>}
              </div>}
              {!lp && !zeigeProt && zeigeLoesung && (
                <div style={{ marginTop: 8, fontFamily: MONO, fontSize: 13 }}>
                  {tr("Lösung", "Solution")}: <strong>{loesung.text}</strong>
                  {probe && loesung.x && probe.map((pr) => <div key={pr.i} style={{ fontSize: 12, color: C.ink2 }}>{tr("Probe", "Check")} {pr.eq}: {pr.l} {pr.ok ? "=" : "≠"} {pr.r} {pr.ok ? "✓" : "✗"}</div>)}
                </div>
              )}
            </div>
          </div>

          {zeigeProt && <div style={{
            flex: alleinstehend ? "1 1 100%" : presenting && landscape ? "1 1 42%" : "1 1 320px",
            minWidth: presenting ? 0 : 290,
          }}>
            <div style={card}>
              <div style={eyebrow}>{phase === "bauen" ? tr("Deine Gleichung entsteht", "Your equation is taking shape") : tr("Symbolische Ebene", "Symbolic level")}</div>
              {scales.map((s) => (
                <div key={s.id} style={{ marginBottom: 14 }}>
                  <div style={{ fontFamily: SERIF, fontWeight: 700, color: C.brassDark, fontSize: 15 * zP, marginBottom: 4 }}>({s.label})</div>
                  {s.prot.map((r, i) => {
                    const live = i === s.prot.length - 1;
                    const seite = (p, side) => {
                      const parts = termParts(p, ctx.sym);
                      if (!parts.length) return <span>0</span>;
                      return parts.map((t, j) => {
                        const on = live && hl && hl.scaleId === s.id && hl.side === side && hl.kind === t.kind;
                        return (
                          <span key={j}>
                            {j === 0 ? (t.neg ? "−" : "") : (t.neg ? " − " : " + ")}
                            <span
                              onPointerEnter={live ? () => setHl({ scaleId: s.id, side, kind: t.kind }) : undefined}
                              onPointerLeave={live ? () => setHl(null) : undefined}
                              style={{
                                background: on ? "rgba(44,95,138,.20)" : "transparent",
                                borderBottom: live ? `1px dotted ${C.grid}` : "none",
                                borderRadius: 3, padding: "1px 2px", cursor: live ? "default" : "inherit",
                                transition: "background .15s ease",
                              }}>{t.s}</span>
                          </span>
                        );
                      });
                    };
                    return (
                      <div key={i} className="flex" style={{ fontFamily: MONO, fontSize: 14 * zP, lineHeight: 1.8, color: live ? C.ink : C.ink2 }}>
                        <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{seite(r.L, "L")} = {seite(r.R, "R")}</span>
                        {r.note && <span style={{ color: r.bad ? C.neg : C.brassDark, paddingLeft: 12, whiteSpace: "nowrap" }}>{r.bad ? "⚠ " : "| "}{noteStr(r.note, ctx.sym)}</span>}
                      </div>
                    );
                  })}
                  {s.anker && (() => {
                    const az = anzeige(s), rel = relation(s.L, s.R, az.x, az.y);
                    const dL = KIND.some(k => !fEq(s.L[k], s.anker.L[k])), dR = KIND.some(k => !fEq(s.R[k], s.anker.R[k]));
                    return (
                      <div className="flex" data-ungleichung style={{ fontFamily: MONO, fontSize: 14 * zP, lineHeight: 1.8, color: C.neg }}>
                        <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{eqOf(s.L, s.R, ctx.sym).replace(" = ", ` ${rel} `)}</span>
                        <span style={{ paddingLeft: 12, whiteSpace: "nowrap" }}>⚠ {dL && dR ? tr("ungleich verändert", "changed unequally") : dL ? tr("nur links verändert", "left side only") : tr("nur rechts verändert", "right side only")}</span>
                      </div>
                    );
                  })()}
                </div>
              ))}
              {lp ? null : phase === "bauen"
                ? <div style={{ borderTop: `1px solid ${C.grid}`, paddingTop: 8, fontSize: 13 }}>
                  {tr("Sobald die Gleichung stimmt, auf „2 · Umformen“ tippen. Danach steht jede Äquivalenzumformung hier als eigene Zeile.", "As soon as the equation is right, tap “2 · Transform”. After that, every equivalence transformation appears here on its own line.")}
                </div>
                : zeigeLoesung
                  ? <div style={{ borderTop: `1px solid ${C.grid}`, paddingTop: 8, fontFamily: MONO, fontSize: 13 * zP }}>
                    {tr("Lösung", "Solution")}: <strong>{loesung.text}</strong>
                    <button style={btn({ padding: "2px 8px", marginLeft: 8 })} onClick={() => setZeigeLoesung(false)}>{tr("verbergen", "hide")}</button>
                  </div>
                  : <div style={{ borderTop: `1px solid ${C.grid}`, paddingTop: 8 }}>
                    <button style={btn()} onClick={() => setZeigeLoesung(true)}><Eye size={11} style={{ display: "inline" }} /> {tr("Lösung anzeigen", "Show solution")}</button>
                  </div>}
              {!lp && phase === "umformen" && zeigeLoesung && probe && loesung.x && probe.map((p) => (
                <div key={p.i} style={{ fontFamily: MONO, fontSize: 12 * zP, color: C.ink2 }}>{tr("Probe", "Check")} {p.eq}: {p.l} {p.ok ? "=" : "≠"} {p.r} {p.ok ? "✓" : "✗"}</div>
              ))}
            </div>
          </div>}
        </div>
        </>}
      </div>
    </div>
  );
}
