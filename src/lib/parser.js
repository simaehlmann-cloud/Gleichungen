import { F, fZero, fDiv, panAdd, panScale, P } from "./fraction.js";
import { tr } from "./i18n.js";

function numFrac(s) {
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) throw new Error(tr("Ungültige Zahl.", "Invalid number."));
  const [a, b = ""] = s.split(".");
  const nachkomma = b.replace(/0+$/, "");
  const n = Number((a || "0") + nachkomma), d = 10 ** nachkomma.length;
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new RangeError(tr("Die Zahl ist zu groß oder zu genau.", "The number is too large or too precise."));
  return F(n, d);
}
function tokenize(src) {
  const normalized = src.replace(/[−–—]/g, "-").replace(/[·×]/g, "*").replace(/:/g, "/").replace(/,/g, ".");
  if (/[\d.]\s+[\d.]/.test(normalized)) throw new Error(tr("Zwischen Ziffern gehört ein Rechenzeichen.", "A mathematical operator is missing between digits."));
  const s = normalized.replace(/\s+/g, "");
  const t = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; t.push({ t: "num", v: s.slice(i, j) }); i = j; }
    else if (/[xyXY?]/.test(c)) { t.push({ t: "var", v: c === "?" ? "x" : c.toLowerCase() }); i++; }
    else if ("+-*/()".includes(c)) { t.push({ t: c }); i++; }
    else throw new Error(tr(`Das Zeichen „${c}" kenne ich nicht.`, `I don't know the character “${c}”.`));
  }
  return t;
}
const linConst = (p) => fZero(p.x) && fZero(p.y);
const linMul = (a, b) => {
  if (linConst(a)) return panScale(b, a.k);
  if (linConst(b)) return panScale(a, b.k);
  throw new Error(tr("Nur lineare Gleichungen: x·x oder x·y geht nicht.", "Linear equations only: x·x or x·y isn't possible."));
};
const linDiv = (a, b) => {
  if (!linConst(b) || fZero(b.k)) throw new Error(tr("Teilen geht nur durch eine Zahl außer null.", "You can only divide by a number other than zero."));
  return panScale(a, fDiv(F(1), b.k));
};
function parseExpr(tk, st) {
  let v = parseTerm(tk, st);
  while (st.i < tk.length && (tk[st.i].t === "+" || tk[st.i].t === "-")) {
    const op = tk[st.i++].t, r = parseTerm(tk, st);
    v = op === "+" ? panAdd(v, r) : panAdd(v, panScale(r, F(-1)));
  }
  return v;
}
function parseTerm(tk, st) {
  let v = parseFactor(tk, st);
  while (st.i < tk.length) {
    const c = tk[st.i];
    if (c.t === "*" || c.t === "/") { st.i++; const r = parseFactor(tk, st); v = c.t === "*" ? linMul(v, r) : linDiv(v, r); }
    else if (c.t === "num" || c.t === "var" || c.t === "(") v = linMul(v, parseFactor(tk, st));
    else break;
  }
  return v;
}
function parseFactor(tk, st) {
  if (st.i >= tk.length) throw new Error(tr("Die Gleichung hört mitten im Term auf.", "The equation stops in the middle of a term."));
  const c = tk[st.i];
  if (c.t === "-") { st.i++; return panScale(parseFactor(tk, st), F(-1)); }
  if (c.t === "+") { st.i++; return parseFactor(tk, st); }
  if (c.t === "num") { st.i++; return { x: F(0), y: F(0), k: numFrac(c.v) }; }
  if (c.t === "var") { st.i++; return c.v === "x" ? P(1, 0, 0) : P(0, 1, 0); }
  if (c.t === "(") { st.i++; const v = parseExpr(tk, st); if (!tk[st.i] || tk[st.i].t !== ")") throw new Error(tr("Da fehlt eine schließende Klammer.", "A closing bracket is missing.")); st.i++; return v; }
  throw new Error(tr("Unerwartetes Zeichen in der Gleichung.", "Unexpected character in the equation."));
}
function parseEquation(str) {
  if (String(str).length > 2048) throw new RangeError(tr("Die Gleichung ist zu lang.", "The equation is too long."));
  const parts = String(str).split("=");
  if (parts.length !== 2) throw new Error(tr("Die Eingabe braucht genau ein Gleichheitszeichen.", "The input needs exactly one equals sign."));
  if (!parts[0].trim() || !parts[1].trim()) throw new Error(tr("Auf beiden Seiten muss ein Term stehen.", "There must be a term on both sides."));
  const side = (s) => { const tk = tokenize(s), st = { i: 0 }; const v = parseExpr(tk, st); if (st.i < tk.length) throw new Error(tr("Der Term lässt sich nicht ganz lesen.", "The term can't be read completely.")); return v; };
  return { L: side(parts[0]), R: side(parts[1]) };
}

export { parseEquation, tokenize };
