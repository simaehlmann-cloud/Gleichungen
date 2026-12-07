/* Lernpfade zum selbstständigen Lernen.

   Reihenfolge der Stationen nach der Progression in Parallelo (Cornelsen,
   Niedersachsen): Probieren → Waage → Äquivalenzumformungen → x auf beiden
   Seiten → Klammern → Sachaufgaben; bei den Gleichungssystemen Lösungspaare →
   Probieren → Gleichsetzen → Einsetzen → Addieren → Verfahrenswahl →
   Sonderfälle → Sachaufgaben. Jeder Pfad endet mit einem Abschlusstest.

   Alles hier ist rein: Generatoren erzeugen Aufgaben, `bewerte` und
   `pruefeVorstufe` beurteilen Eingaben, gerechnet wird exakt mit Brüchen.
   Die Oberfläche steht in components/Lernpfad.jsx. */
import { F, fEq, fAdd, fSub, fMul, fDiv, fZero, fStr, P, eqOf } from "./fraction.js";
import { parseEquation } from "./parser.js";
import { representable } from "./model.js";
import { tr, zweisprachig } from "./i18n.js";

/* ---------- Zufall ---------- */
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const wahl = (arr) => arr[Math.floor(Math.random() * arr.length)];
const ja = () => Math.random() < 0.5;

/* ---------- Exakte Zahlen ---------- */

/* Liest 3, −2, 1,5, 3/2 oder −3/2 exakt. Leer → null, unlesbar → undefined. */
function zahl(s) {
  const t = String(s == null ? "" : s).replace(/[−–—]/g, "-").replace(/,/g, ".").trim().replace(/\s*\/\s*/g, "/");
  if (!t) return null;
  if (t.length > 128) return undefined;
  const m = t.match(/^([+-]?)(\d+(?:\.\d+)?|\.\d+)(?:\/(\d+))?$/);
  if (!m) return undefined;
  const [ganz, nach = ""] = m[2].split(".");
  try {
  const trimmed = nach.replace(/0+$/, "");
  let f = F(Number((ganz || "0") + trimmed), Math.pow(10, trimmed.length));
  if (m[3] !== undefined) {
    const d = parseInt(m[3], 10);
    if (d === 0) return undefined;
    f = fDiv(f, F(d));
  }
  return m[1] === "-" ? F(-f.n, f.d) : f;
  } catch (e) { if (e instanceof RangeError) return undefined; throw e; }
}

/* Wert eines Terms für gegebene Brüche x, y */
const wert = (p, x, y) => fAdd(fAdd(fMul(p.x, x), fMul(p.y, y)), p.k);

/* Lösung einer Gleichung oder eines 2×2-Systems.
   art: "eine" (x bzw. x und y), "keine", "alle", "zwei" (eine Gleichung mit x und y) */
function loese(gl) {
  if (gl.length === 1) {
    const { L, R } = gl[0];
    if (!fZero(fSub(L.y, R.y))) return { art: "zwei" };
    const a = fSub(L.x, R.x), b = fSub(R.k, L.k);
    if (fZero(a)) return { art: fZero(b) ? "alle" : "keine" };
    return { art: "eine", x: fDiv(b, a) };
  }
  const [A, B] = gl;
  const a1 = fSub(A.L.x, A.R.x), b1 = fSub(A.L.y, A.R.y), c1 = fSub(A.R.k, A.L.k);
  const a2 = fSub(B.L.x, B.R.x), b2 = fSub(B.L.y, B.R.y), c2 = fSub(B.R.k, B.L.k);
  const det = fSub(fMul(a1, b2), fMul(a2, b1));
  if (fZero(det)) {
    const nullZeile = (a, b, c) => fZero(a) && fZero(b) && !fZero(c);
    if (nullZeile(a1, b1, c1) || nullZeile(a2, b2, c2)) return { art: "keine" };
    const passt = fZero(fSub(fMul(a1, c2), fMul(a2, c1))) && fZero(fSub(fMul(b1, c2), fMul(b2, c1)));
    return { art: passt ? "alle" : "keine" };
  }
  return {
    art: "eine",
    x: fDiv(fSub(fMul(c1, b2), fMul(c2, b1)), det),
    y: fDiv(fSub(fMul(a1, c2), fMul(a2, c1)), det),
  };
}

/* ---------- Aufgaben bauen ---------- */
let nr = 0;
/* gl: [{L, R}] wie auf der Waage; zeige: Aufgabentext(e) für die Anzeige */
function aufgabe(gl, extra = {}) {
  const lgs = gl.length === 2;
  const zeige = extra.zeige || gl.map((g, i) => (lgs ? `(${i === 0 ? "I" : "II"})  ` : "") + eqOf(g.L, g.R));
  return { id: ++nr, art: lgs ? "lgs" : "gleichung", gl, zeige, loesung: loese(gl), ...extra };
}
const seitenTausch = (g) => (ja() ? g : { L: g.R, R: g.L });

/* ---- Gleichungen ---- */
const gPlus = () => {
  const x = ri(1, 12), a = ri(1, 9);
  return aufgabe([seitenTausch({ L: P(1, 0, a), R: P(0, 0, x + a) })]);
};
const gMal = () => {
  const a = ri(2, 5), x = ri(1, 8);
  return aufgabe([seitenTausch({ L: P(a, 0, 0), R: P(0, 0, a * x) })]);
};
const gProbieren = () => wahl([gPlus, gMal, () => {
  const a = ri(2, 3), x = ri(1, 6), b = ri(1, 5);
  return aufgabe([{ L: P(a, 0, b), R: P(0, 0, a * x + b) }]);
}])();
const gZwei = () => {
  const a = ri(2, 5), x = ri(1, 8), b = ri(1, 9);
  return aufgabe([seitenTausch({ L: P(a, 0, b), R: P(0, 0, a * x + b) })]);
};
const gBeide = (gross = false) => {
  const x = ri(1, gross ? 9 : 7), c = ri(1, gross ? 5 : 3), a = c + ri(1, gross ? 4 : 3), b = ri(0, gross ? 12 : 6);
  return aufgabe([seitenTausch({ L: P(a, 0, b), R: P(c, 0, (a - c) * x + b) })]);
};
const gKlammer = () => {
  const a = ri(2, 4), b = ri(1, 5), x = ri(1, 6), c = ri(0, a - 1), d = a * (x + b) - c * x;
  const rechts = c ? `${c === 1 ? "" : c}x + ${d}` : String(d);
  const text = ja() ? `${a}(x + ${b}) = ${rechts}` : `${rechts} = ${a}(x + ${b})`;
  const { L, R } = parseEquation(text);
  return aufgabe([{ L, R }], { zeige: [text], vorstufe: { typ: "klammer", text } });
};
const gBruch = () => {
  const c = ri(0, 1), a = c + ri(2, 4), b = ri(0, 5);
  let rest = ri(1, 11);
  while (rest % (a - c) === 0) rest++;
  return aufgabe([{ L: P(a, 0, b), R: P(c, 0, b + rest) }]);
};
const gNegativ = () => {
  const x = ri(1, 5), a = ri(2, 4), b = ri(1, 6);
  return aufgabe([seitenTausch({ L: P(a, 0, a * x + b), R: P(0, 0, b) })]);
};
const gSonder = () => {
  const r = Math.random();
  const a = ri(1, 4);
  if (r < 0.34) {
    let b = ri(0, 8), d = ri(0, 8);
    if (b === d) d = b + ri(1, 4);
    return aufgabe([{ L: P(a + 1, 0, b), R: P(a + 1, 0, d) }]);
  }
  if (r < 0.67) {
    const k = ri(2, 4), b = ri(1, 5);
    const text = `${k}(x + ${b}) = ${k}x + ${k * b}`;
    const { L, R } = parseEquation(text);
    return aufgabe([{ L, R }], { zeige: [text] });
  }
  return gBeide();
};

/* Sachaufgaben mit einer Unbekannten: Text, Bedeutung von x, Gleichung */
const SACH1 = [
  () => { const x = ri(2, 12), a = ri(2, 5), b = ri(1, 9);
    return { text: tr(`Wenn du eine Zahl mit ${a} malnimmst und dann ${b} addierst, erhältst du ${a * x + b}. Wie heißt die Zahl?`, `If you multiply a number by ${a} and then add ${b}, you get ${a * x + b}. What is the number?`), x: tr("die gesuchte Zahl", "the number you are looking for"), gl: { L: P(a, 0, b), R: P(0, 0, a * x + b) } }; },
  () => { const x = ri(3, 15), b = ri(2, 9), c = ri(1, b - 1);
    return { text: tr(`Denk dir eine Zahl. Das Doppelte der Zahl plus ${c} ist genauso viel wie die Zahl plus ${x + c}. Welche Zahl ist es?`, `Think of a number. Twice the number plus ${c} is the same as the number plus ${x + c}. Which number is it?`), x: tr("die gedachte Zahl", "the number you thought of"), gl: { L: P(2, 0, c), R: P(1, 0, x + c) } }; },
  () => { const x = ri(8, 16), d = ri(2, 6);
    return { text: tr(`Mia ist ${d} Jahre älter als Tom. Zusammen sind sie ${2 * x + d} Jahre alt. Wie alt ist Tom?`, `Mia is ${d} years older than Tom. Together they are ${2 * x + d} years old. How old is Tom?`), x: tr("Toms Alter in Jahren", "Tom’s age in years"), gl: { L: P(2, 0, d), R: P(0, 0, 2 * x + d) } }; },
  () => { const x = ri(1, 4), n = ri(3, 6), s = ri(2, 5);
    return { text: tr(`Für ${n} gleiche Hefte und einen Stift für ${s} € bezahlst du zusammen ${n * x + s} €. Wie viel kostet ein Heft?`, `For ${n} identical notebooks and a pen for $${s}, you pay $${n * x + s} in total. How much does one notebook cost?`), x: tr("der Preis eines Heftes in €", "the price of one notebook in $"), gl: { L: P(n, 0, s), R: P(0, 0, n * x + s) } }; },
  () => { const x = ri(3, 9), d = ri(2, 6);
    return { text: tr(`Ein Rechteck ist ${d} cm länger als breit. Sein Umfang beträgt ${4 * x + 2 * d} cm. Wie breit ist es?`, `A rectangle is ${d} cm longer than it is wide. Its perimeter is ${4 * x + 2 * d} cm. How wide is it?`), x: tr("die Breite in cm", "the width in cm"), gl: { L: P(4, 0, 2 * d), R: P(0, 0, 4 * x + 2 * d) } }; },
];
const gSach = () => {
  const s = wahl(SACH1)();
  return aufgabe([s.gl], { zeige: [s.text], vorstufe: { typ: "sach", text: s.text, variablen: { x: s.x }, anzahl: 1 } });
};

/* ---- Gleichungssysteme ---- */
const lPaar = () => {
  const a = ri(1, 3), b = ri(1, 2), x = ri(0, 5), y = ri(0, 5);
  const g = { L: P(a, b, 0), R: P(0, 0, a * x + b * y) };
  return { ...aufgabe([g]), art: "paar" };
};
const lProbieren = () => {
  const x = ri(1, 5), y = ri(1, 5), a = ri(1, 3), b = ri(1, 3);
  const [a2, b2] = wahl([[a + 1, b], [a, b + 1]]);
  return aufgabe([{ L: P(a, b, 0), R: P(0, 0, a * x + b * y) }, { L: P(a2, b2, 0), R: P(0, 0, a2 * x + b2 * y) }]);
};
/* y = a·x + b, bzw. x = a·y + b, mit natürlichen Zahlen */
const isoliert = (v, a, b) => (v === "y" ? { L: P(0, 1, 0), R: P(a, 0, b) } : { L: P(1, 0, 0), R: P(0, a, b) });
const lGleich = () => {
  for (;;) {
    const v = wahl(["x", "y"]), s = ri(1, 5);
    const a1 = ri(0, 3), a2 = ri(0, 3);
    if (a1 === a2) continue;
    const b1 = ri(0, 6), t = a1 * s + b1, b2 = t - a2 * s;
    if (b2 < 0) continue;
    return aufgabe([isoliert(v, a1, b1), isoliert(v, a2, b2)]);
  }
};
const lEinsetz = () => {
  const v = wahl(["x", "y"]), s = ri(1, 5), a = ri(1, 2), b = ri(0, 4), t = a * s + b;
  const p = ri(1, 3), q = ri(1, 3);
  const [x, y] = v === "y" ? [s, t] : [t, s];
  const I = isoliert(v, a, b), II = { L: P(p, q, 0), R: P(0, 0, p * x + q * y) };
  return aufgabe(ja() ? [I, II] : [II, I]);
};
const lAddier = () => {
  const x = ri(1, 6), y = ri(1, 6), weg = wahl(["x", "y"]), g = ri(1, 3), k2 = ri(1, 3), k1 = k2 + ri(1, 3);
  const [a1, b1, a2, b2] = weg === "y" ? [k1, g, k2, g] : [g, k1, g, k2];
  const I = { L: P(a1, b1, 0), R: P(0, 0, a1 * x + b1 * y) }, II = { L: P(a2, b2, 0), R: P(0, 0, a2 * x + b2 * y) };
  return aufgabe(ja() ? [I, II] : [II, I]);
};
const lSonder = () => {
  const r = Math.random(), a = ri(1, 3), b = ri(1, 3), x = ri(1, 4), y = ri(1, 4), c = a * x + b * y;
  if (r < 0.34) return aufgabe([{ L: P(a, b, 0), R: P(0, 0, c) }, { L: P(a, b, 0), R: P(0, 0, c + ri(1, 5)) }]);
  if (r < 0.67) { const k = ri(2, 3); return aufgabe([{ L: P(a, b, 0), R: P(0, 0, c) }, { L: P(k * a, k * b, 0), R: P(0, 0, k * c) }]); }
  return wahl([lGleich, lEinsetz, lAddier])();
};
const SACH2 = [
  () => { const x = ri(1, 4), y = ri(1, 3);
    return { text: tr(`Ein Heft und ein Stift kosten zusammen ${x + y} €. Zwei Hefte und ein Stift kosten ${2 * x + y} €.`, `A notebook and a pen cost $${x + y} together. Two notebooks and a pen cost $${2 * x + y}.`), v: { x: tr("der Preis eines Heftes in €", "the price of a notebook in $"), y: tr("der Preis eines Stiftes in €", "the price of a pen in $") },
      gl: [{ L: P(1, 1, 0), R: P(0, 0, x + y) }, { L: P(2, 1, 0), R: P(0, 0, 2 * x + y) }] }; },
  () => { const x = ri(3, 12), y = ri(2, 8);
    return { text: tr(`Auf einem Hof leben Hühner und Kaninchen, zusammen ${x + y} Tiere. Sie haben zusammen ${2 * x + 4 * y} Beine.`, `Chickens and rabbits live on a farm, ${x + y} animals in total. Together they have ${2 * x + 4 * y} legs.`), v: { x: tr("die Anzahl der Hühner", "the number of chickens"), y: tr("die Anzahl der Kaninchen", "the number of rabbits") },
      gl: [{ L: P(1, 1, 0), R: P(0, 0, x + y) }, { L: P(2, 4, 0), R: P(0, 0, 2 * x + 4 * y) }] }; },
  () => { const y = ri(3, 15), d = ri(2, 9), x = y + d;
    return { text: tr(`Zwei Zahlen haben die Summe ${x + y}. Die größere ist um ${d} größer als die kleinere.`, `Two numbers add up to ${x + y}. The larger one is ${d} more than the smaller one.`), v: { x: tr("die größere Zahl", "the larger number"), y: tr("die kleinere Zahl", "the smaller number") },
      gl: [{ L: P(1, 1, 0), R: P(0, 0, x + y) }, { L: P(1, 0, 0), R: P(0, 1, d) }] }; },
  () => { const x = ri(4, 9), y = ri(2, 6);
    return { text: tr(`Im Kino kosten 2 Erwachsenen- und 3 Kinderkarten zusammen ${2 * x + 3 * y} €. Eine Erwachsenen- und eine Kinderkarte kosten zusammen ${x + y} €.`, `At the movies, 2 adult tickets and 3 child tickets cost $${2 * x + 3 * y} together. One adult ticket and one child ticket cost $${x + y} together.`), v: { x: tr("der Preis einer Erwachsenenkarte in €", "the price of an adult ticket in $"), y: tr("der Preis einer Kinderkarte in €", "the price of a child ticket in $") },
      gl: [{ L: P(2, 3, 0), R: P(0, 0, 2 * x + 3 * y) }, { L: P(1, 1, 0), R: P(0, 0, x + y) }] }; },
];
const lSach = () => {
  const s = wahl(SACH2)();
  return aufgabe(s.gl, { zeige: [s.text], vorstufe: { typ: "sach", text: s.text, variablen: s.v, anzahl: 2 } });
};

/* ---------- Stationen ---------- */
const ZIEL = 3;
const PFADE = [
  {
    id: "gl",
    de: { titel: "Gleichungen lösen", unter: "Vom Probieren bis zur Sachaufgabe" },
    en: { titel: "Solving equations", unter: "From trial and error to word problems" },
    stationen: [
      { id: "gl-1", probieren: true, gen: gProbieren,
        de: { titel: "Gleichungen durch Probieren lösen", kurz: "Lösung finden und Probe machen",
          merk: ["Eine Gleichung besteht aus zwei Termen mit einem Gleichheitszeichen dazwischen. Eine Zahl ist eine Lösung, wenn beim Einsetzen links und rechts dasselbe herauskommt.",
            "Mit dem Regler stellst du ein, wie schwer ein x-Block ist. Steht die Waage waagerecht, hast du die Lösung gefunden."],
          beispiel: [["2x + 3 = 11", "x = 3?  2·3 + 3 = 9 ≠ 11"], ["2x + 3 = 11", "x = 4?  2·4 + 3 = 11 ✓"], ["x = 4", "Lösung"]],
          tipps: ["Bewege den Regler für x unter der Waage. Wann steht die Waage waagerecht?", "Setz deine Zahl für x ein und rechne beide Seiten aus. Sind sie gleich?"] },
        en: { titel: "Solving equations by trial and error", kurz: "Find the solution and check it",
          merk: ["An equation is made of two terms with an equals sign between them. A number is a solution if both sides give the same result when you put it in.",
            "Use the slider to set how heavy an x-block is. When the scale is level, you have found the solution."],
          beispiel: [["2x + 3 = 11", "x = 3?  2·3 + 3 = 9 ≠ 11"], ["2x + 3 = 11", "x = 4?  2·4 + 3 = 11 ✓"], ["x = 4", "solution"]],
          tipps: ["Move the slider for x below the scale. When is the scale level?", "Put your number in for x and work out both sides. Are they equal?"] } },
      { id: "gl-2", gen: gPlus,
        de: { titel: "Mit der Waage: auf beiden Seiten wegnehmen", kurz: "x + a = b",
          merk: ["Eine Gleichung ist wie eine Waage im Gleichgewicht. Nimmst du auf beiden Seiten dasselbe weg, bleibt sie im Gleichgewicht.",
            "Nimm so lange Kugeln auf beiden Seiten weg, bis der x-Block allein liegt."],
          beispiel: [["x + 5 = 9", "| − 5"], ["x = 4", ""]],
          tipps: ["Wie viele Kugeln liegen beim x-Block? Genau so viele nimmst du auf beiden Seiten weg.", "Nutze „− Kugel“ mit der passenden Anzahl."] },
        en: { titel: "With the scale: take away on both sides", kurz: "x + a = b",
          merk: ["An equation is like a balanced scale. If you take the same away on both sides, it stays balanced.",
            "Keep taking balls away on both sides until the x-block is on its own."],
          beispiel: [["x + 5 = 9", "| − 5"], ["x = 4", ""]],
          tipps: ["How many balls are next to the x-block? Take exactly that many away on both sides.", "Use “− ball” with the right number."] } },
      { id: "gl-3", gen: gMal,
        de: { titel: "Mit der Waage: in gleiche Haufen teilen", kurz: "a·x = b",
          merk: ["Liegen mehrere gleiche x-Blöcke allein auf einer Seite, teilst du beide Seiten in gleich viele Haufen. Ein Haufen bleibt liegen.",
            "In der Schreibweise ist das die Division durch dieselbe Zahl auf beiden Seiten."],
          beispiel: [["3x = 12", "| : 3"], ["x = 4", ""]],
          tipps: ["Wie viele x-Blöcke liegen auf der Waage? In so viele Haufen teilst du.", "Stell die Anzahl ein und tippe auf „in … Haufen teilen“."] },
        en: { titel: "With the scale: split into equal piles", kurz: "a·x = b",
          merk: ["If several x-blocks are on their own on one side, split both sides into the same number of piles. One pile stays.",
            "Written down, this means dividing both sides by the same number."],
          beispiel: [["3x = 12", "| : 3"], ["x = 4", ""]],
          tipps: ["How many x-blocks are on the scale? Split into that many piles.", "Set the number and tap “split into … piles”."] } },
      { id: "gl-4", gen: gZwei,
        de: { titel: "Zwei Schritte: erst wegnehmen, dann teilen", kurz: "a·x + b = c",
          merk: ["Erst nimmst du die Kugeln weg, die neben den x-Blöcken liegen. Dann teilst du.",
            "Hinter jede Zeile schreibst du, was du auf beiden Seiten getan hast, zum Beispiel „| − 3“."],
          beispiel: [["2x + 3 = 11", "| − 3"], ["2x = 8", "| : 2"], ["x = 4", ""]],
          tipps: ["Zuerst müssen die Kugeln bei den x-Blöcken weg.", "Wenn nur noch x-Blöcke auf einer Seite liegen: teilen."] },
        en: { titel: "Two steps: take away first, then split", kurz: "a·x + b = c",
          merk: ["First take away the balls next to the x-blocks. Then split.",
            "After each line, write down what you did to both sides, for example “| − 3”."],
          beispiel: [["2x + 3 = 11", "| − 3"], ["2x = 8", "| : 2"], ["x = 4", ""]],
          tipps: ["First the balls next to the x-blocks have to go.", "When only x-blocks are left on one side: split."] } },
      { id: "gl-5", rechts: true, gen: () => gBeide(false),
        de: { titel: "x auf beiden Seiten", kurz: "a·x + b = c·x + d",
          merk: ["Liegen auf beiden Seiten x-Blöcke, nimmst du zuerst auf beiden Seiten gleich viele x-Blöcke weg.",
            "Danach geht es weiter wie gewohnt: Kugeln wegnehmen, dann teilen."],
          beispiel: [["4x + 1 = 2x + 9", "| − 2x"], ["2x + 1 = 9", "| − 1"], ["2x = 8", "| : 2"], ["x = 4", ""]],
          tipps: ["Auf welcher Seite liegen weniger x-Blöcke? So viele kannst du auf beiden Seiten wegnehmen.", "Danach sind die Kugeln dran, ganz zum Schluss das Teilen."] },
        en: { titel: "x on both sides", kurz: "a·x + b = c·x + d",
          merk: ["If there are x-blocks on both sides, first take the same number of x-blocks away on both sides.",
            "Then carry on as usual: take balls away, then split."],
          beispiel: [["4x + 1 = 2x + 9", "| − 2x"], ["2x + 1 = 9", "| − 1"], ["2x = 8", "| : 2"], ["x = 4", ""]],
          tipps: ["Which side has fewer x-blocks? You can take that many away on both sides.", "Then it's the balls' turn, and splitting comes last."] } },
      { id: "gl-6", rechts: true, waage: "aus", gen: () => gBeide(true),
        de: { titel: "Äquivalenzumformungen ohne Waage", kurz: "Nur noch in Zeichen rechnen",
          merk: ["Jetzt rechnest du in der Schreibweise. Die Waage ist ausgeblendet, du kannst sie aber jederzeit als Hilfe einblenden.",
            "Erlaubt ist alles, was auf beiden Seiten gleich geschieht: dieselbe Zahl oder dasselbe x addieren oder subtrahieren, mit derselben Zahl (außer 0) multiplizieren oder durch sie dividieren."],
          beispiel: [["7x + 4 = 3x + 24", "| − 3x"], ["4x + 4 = 24", "| − 4"], ["4x = 20", "| : 4"], ["x = 5", ""]],
          tipps: ["Ordne: x-Terme auf eine Seite, Zahlen auf die andere.", "Teile am Ende durch die Zahl vor dem x."] },
        en: { titel: "Equivalence transformations without the scale", kurz: "Working with symbols only",
          merk: ["Now you work with symbols. The scale is hidden, but you can show it as a help at any time.",
            "Anything that happens equally on both sides is allowed: adding or subtracting the same number or the same x, multiplying or dividing by the same number (except 0)."],
          beispiel: [["7x + 4 = 3x + 24", "| − 3x"], ["4x + 4 = 24", "| − 4"], ["4x = 20", "| : 4"], ["x = 5", ""]],
          tipps: ["Sort things out: x terms on one side, numbers on the other.", "At the end, divide by the number in front of x."] } },
      { id: "gl-7", rechts: true, gen: gKlammer,
        de: { titel: "Klammern zuerst auflösen", kurz: "a·(x + b) = …",
          merk: ["Steht eine Klammer in der Gleichung, löst du sie zuerst auf: Jeder Summand in der Klammer wird mit dem Faktor davor malgenommen.",
            "Danach löst du die Gleichung wie gewohnt."],
          beispiel: [["3(x + 2) = x + 14", "Klammer auflösen"], ["3x + 6 = x + 14", "| − x"], ["2x + 6 = 14", "| − 6"], ["2x = 8", "| : 2"], ["x = 4", ""]],
          tipps: ["a(x + b) = a·x + a·b. Vergiss nicht, auch die Zahl in der Klammer malzunehmen.", "Nach dem Auflösen: x-Blöcke abgleichen, Kugeln wegnehmen, teilen."] },
        en: { titel: "Expand brackets first", kurz: "a·(x + b) = …",
          merk: ["If the equation has a bracket, expand it first: multiply every term inside the bracket by the factor in front.",
            "Then solve the equation as usual."],
          beispiel: [["3(x + 2) = x + 14", "expand"], ["3x + 6 = x + 14", "| − x"], ["2x + 6 = 14", "| − 6"], ["2x = 8", "| : 2"], ["x = 4", ""]],
          tipps: ["a(x + b) = a·x + a·b. Don't forget to multiply the number inside the bracket too.", "After expanding: even out the x-blocks, take balls away, split."] } },
      { id: "gl-8", rechts: true, anti: true, gen: () => (ja() ? gBruch() : gNegativ()),
        de: { titel: "Brüche und negative Zahlen", kurz: "Wenn die Waage an ihre Grenze kommt",
          merk: ["Nicht jede Gleichung hat eine natürliche Zahl als Lösung. Geht eine Teilung nicht auf, ist die Lösung ein Bruch – rechne dann ohne Waage weiter.",
            "Für negative Zahlen gibt es rote Antikugeln: Eine Kugel und eine Antikugel heben sich auf."],
          beispiel: [["3x + 2 = 7", "| − 2"], ["3x = 5", "| : 3"], ["x = 5/3", ""]],
          tipps: ["Die Lösung darf ein Bruch sein, zum Beispiel 5/3, oder negativ, zum Beispiel −2.", "Ist rechts weniger als links bei den Kugeln? Dann helfen Antikugeln."] },
        en: { titel: "Fractions and negative numbers", kurz: "When the scale reaches its limits",
          merk: ["Not every equation has a whole number as its solution. If a division doesn't work out evenly, the solution is a fraction – then carry on without the scale.",
            "For negative numbers there are red anti-balls: a ball and an anti-ball cancel each other out."],
          beispiel: [["3x + 2 = 7", "| − 2"], ["3x = 5", "| : 3"], ["x = 5/3", ""]],
          tipps: ["The solution may be a fraction, for example 5/3, or negative, for example −2.", "Are there fewer balls on the right than on the left? Then anti-balls help."] } },
      { id: "gl-9", rechts: true, sonder: true, gen: gSonder,
        de: { titel: "Keine Lösung oder unendlich viele", kurz: "Sonderfälle erkennen",
          merk: ["Fallen beim Umformen alle x weg, bleibt eine Aussage ohne x übrig.",
            "Ist sie falsch (etwa 3 = 5), hat die Gleichung keine Lösung. Ist sie wahr (etwa 6 = 6), ist jede Zahl eine Lösung."],
          beispiel: [["2x + 3 = 2x + 5", "| − 2x"], ["3 = 5", "falsch: keine Lösung"]],
          tipps: ["Nimm auf beiden Seiten gleich viele x-Blöcke weg. Was bleibt übrig?", "Bleibt nur eine Zahlengleichung übrig, entscheide: wahr oder falsch?"] },
        en: { titel: "No solution or infinitely many", kurz: "Spotting special cases",
          merk: ["If all the x's disappear while you transform, a statement without x is left.",
            "If it is false (like 3 = 5), the equation has no solution. If it is true (like 6 = 6), every number is a solution."],
          beispiel: [["2x + 3 = 2x + 5", "| − 2x"], ["3 = 5", "false: no solution"]],
          tipps: ["Take the same number of x-blocks away on both sides. What is left?", "If only an equation with numbers is left, decide: true or false?"] } },
      { id: "gl-10", rechts: true, gen: gSach,
        de: { titel: "Sachaufgaben mit Gleichungen", kurz: "Gleichung aufstellen und lösen",
          merk: ["Lies genau: Was ist gesucht? Das ist dein x.", "Übersetze den Text in eine Gleichung, löse sie und prüfe, ob das Ergebnis zum Text passt."],
          beispiel: [["Eine Zahl mal 3 plus 4 ergibt 19.", "x = die Zahl"], ["3x + 4 = 19", "| − 4"], ["3x = 15", "| : 3"], ["x = 5", "Probe: 3·5 + 4 = 19 ✓"]],
          tipps: ["Schreib den Text Stück für Stück in Zeichen: „mal 3“ wird 3x, „plus 4“ wird + 4.", "Bei „zusammen“ addierst du die beiden Teile."] },
        en: { titel: "Word problems with equations", kurz: "Set up an equation and solve it",
          merk: ["Read carefully: what are you looking for? That's your x.", "Turn the text into an equation, solve it and check that the result fits the text."],
          beispiel: [["A number times 3 plus 4 makes 19.", "x = the number"], ["3x + 4 = 19", "| − 4"], ["3x = 15", "| : 3"], ["x = 5", "check: 3·5 + 4 = 19 ✓"]],
          tipps: ["Write the text in symbols bit by bit: “times 3” becomes 3x, “plus 4” becomes + 4.", "“Together” means you add the two parts."] } },
      { id: "gl-test", test: true, ziel: 5, rechts: true, anti: true,
        gen: () => wahl([gZwei, () => gBeide(true), gKlammer, gBruch, gNegativ])(),
        de: { titel: "Abschlusstest Gleichungen", kurz: "Gemischte Aufgaben ohne Tipps",
          merk: ["Fünf gemischte Aufgaben aus dem ganzen Lernpfad. Tipps gibt es hier nicht – zeig, was du kannst!"],
          beispiel: [], tipps: [] },
        en: { titel: "Final test: equations", kurz: "Mixed tasks without tips",
          merk: ["Five mixed tasks from the whole learning path. There are no tips here – show what you can do!"],
          beispiel: [], tipps: [] } },
    ],
  },
  {
    id: "lgs",
    de: { titel: "Lineare Gleichungssysteme", unter: "Zwei Waagen, zwei Unbekannte" },
    en: { titel: "Systems of linear equations", unter: "Two scales, two unknowns" },
    stationen: [
      { id: "lgs-1", probieren: true, gen: lPaar,
        de: { titel: "Gleichungen mit zwei Variablen", kurz: "Lösungspaare finden",
          merk: ["Eine Gleichung wie x + y = 7 hat viele Lösungen. Jede Lösung ist ein Zahlenpaar, zum Beispiel x = 3 und y = 4.",
            "Finde ein Paar, das die Gleichung erfüllt. Mit den Reglern siehst du an der Waage, ob es passt."],
          beispiel: [["x + y = 7", "x = 3, y = 4: 3 + 4 = 7 ✓"], ["x + y = 7", "x = 0, y = 7 ✓"]],
          tipps: ["Wähl für x eine kleine Zahl und rechne aus, was y dann sein muss.", "Setz beide Zahlen ein: Kommt rechts das Richtige heraus?"] },
        en: { titel: "Equations with two variables", kurz: "Finding pairs of solutions",
          merk: ["An equation like x + y = 7 has many solutions. Each solution is a pair of numbers, for example x = 3 and y = 4.",
            "Find a pair that satisfies the equation. With the sliders you can see on the scale whether it fits."],
          beispiel: [["x + y = 7", "x = 3, y = 4: 3 + 4 = 7 ✓"], ["x + y = 7", "x = 0, y = 7 ✓"]],
          tipps: ["Choose a small number for x and work out what y has to be.", "Put both numbers in: do you get the right result?"] } },
      { id: "lgs-2", probieren: true, gen: lProbieren,
        de: { titel: "Was ist ein Gleichungssystem?", kurz: "Ein Paar für beide Waagen",
          merk: ["Ein lineares Gleichungssystem besteht aus zwei Gleichungen mit denselben Variablen. Gesucht ist das Zahlenpaar, das beide Gleichungen zugleich erfüllt.",
            "Probiere mit den Reglern: Erst wenn beide Waagen waagerecht stehen, hast du die Lösung."],
          beispiel: [["(I) x + y = 5   (II) 2x + y = 7", ""], ["x = 2, y = 3", "(I) 2 + 3 = 5 ✓  (II) 4 + 3 = 7 ✓"]],
          tipps: ["Suche zuerst Paare für Gleichung (I) und prüfe sie dann in (II).", "Beide Waagen müssen gleichzeitig waagerecht stehen."] },
        en: { titel: "What is a system of equations?", kurz: "One pair for both scales",
          merk: ["A system of linear equations is made of two equations with the same variables. You are looking for the pair of numbers that satisfies both equations at the same time.",
            "Try it with the sliders: only when both scales are level have you found the solution."],
          beispiel: [["(I) x + y = 5   (II) 2x + y = 7", ""], ["x = 2, y = 3", "(I) 2 + 3 = 5 ✓  (II) 4 + 3 = 7 ✓"]],
          tipps: ["First look for pairs for equation (I), then check them in (II).", "Both scales have to be level at the same time."] } },
      { id: "lgs-3", rechts: true, verfahren: "gleichsetzen", gen: lGleich,
        de: { titel: "Gleichsetzungsverfahren", kurz: "Zweimal dieselbe Variable allein",
          merk: ["Liegt auf beiden Waagen derselbe Block allein, wiegen die beiden anderen Seiten gleich viel. Du setzt sie gleich und erhältst eine Gleichung mit nur einer Variablen.",
            "Hast du x, setzt du es in eine der Gleichungen ein und berechnest y."],
          beispiel: [["(I) y = 2x + 1   (II) y = x + 4", "gleichsetzen"], ["2x + 1 = x + 4", "| − x | − 1"], ["x = 3", "in (II): y = 3 + 4 = 7"]],
          tipps: ["Tippe bei „verbinden mit“ auf „gleichsetzen“.", "Löse die neue Gleichung und setze das Ergebnis in eine Ausgangsgleichung ein."] },
        en: { titel: "Equating method", kurz: "The same variable on its own twice",
          merk: ["If the same block is on its own on both scales, the two other sides weigh the same. You set them equal and get an equation with only one variable.",
            "Once you have x, put it into one of the equations and work out y."],
          beispiel: [["(I) y = 2x + 1   (II) y = x + 4", "equate"], ["2x + 1 = x + 4", "| − x | − 1"], ["x = 3", "in (II): y = 3 + 4 = 7"]],
          tipps: ["Under “combine with”, tap “equate”.", "Solve the new equation and put the result into one of the original equations."] } },
      { id: "lgs-4", rechts: true, verfahren: "einsetzen", gen: lEinsetz,
        de: { titel: "Einsetzungsverfahren", kurz: "Eine Variable ersetzen",
          merk: ["Liegt auf einer Waage ein Block allein, darfst du ihn auf der anderen Waage durch das ersetzen, was gleich schwer ist.",
            "So verschwindet eine Variable. Die neue Gleichung löst du wie gewohnt."],
          beispiel: [["(I) y = x + 2   (II) x + y = 10", "(I) in (II) einsetzen"], ["x + x + 2 = 10", "zusammenfassen"], ["2x + 2 = 10", "| − 2 | : 2"], ["x = 4", "in (I): y = 6"]],
          tipps: ["Welche Waage trägt einen einzelnen Block? Die setzt du in die andere ein.", "Tippe auf „(…) in (…) einsetzen“."] },
        en: { titel: "Substitution method", kurz: "Replacing a variable",
          merk: ["If a block is on its own on one scale, you may replace it on the other scale with whatever weighs the same.",
            "That makes one variable disappear. Solve the new equation as usual."],
          beispiel: [["(I) y = x + 2   (II) x + y = 10", "substitute (I) into (II)"], ["x + x + 2 = 10", "simplify"], ["2x + 2 = 10", "| − 2 | : 2"], ["x = 4", "in (I): y = 6"]],
          tipps: ["Which scale has a single block on its own? Substitute that one into the other.", "Tap “substitute (…) into (…)”."] } },
      { id: "lgs-5", rechts: true, verfahren: "addieren", gen: lAddier,
        de: { titel: "Additionsverfahren", kurz: "Waagen zusammenschütten",
          merk: ["Du darfst den Inhalt einer Waage auf die passenden Schalen der anderen schütten oder von ihnen wegnehmen – links und rechts kommt jeweils Gleiches dazu.",
            "Ziel: Eine Variable fällt weg."],
          beispiel: [["(I) 3x + y = 11   (II) x + y = 5", "(I) − (II)"], ["2x = 6", "| : 2"], ["x = 3", "in (II): y = 2"]],
          tipps: ["Bei welcher Variablen stehen in beiden Gleichungen gleich viele Blöcke?", "Wähle die Waage mit mehr Blöcken aus und nimm die andere ab: „(…) − (…)“."] },
        en: { titel: "Elimination method", kurz: "Combining the scales",
          merk: ["You may pour the contents of one scale onto the matching pans of the other, or take them away – the left and right each get the same.",
            "Goal: one variable disappears."],
          beispiel: [["(I) 3x + y = 11   (II) x + y = 5", "(I) − (II)"], ["2x = 6", "| : 2"], ["x = 3", "in (II): y = 2"]],
          tipps: ["For which variable do both equations have the same number of blocks?", "Select the scale with more blocks and take the other one away: “(…) − (…)”."] } },
      { id: "lgs-6", rechts: true, gen: () => wahl([lGleich, lEinsetz, lAddier])(),
        de: { titel: "Welches Verfahren passt?", kurz: "Selbst entscheiden",
          merk: ["Steht eine Variable schon allein: Einsetzen. Steht sie zweimal allein: Gleichsetzen. Haben beide Gleichungen gleich viele x oder y: Addieren bzw. Subtrahieren.",
            "Jedes Verfahren führt zum Ziel – manche sind nur kürzer."],
          beispiel: [], tipps: ["Schau dir beide Gleichungen genau an: Steht irgendwo ein Block allein?", "Gleiche Anzahl Blöcke in beiden Gleichungen? Dann lohnt sich das Additionsverfahren."] },
        en: { titel: "Which method fits?", kurz: "Decide for yourself",
          merk: ["If a variable is already on its own: substitute. If it's on its own twice: equate. If both equations have the same number of x or y: add or subtract.",
            "Every method gets you there – some are just shorter."],
          beispiel: [], tipps: ["Look closely at both equations: is there a block on its own anywhere?", "Same number of blocks in both equations? Then the elimination method is worth it."] } },
      { id: "lgs-7", rechts: true, sonder: true, gen: lSonder,
        de: { titel: "Keine Lösung oder unendlich viele", kurz: "Sonderfälle bei Systemen",
          merk: ["Fallen beim Umformen beide Variablen weg, bleibt eine Aussage ohne Variable.",
            "Ist sie falsch, hat das System keine Lösung. Ist sie wahr, gibt es unendlich viele Lösungspaare."],
          beispiel: [["(I) x + y = 4   (II) x + y = 6", "(II) − (I)"], ["0 = 2", "falsch: keine Lösung"]],
          tipps: ["Vergleiche die linken Seiten der beiden Gleichungen. Sind sie gleich oder Vielfache voneinander?", "Bleibt nach dem Umformen 0 = 0 oder 0 = eine andere Zahl?"] },
        en: { titel: "No solution or infinitely many", kurz: "Special cases in systems",
          merk: ["If both variables disappear while you transform, a statement without a variable is left.",
            "If it is false, the system has no solution. If it is true, there are infinitely many pairs of solutions."],
          beispiel: [["(I) x + y = 4   (II) x + y = 6", "(II) − (I)"], ["0 = 2", "false: no solution"]],
          tipps: ["Compare the left sides of the two equations. Are they equal or multiples of each other?", "After transforming, are you left with 0 = 0 or 0 = some other number?"] } },
      { id: "lgs-8", rechts: true, gen: lSach,
        de: { titel: "Sachaufgaben mit zwei Unbekannten", kurz: "Zwei Gleichungen aufstellen",
          merk: ["Lege fest, wofür x und y stehen. Jede Information im Text wird zu einer Gleichung.", "Löse das System und prüfe, ob die Zahlen zum Text passen."],
          beispiel: [["Hühner (x) und Kaninchen (y): 10 Tiere, 28 Beine", ""], ["(I) x + y = 10   (II) 2x + 4y = 28", ""], ["x = 6, y = 4", "Probe: 6 + 4 = 10, 12 + 16 = 28 ✓"]],
          tipps: ["Jeder Satz mit einer Zahl liefert eine Gleichung.", "„zusammen“ heißt addieren; „um … größer“ heißt: die eine ist die andere plus …"] },
        en: { titel: "Word problems with two unknowns", kurz: "Setting up two equations",
          merk: ["Decide what x and y stand for. Each piece of information in the text becomes an equation.", "Solve the system and check that the numbers fit the text."],
          beispiel: [["Chickens (x) and rabbits (y): 10 animals, 28 legs", ""], ["(I) x + y = 10   (II) 2x + 4y = 28", ""], ["x = 6, y = 4", "check: 6 + 4 = 10, 12 + 16 = 28 ✓"]],
          tipps: ["Every sentence with a number gives you an equation.", "“Together” means add; “… more than” means: one is the other plus …"] } },
      { id: "lgs-test", test: true, ziel: 5, rechts: true,
        gen: () => wahl([lGleich, lEinsetz, lAddier])(),
        de: { titel: "Abschlusstest Gleichungssysteme", kurz: "Gemischte Aufgaben ohne Tipps",
          merk: ["Fünf gemischte Gleichungssysteme. Das Verfahren wählst du selbst, Tipps gibt es keine."],
          beispiel: [], tipps: [] },
        en: { titel: "Final test: systems of equations", kurz: "Mixed tasks without tips",
          merk: ["Five mixed systems of equations. You choose the method yourself, and there are no tips."],
          beispiel: [], tipps: [] } },
    ],
  },
];
PFADE.forEach((p) => {
  zweisprachig(p);
  p.stationen.forEach((s, i) => { zweisprachig(s); s.pfad = p.id; s.index = i; if (!s.ziel) s.ziel = ZIEL; });
});
const STATIONEN = Object.fromEntries(PFADE.flatMap((p) => p.stationen).map((s) => [s.id, s]));
const pfadVon = (id) => PFADE.find((p) => p.id === (STATIONEN[id] || {}).pfad);

/* ---------- Vorstufen: Klammer auflösen, Gleichung aufstellen ---------- */
const gleichPan = (p, q) => ["x", "y", "k"].every((k) => fEq(p[k], q[k]));

function pruefeVorstufe(auf, eingaben) {
  try {
  const v = auf.vorstufe;
  const texte = (Array.isArray(eingaben) ? eingaben : [eingaben]).map((t) => String(t || "").trim());
  if (texte.length !== (v.anzahl || 1) || texte.some((t) => !t)) return { ok: false, text: v.anzahl === 2 ? tr("Trag beide Gleichungen ein.", "Enter both equations.") : tr("Trag zuerst eine Gleichung ein.", "Enter an equation first.") };
  let gl;
  try { gl = texte.map(parseEquation); }
  catch (e) { return { ok: false, text: tr(`Das kann ich nicht lesen: ${e.message || e}`, `I can’t read that: ${e.message || e}`) }; }

  if (v.typ === "klammer") {
    if (/[()]/.test(texte[0])) return { ok: false, text: tr("Da steht noch eine Klammer. Multipliziere den Faktor mit jedem Summanden in der Klammer.", "There’s still a bracket. Multiply the factor by every term inside the bracket.") };
    const soll = auf.gl[0];
    if (gleichPan(gl[0].L, soll.L) && gleichPan(gl[0].R, soll.R)) return { ok: true, text: tr("Richtig aufgelöst! Jetzt liegt die Gleichung auf der Waage.", "Expanded correctly! Now the equation is on the scale."), gl: auf.gl };
    const l = loese(gl);
    if (l.art === "eine" && auf.loesung.art === "eine" && fEq(l.x, auf.loesung.x)) {
      return { ok: false, text: tr("Deine Gleichung hat zwar dieselbe Lösung, du hast aber schon weitergerechnet. Löse nur die Klammer auf und lass den Rest stehen.", "Your equation has the same solution, but you’ve already gone further. Only expand the bracket and leave the rest as it is.") };
    }
    return { ok: false, text: tr("Das stimmt noch nicht. Hast du jeden Summanden in der Klammer mit dem Faktor davor malgenommen?", "Not quite yet. Did you multiply every term inside the bracket by the factor in front?") };
  }

  /* Sachaufgabe: jede Gleichung muss zur Situation passen (von der gesuchten
     Lösung erfüllt werden), und zusammen müssen sie genau diese Lösung liefern. */
  const soll = auf.loesung;
  const nutztY = gl.some((g) => !fZero(g.L.y) || !fZero(g.R.y));
  if (v.anzahl === 1 && nutztY) return { ok: false, text: tr("Hier reicht eine Variable: Nenne die gesuchte Größe x.", "One variable is enough here: call the unknown quantity x.") };
  if (v.anzahl === 2 && !nutztY) return { ok: false, text: tr("Es gibt zwei gesuchte Größen: Verwende x und y, wie oben festgelegt.", "There are two unknown quantities: use x and y as defined above.") };
  const yWert = soll.y || F(0);
  const falsch = gl.findIndex((g) => !fEq(wert(g.L, soll.x, yWert), wert(g.R, soll.x, yWert)));
  if (falsch >= 0) {
    return { ok: false, text: v.anzahl === 2
      ? tr(`Gleichung (${falsch === 0 ? "I" : "II"}) passt noch nicht zum Text. Lies den passenden Satz noch einmal genau.`, `Equation (${falsch === 0 ? "I" : "II"}) doesn’t fit the text yet. Read the matching sentence again carefully.`)
      : tr("Deine Gleichung passt noch nicht zum Text. Lies Satz für Satz und übersetze in Zeichen.", "Your equation doesn’t fit the text yet. Read it sentence by sentence and turn it into symbols.") };
  }
  const l = loese(gl);
  if (l.art !== "eine") {
    return { ok: false, text: v.anzahl === 2
      ? tr("Beide Gleichungen sagen dasselbe. Jede Information im Text gehört in eine eigene Gleichung.", "Both equations say the same thing. Each piece of information in the text belongs in its own equation.")
      : tr("In deiner Gleichung fällt x weg. Kommt die gesuchte Größe wirklich vor?", "In your equation, x cancels out. Does the unknown quantity really appear?") };
  }
  /* Passt die eigene Gleichung auf die Waage, wird sie verwendet – sonst die
     gleichwertige aus der Aufgabe. */
  return { ok: true, text: tr("Die Gleichung passt zum Text. Jetzt löse sie!", "The equation fits the text. Now solve it!"), gl: gl.every((g) => representable(g.L, g.R)) ? gl : auf.gl };
  } catch (e) { if (!(e instanceof RangeError)) throw e; return { ok: false, text: e.message }; }
}

/* ---------- Bewertung ---------- */
const NAMEN = {
  get einsetzen() { return tr("Einsetzungsverfahren", "substitution method"); },
  get gleichsetzen() { return tr("Gleichsetzungsverfahren", "equating method"); },
  get addieren() { return tr("Additionsverfahren", "elimination method"); },
};
const KNOPF = {
  get einsetzen() { return tr("„(…) in (…) einsetzen“", "“substitute (…) into (…)”"); },
  get gleichsetzen() { return tr("„gleichsetzen“", "“equate”"); },
  get addieren() { return tr("„(…) + (…)“ oder „(…) − (…)“", "“(…) + (…)” or “(…) − (…)”"); },
};

/* antwort: { x, y } als Text oder { art: "keine" | "alle" }; verwendet: Set der benutzten Verfahren */
function bewerte(auf, antwort, station = {}, verwendet = new Set()) {
  try {
  const l = auf.loesung;
  if (auf.art === "paar") {
    const x = zahl(antwort.x), y = zahl(antwort.y);
    if (x === null || y === null) return { ok: false, leer: true, text: tr("Trag für x und für y eine Zahl ein.", "Enter a number for x and for y.") };
    if (x === undefined || y === undefined) return { ok: false, leer: true, text: tr("Das kann ich nicht als Zahl lesen. Erlaubt sind zum Beispiel 3, −2, 1,5 oder 3/2.", "I can’t read that as a number. You can use, for example, 3, −2, 1.5 or 3/2.") };
    const g = auf.gl[0];
    return fEq(wert(g.L, x, y), wert(g.R, x, y))
      ? { ok: true, text: tr(`Richtig: Mit x = ${fStr(x)} und y = ${fStr(y)} ist die Gleichung erfüllt.`, `Correct: x = ${fStr(x)} and y = ${fStr(y)} satisfy the equation.`) }
      : { ok: false, text: tr(`Setz ein: Links kommt ${fStr(wert(g.L, x, y))} heraus, rechts ${fStr(wert(g.R, x, y))}. Das ist nicht gleich.`, `Put them in: the left side gives ${fStr(wert(g.L, x, y))}, the right side ${fStr(wert(g.R, x, y))}. That’s not equal.`) };
  }

  if (antwort.art) {
    if (antwort.art === l.art) return { ok: true, text: l.art === "keine" ? tr("Richtig: Es bleibt eine falsche Aussage – keine Lösung.", "Correct: a false statement is left – no solution.") : tr("Richtig: Es bleibt eine wahre Aussage – unendlich viele Lösungen.", "Correct: a true statement is left – infinitely many solutions.") };
    if (l.art === "eine") return { ok: false, text: tr("Hier gibt es genau eine Lösung. Forme weiter um, bis eine Variable allein steht.", "There is exactly one solution here. Keep transforming until a variable is on its own.") };
    return { ok: false, text: tr("Schau noch einmal auf die Aussage, die am Ende übrig bleibt: Ist sie wahr oder falsch?", "Look again at the statement that is left at the end: is it true or false?") };
  }

  const x = zahl(antwort.x), y = auf.art === "lgs" ? zahl(antwort.y) : F(0);
  if (x === null || y === null) return { ok: false, leer: true, text: auf.art === "lgs" ? tr("Trag deine Lösung für x und y ein.", "Enter your solution for x and y.") : tr("Trag deine Lösung für x ein.", "Enter your solution for x.") };
  if (x === undefined || y === undefined) return { ok: false, leer: true, text: tr("Das kann ich nicht als Zahl lesen. Erlaubt sind zum Beispiel 3, −2, 1,5 oder 3/2.", "I can’t read that as a number. You can use, for example, 3, −2, 1.5 or 3/2.") };
  if (l.art !== "eine") {
    return { ok: false, text: station.sonder
      ? tr("Setz deine Zahl in die Gleichung ein. Fallen beim Umformen alle Variablen weg? Dann wähle unten „keine Lösung“ oder „unendlich viele“.", "Put your number into the equation. Do all the variables disappear when you transform? Then choose “no solution” or “infinitely many” below.")
      : tr("Diese Aufgabe hat keine eindeutige Lösung.", "This task doesn’t have a unique solution.") };
  }

  const okX = fEq(x, l.x), okY = auf.art !== "lgs" || fEq(y, l.y);
  if (!(okX && okY)) {
    if (auf.art === "lgs") {
      if (okX) return { ok: false, text: tr("x stimmt! Setz x in eine der beiden Gleichungen ein und berechne y daraus.", "x is right! Put x into one of the two equations and work out y.") };
      if (okY) return { ok: false, text: tr("y stimmt! Setz y in eine der beiden Gleichungen ein und berechne x daraus.", "y is right! Put y into one of the two equations and work out x.") };
      return { ok: false, text: tr("Das Paar erfüllt noch nicht beide Gleichungen. Mach die Probe in (I) und in (II).", "The pair doesn’t satisfy both equations yet. Check it in (I) and in (II).") };
    }
    if (fEq(x, F(-l.x.n, l.x.d)) && !fZero(l.x)) return { ok: false, text: tr("Fast: Prüfe das Vorzeichen. Setz deine Zahl ein und rechne beide Seiten aus.", "Almost: check the sign. Put your number in and work out both sides.") };
    if (!fZero(x) && fEq(fDiv(F(1), x), l.x)) return { ok: false, text: tr("Prüfe die letzte Division: Was wird durch was geteilt?", "Check the last division: what is divided by what?") };
    const g = auf.gl[0];
    return { ok: false, text: tr(`Probe mit x = ${fStr(x)}: Links kommt ${fStr(wert(g.L, x, F(0)))} heraus, rechts ${fStr(wert(g.R, x, F(0)))}. Das stimmt noch nicht.`, `Check with x = ${fStr(x)}: the left side gives ${fStr(wert(g.L, x, F(0)))}, the right side ${fStr(wert(g.R, x, F(0)))}. That’s not right yet.`) };
  }
  if (station.verfahren && !verwendet.has(station.verfahren)) {
    return { ok: false, richtigOhneVerfahren: true, text: tr(`Die Lösung stimmt! In dieser Station geht es aber um das ${NAMEN[station.verfahren]}. Nutze ${KNOPF[station.verfahren]} an den Waagen, dann zählt die Aufgabe.`, `The solution is right! But this station is about the ${NAMEN[station.verfahren]}. Use ${KNOPF[station.verfahren]} on the scales, then the task counts.`) };
  }
  return { ok: true, text: auf.art === "lgs" ? tr(`Richtig: x = ${fStr(l.x)} und y = ${fStr(l.y)}.`, `Correct: x = ${fStr(l.x)} and y = ${fStr(l.y)}.`) : tr(`Richtig: x = ${fStr(l.x)}.`, `Correct: x = ${fStr(l.x)}.`) };
  } catch (e) { if (!(e instanceof RangeError)) throw e; return { ok: false, text: e.message }; }
}

function loesungsText(auf) {
  const l = auf.loesung;
  if (auf.art === "paar") {
    const g = auf.gl[0], a = g.L.x, b = g.L.y, c = g.R.k;
    return tr(`zum Beispiel x = 0 und y = ${fStr(fDiv(c, b))}${fZero(a) ? "" : `, oder y = 0 und x = ${fStr(fDiv(c, a))}`}`, `for example x = 0 and y = ${fStr(fDiv(c, b))}${fZero(a) ? "" : `, or y = 0 and x = ${fStr(fDiv(c, a))}`}`);
  }
  if (l.art === "keine") return tr("keine Lösung", "no solution");
  if (l.art === "alle") return auf.art === "lgs" ? tr("unendlich viele Lösungspaare", "infinitely many pairs of solutions") : tr("jede Zahl ist eine Lösung", "every number is a solution");
  return auf.art === "lgs" ? `x = ${fStr(l.x)}, y = ${fStr(l.y)}` : `x = ${fStr(l.x)}`;
}

export { PFADE, STATIONEN, pfadVon, zahl, loese, bewerte, pruefeVorstufe, loesungsText, NAMEN };
