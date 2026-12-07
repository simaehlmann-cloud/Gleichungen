/* Exakte Bruchrechnung und Termdarstellung */
import { tr } from "./i18n.js";

// Intern mit BigInt rechnen, erst den vollständig gekürzten Bruch zurückwandeln.
// Die öffentliche Darstellung bleibt {n: number, d: number} und damit URL-kompatibel.
const zuGross = () => new RangeError(tr("Die Zahlen sind für diese Rechnung zu groß oder zu genau.", "The numbers are too large or too precise for this calculation."));
const big = n => { if (!Number.isSafeInteger(n)) throw zuGross(); return BigInt(n); };
const absBig = n => n < 0n ? -n : n;
const gcdBig = (a, b) => { a = absBig(a); b = absBig(b); while (b) [a, b] = [b, a % b]; return a || 1n; };
const safe = n => { if (absBig(n) > BigInt(Number.MAX_SAFE_INTEGER)) throw zuGross(); return Number(n); };
const reduce = (n, d) => {
  if (d === 0n) throw new RangeError(tr("Division durch null.", "Division by zero."));
  if (d < 0n) { n = -n; d = -d; }
  const k = gcdBig(n, d); return { n: safe(n / k), d: safe(d / k) };
};
const gcd = (a, b) => safe(gcdBig(big(a), big(b)));
const lcm = (a, b) => { const x = big(a), y = big(b); return safe(absBig(x / gcdBig(x, y) * y)); };
const F = (n, d = 1) => reduce(big(n), big(d));
const fAdd = (a, b) => reduce(big(a.n) * big(b.d) + big(b.n) * big(a.d), big(a.d) * big(b.d));
const fSub = (a, b) => reduce(big(a.n) * big(b.d) - big(b.n) * big(a.d), big(a.d) * big(b.d));
const fMul = (a, b) => reduce(big(a.n) * big(b.n), big(a.d) * big(b.d));
const fDiv = (a, b) => reduce(big(a.n) * big(b.d), big(a.d) * big(b.n));
const fEq = (a, b) => big(a.n) * big(b.d) === big(b.n) * big(a.d);
const fVal = (a) => a.n / a.d;
const fZero = (a) => a.n === 0;
const fAbs = (a) => F(Math.abs(a.n), a.d);
const fStr = (a) => (a.d === 1 ? String(a.n) : `${a.n}/${a.d}`);
const isInt = (a) => a.d === 1;

/* ================= Terme ================= */
const KIND = ["k", "x", "y"];
const P = (x = 0, y = 0, k = 0) => ({ x: F(x), y: F(y), k: F(k) });
const panAdd = (p, q) => ({ x: fAdd(p.x, q.x), y: fAdd(p.y, q.y), k: fAdd(p.k, q.k) });
const panScale = (p, f) => ({ x: fMul(p.x, f), y: fMul(p.y, f), k: fMul(p.k, f) });
const panVal = (p, xv, yv) => fVal(p.x) * xv + fVal(p.y) * yv + fVal(p.k);
const panEmpty = (p) => KIND.every((k) => fZero(p[k]));
const SYM = { x: "x", y: "y" };

function termParts(p, sym = SYM) {
  const parts = [];
  const push = (c, kind, s) => {
    if (fZero(c)) return;
    const a = fStr(fAbs(c));
    parts.push({ kind, neg: c.n < 0, s: s ? (a === "1" ? s : a + s) : a });
  };
  push(p.x, "x", sym.x); push(p.y, "y", sym.y); push(p.k, "k", "");
  return parts;
}
function termStr(p, sym = SYM) {
  const parts = termParts(p, sym);
  if (!parts.length) return "0";
  return parts.map((t, i) => (i === 0 ? (t.neg ? "−" : "") + t.s : (t.neg ? " − " : " + ") + t.s)).join("");
}
const eqOf = (L, R, sym = SYM) => `${termStr(L, sym)} = ${termStr(R, sym)}`;

function noteStr(n, sym = SYM) {
  if (!n) return "";
  if (n.text) return n.text;
  const s = n.kind === "k" ? "" : sym[n.kind];
  if (n.op === "add") { const a = Math.abs(n.n); return `${n.n < 0 ? "−" : "+"} ${a === 1 && s ? s : a + s}`; }
  const frei = n.frei ? tr(" (ohne Waage)", " (without scale)") : "";
  if (n.op === "mul") return `· ${n.n}${frei}`;
  if (n.op === "div") return `: ${n.n}${frei}`;
  if (n.op === "addm") {
    return ["x", "y", "k"].filter((k) => n.d[k]).map((k) => {
      const a = Math.abs(n.d[k]), s2 = k === "k" ? "" : sym[k];
      return `${n.d[k] < 0 ? "−" : "+"} ${a === 1 && s2 ? s2 : a + s2}`;
    }).join(" ");
  }
  if (n.op === "swap") return tr("Seiten tauschen", "swap sides");
  if (n.op === "one") return n.side === "L" ? tr("nur links verändert", "left side only") : tr("nur rechts verändert", "right side only");
  return "";
}

export { gcd, lcm, F, fEq, fAdd, fSub, fMul, fDiv, fVal, fZero, fAbs, fStr, isInt,
  KIND, P, panAdd, panScale, panVal, panEmpty, SYM, termParts, termStr, eqOf, noteStr };
