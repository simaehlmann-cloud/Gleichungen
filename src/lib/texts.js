import { fZero, fVal, isInt } from "./fraction.js";
import { tr, zweisprachig } from "./i18n.js";

/* Rückmeldungen in zwei Tonlagen: fragend lädt zum Nachdenken ein,
   direkt sagt, was zu tun ist. Jeder Eintrag ist eine Funktion, damit der
   Text erst beim Anzeigen in der aktuellen Sprache entsteht. */
const MELDUNGEN = {
  "zu-viel": {
    frage: () => tr("Zähl auf beiden Schalen nach: Wo liegen weniger Teile? Mehr, als dort liegt, lässt sich nicht auf beiden Seiten zugleich wegnehmen. Was könntest du stattdessen tun?",
      "Count the pieces on both pans: where are there fewer? You can't take away more than that from both sides at once. What could you do instead?"),
    direkt: () => tr("So viele Teile liegen nicht auf beiden Waagschalen. Nimm weniger – oder schalte die Antikugeln ein.",
      "There aren't that many pieces on both pans. Take away fewer – or switch on anti-balls."),
  },
  "leer-seite": {
    frage: () => tr("Auf dieser Schale liegt nichts mehr davon. Was liegt denn noch da, das du wegnehmen könntest?",
      "There are none of those left on this pan. What else is there that you could take away?"),
    direkt: () => tr("Dort liegt nichts mehr, was du wegnehmen könntest.", "There's nothing left there to take away."),
  },
  einseitig: {
    frage: () => tr("Die Waage ist gekippt – aus der Gleichung ist eine Ungleichung geworden. Was musst du auf der anderen Seite tun, damit sie wieder im Gleichgewicht ist?",
      "The scale has tipped – the equation has become an inequality. What do you need to do on the other side to balance it again?"),
    direkt: () => tr("Nur eine Seite verändert: Die Waage kippt, aus der Gleichung wird eine Ungleichung. Nimm auf der anderen Seite dasselbe weg (oder leg dasselbe dazu).",
      "Only one side changed: the scale tips and the equation becomes an inequality. Take the same away on the other side (or add the same)."),
  },
  "einseitig-ungleich": {
    frage: () => tr("Die Waage ist wieder waagerecht – aber hast du links und rechts dasselbe weggenommen? Vergleiche die beiden Schalen mit vorher.",
      "The scale is level again – but did you take the same away on the left and on the right? Compare both pans with how they were before."),
    direkt: () => tr("Waagerecht, aber links und rechts wurde Verschiedenes verändert. Das ist keine Äquivalenzumformung – geh mit „zurück“ einen Schritt zurück.",
      "Level, but different things changed on the left and right. That's not an equivalence transformation – use “undo” to go back a step."),
  },
  "erst-ausgleichen": {
    frage: () => tr("Die Waage ist gerade gekippt. Was müsstest du zuerst tun, bevor du weiter umformst?",
      "The scale is tipped right now. What do you need to do first before you carry on?"),
    direkt: () => tr("Bring die Waage zuerst wieder ins Gleichgewicht – oder nimm den letzten Zug mit „zurück“ zurück.",
      "Balance the scale first – or take back the last move with “undo”."),
  },
  hinueber: {
    frage: () => tr("Überleg kurz: Wird die linke Schale leichter, wenn das Teil nach rechts wandert? Und was passiert mit der rechten? Was müsstest du tun, damit beide gleich viel verlieren?",
      "Think for a moment: does the left pan get lighter when the piece moves to the right? And what happens to the right pan? What would you have to do so that both lose the same amount?"),
    direkt: () => tr("Ein Teil auf die andere Waagschale zu legen verändert das Gleichgewicht. Nimm es stattdessen auf beiden Seiten weg.",
      "Moving a piece to the other pan changes the balance. Take it away on both sides instead."),
  },
  umtragen: {
    frage: () => tr("Die beiden Waagen wissen nichts voneinander. Woher könnte die eine erfahren, wie schwer ein Block der anderen ist?",
      "The two scales know nothing about each other. How could one of them find out how heavy a block on the other one is?"),
    direkt: () => tr("Teile lassen sich nicht von einer Waage zur anderen tragen. Dafür gibt es Einsetzen und Gleichsetzen.",
      "Pieces can't be carried from one scale to the other. That's what substituting and equating are for."),
  },
  "teilt-nicht": {
    frage: (a) => tr(`Probier es im Kopf: Lässt sich jede Schale in ${a.n} gleich große Haufen zerlegen? Welche Zahl ginge auf?`,
      `Try it in your head: can each pan be split into ${a.n} equal piles? Which number would work?`),
    direkt: (a) => tr(`Die Waagschalen lassen sich nicht in ${a.n} gleich große Haufen zerlegen. Probiere einen anderen Teiler.`,
      `The pans can't be split into ${a.n} equal piles. Try a different divisor.`),
  },
  einsetzen: {
    frage: (a) => tr(`Was verrät dir Waage (${a.label}) über einen einzelnen Block? Solange dort nicht genau ein Block allein liegt, weißt du es noch nicht.`,
      `What does scale (${a.label}) tell you about a single block? As long as there isn't exactly one block on its own there, you don't know yet.`),
    direkt: (a) => tr(`Zum Einsetzen muss auf Waage (${a.label}) ein einzelner Block allein auf einer Waagschale liegen.`,
      `To substitute, scale (${a.label}) needs a single block on its own on one pan.`),
  },
  gleichsetzen: {
    frage: () => tr("Was müsste auf beiden Waagen allein liegen, damit du die anderen beiden Schalen gleichsetzen darfst?",
      "What would have to be on its own on both scales so that you're allowed to set the other two pans equal?"),
    direkt: () => tr("Zum Gleichsetzen muss auf beiden Waagen derselbe einzelne Block allein liegen.",
      "To equate, the same single block must be on its own on both scales."),
  },
  "loesung-falsch": {
    frage: () => tr("Setz deinen Wert einmal für die Blöcke ein: Wiegen beide Seiten dann gleich viel? Mit dem Regler kannst du es sehen.",
      "Put your value in for the blocks: do both sides weigh the same then? You can see it with the slider."),
    direkt: () => tr("Das stimmt noch nicht. Stell die Blockgewichte mit dem Regler ein und schau, wann die Waage waagerecht steht.",
      "Not quite yet. Set the block weights with the slider and watch when the scale is level."),
  },
  "nicht-darstellbar": {
    frage: () => tr("Kannst du weniger als keine Kugel auf eine Schale legen? Oder eine halbe? Ich kann die Gleichung mit erlaubten Umformungen so verändern, dass sie auf die Waage passt.",
      "Can you put less than no ball on a pan? Or half a ball? I can change the equation with allowed steps so that it fits on the scale."),
    direkt: () => tr("So lässt sich das noch nicht auflegen – es kämen negative Anzahlen oder Bruchteile vor. Ich kann es mit erlaubten Umformungen passend machen.",
      "This can't be put on the scale yet – it would need negative amounts or fractions. I can make it fit with allowed steps."),
  },
};

/* ================= Sachkontexte ================= */
/* verb: Mehrzahl, verb1: Einzahl ("Ein Mehlsack wiegt so viel wie …") */
const CONTEXTS = {
  algebra: zweisprachig({
    key: "algebra", sym: { x: "x", y: "y" },
    de: {
      name: "Algebra", unit: "Kugel", xName: "x-Block", yName: "y-Block",
      story: "Eine Kugel wiegt 1. Wie schwer ist ein Block?",
      verb: "wiegen so viel wie", verb1: "wiegt so viel wie", frage: "Wie schwer ist ein x-Block?",
      nomen: {
        k: { ein: "eine", sg: "Kugel", pl: "Kugeln" },
        x: { ein: "ein", sg: "x-Block", pl: "x-Blöcke" },
        y: { ein: "ein", sg: "y-Block", pl: "y-Blöcke" },
      },
    },
    en: {
      name: "Algebra", unit: "ball", xName: "x-block", yName: "y-block",
      story: "A ball weighs 1. How heavy is a block?",
      verb: "weigh as much as", verb1: "weighs as much as", frage: "How heavy is an x-block?",
      nomen: {
        k: { ein: "one", sg: "ball", pl: "balls" },
        x: { ein: "one", sg: "x-block", pl: "x-blocks" },
        y: { ein: "one", sg: "y-block", pl: "y-blocks" },
      },
    },
  }),
  markt: zweisprachig({
    key: "markt", sym: { x: "?", y: "◇" },
    de: {
      name: "Marktstand", unit: "Kilogewicht", xName: "Mehlsack", yName: "Zuckersack",
      story: "Jedes Gewicht wiegt 1 kg, jeder Sack gleich viel. Wie schwer ist ein Sack?",
      verb: "wiegen so viel wie", verb1: "wiegt so viel wie", frage: "Wie schwer ist ein Mehlsack?",
      nomen: {
        k: { ein: "ein", sg: "Kilogewicht", pl: "Kilogewichte" },
        x: { ein: "ein", sg: "Mehlsack", pl: "Mehlsäcke" },
        y: { ein: "ein", sg: "Zuckersack", pl: "Zuckersäcke" },
      },
    },
    en: {
      name: "Market stall", unit: "kilo weight", xName: "flour sack", yName: "sugar sack",
      story: "Each weight weighs 1 kg, and all sacks weigh the same. How heavy is a sack?",
      verb: "weigh as much as", verb1: "weighs as much as", frage: "How heavy is a flour sack?",
      nomen: {
        k: { ein: "one", sg: "kilo weight", pl: "kilo weights" },
        x: { ein: "one", sg: "flour sack", pl: "flour sacks" },
        y: { ein: "one", sg: "sugar sack", pl: "sugar sacks" },
      },
    },
  }),
  schachtel: zweisprachig({
    key: "schachtel", sym: { x: "?", y: "◇" },
    de: {
      name: "Streichhölzer", unit: "Streichholz", xName: "Schachtel", yName: "Röhrchen",
      story: "In jeder Schachtel liegen gleich viele Hölzer. Wie viele sind es?",
      verb: "sind so viel wie", verb1: "ist so viel wie", frage: "Wie viele Hölzer stecken in einer Schachtel?",
      nomen: {
        k: { ein: "ein", sg: "Streichholz", pl: "Streichhölzer" },
        x: { ein: "eine", sg: "Schachtel", pl: "Schachteln" },
        y: { ein: "ein", sg: "Röhrchen", pl: "Röhrchen" },
      },
    },
    en: {
      name: "Matchsticks", unit: "matchstick", xName: "box", yName: "tube",
      story: "Every box holds the same number of matchsticks. How many is that?",
      verb: "are as many as", verb1: "is as many as", frage: "How many matchsticks are in one box?",
      nomen: {
        k: { ein: "one", sg: "matchstick", pl: "matchsticks" },
        x: { ein: "one", sg: "box", pl: "boxes" },
        y: { ein: "one", sg: "tube", pl: "tubes" },
      },
    },
  }),
};

/* Baut aus einer Gleichung einen Aufgabentext, z. B.
   "Drei Mehlsäcke und 2 Kilogewichte wiegen so viel wie ein Mehlsack und 8 Kilogewichte." */
const REIHENFOLGE = ["x", "y", "k"];
function sachtext(L, R, ctx) {
  // Brüche und Antiteile lassen sich mit diesem Sachtext nicht korrekt beschreiben.
  if ([L, R].some(p => REIHENFOLGE.some(k => !isInt(p[k]) || fVal(p[k]) < 0))) return null;
  const wort = (k, n) => {
    const w = ctx.nomen[k];
    return n === 1 ? `${w.ein} ${w.sg}` : `${n} ${w.pl}`;
  };
  const und = tr(" und ", " and ");
  const seite = (p) => {
    const teile = REIHENFOLGE
      .filter((k) => !fZero(p[k]) && isInt(p[k]) && fVal(p[k]) > 0)
      .map((k) => wort(k, fVal(p[k])));
    if (!teile.length) return null;
    return teile.length === 1 ? teile[0] : teile.slice(0, -1).join(", ") + und + teile[teile.length - 1];
  };
  const l = seite(L), r = seite(R);
  if (!l || !r) return null;
  const einzahl = REIHENFOLGE.filter((k) => !fZero(L[k])).length === 1
    && REIHENFOLGE.some((k) => fVal(L[k]) === 1);
  const verb = einzahl ? ctx.verb1 : ctx.verb;
  return `${l.charAt(0).toUpperCase() + l.slice(1)} ${verb} ${r}. ${ctx.frage}`;
}

export { MELDUNGEN, CONTEXTS, sachtext };
