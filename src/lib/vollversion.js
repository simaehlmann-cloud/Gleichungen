/* Vollversion als einmaliger In-App-Kauf (nur iOS-App).

   Kostenlos: alles, was Schülerinnen und Schüler zum Üben brauchen.
   Vollversion: was die Lehrkraft am eigenen Gerät nutzt (siehe FUNKTIONEN).

   Ohne Kauf-Plugin – im Browser, auf Android und in den Tests – ist alles frei.
   Der Kaufstatus wird nur zwischengespeichert, damit die App offline sofort richtig
   startet; maßgeblich ist immer die von Apple signierte Transaktion. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { tr } from "./i18n.js";

const PRODUKT = "de.schule.waagemodell.vollversion";
const SPEICHER = "waagemodell-voll";

const FUNKTIONEN = {
  get lernpfade() { return tr("Jeder Lernpfad ab Station 2", "Every learning path from station 2 on"); },
  get praesentation() { return tr("Präsentationsmodus", "Presentation mode"); },
  get lgs() { return tr("Zwei Waagen (Gleichungssysteme)", "Two scales (systems of equations)"); },
  get lehrkraft() { return tr("Arbeitsblätter und Stolperstellen", "Worksheets and stumbling blocks"); },
  get kontext() { return tr("Sachkontexte Marktstand und Streichhölzer", "Real-life contexts: market stall and matchsticks"); },
  get stil() { return tr("Realistische Waage (Laborwaage mit Zeiger)", "Realistic scale (lab balance with pointer)"); },
};

/* Tests können ein Ersatz-Plugin über window.__waageStore setzen. */
let nativ = null;
function shop() {
  if (typeof window !== "undefined" && window.__waageStore) return window.__waageStore;
  try {
    if (Capacitor.getPlatform() !== "ios" || !Capacitor.isPluginAvailable("WaageStore")) return null;
    if (!nativ) nativ = registerPlugin("WaageStore");
    return nativ;
  } catch (e) { return null; }
}

const lesen = () => { try { return window.localStorage.getItem(SPEICHER) === "1"; } catch (e) { return false; } };
const merken = (v) => { try { window.localStorage.setItem(SPEICHER, v ? "1" : "0"); } catch (e) { /* privater Modus */ } };

function useVollversion() {
  const [s] = useState(shop);
  const [gekauft, setGekauft] = useState(() => (s ? lesen() : true));
  const [verfuegbar, setVerfuegbar] = useState(true);
  const [preis, setPreis] = useState("");
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const [hinweis, setHinweis] = useState(null);
  const lebt = useRef(true);
  useEffect(() => () => { lebt.current = false; }, []);

  const setzen = useCallback((v) => { if (!lebt.current) return; setGekauft(v); merken(v); }, []);

  const auffrischen = useCallback(async () => {
    if (!s) return;
    try {
      const r = await s.status({ id: PRODUKT });
      if (!lebt.current) return;
      if (r && r.available === false) { setVerfuegbar(false); setzen(true); return; }
      setzen(!!(r && r.owned));
    } catch (e) { /* offline o. Ä.: letzten bekannten Stand behalten */ }
    try {
      const p = await s.product({ id: PRODUKT });
      if (lebt.current && p && typeof p.price === "string") setPreis(p.price.trim().slice(0, 24));
    } catch (e) { /* Preis bleibt leer, die Taste zeigt dann keinen Betrag */ }
  }, [s, setzen]);

  useEffect(() => {
    if (!s) return undefined;
    auffrischen();
    let weg = null;
    if (typeof s.addListener === "function") {
      Promise.resolve(s.addListener("change", () => auffrischen())).then((h) => { weg = h; }).catch(() => {});
    }
    const sichtbar = () => { if (document.visibilityState === "visible") auffrischen(); };
    document.addEventListener("visibilitychange", sichtbar);
    return () => { document.removeEventListener("visibilitychange", sichtbar); if (weg && weg.remove) weg.remove(); };
  }, [s, auffrischen]);

  const kaufen = useCallback(async () => {
    if (!s || beschaeftigt) return;
    setBeschaeftigt(true); setHinweis(null);
    try {
      const r = await s.buy({ id: PRODUKT });
      const erg = r && r.result;
      if (erg === "purchased") { setzen(true); setHinweis({ t: tr("Danke! Die Vollversion ist freigeschaltet.", "Thank you! The full version is unlocked."), ok: true }); }
      else if (erg === "pending") setHinweis({ t: tr("Der Kauf wartet noch auf Bestätigung, etwa durch „Kaufen anfragen“ in der Familie. Die Vollversion schaltet sich dann von selbst frei.", "The purchase is still waiting for approval, for example through Ask to Buy in Family Sharing. The full version will unlock by itself once it’s approved."), ok: true });
      else setHinweis({ t: tr("Kauf abgebrochen. Es wurde nichts berechnet.", "Purchase cancelled. You have not been charged."), ok: true });
    } catch (e) {
      const text = String((e && e.message) || e);
      setHinweis(/product not found/i.test(text)
        ? { t: tr("Der App Store kennt die Vollversion noch nicht. Das Produkt ist in App Store Connect noch nicht vollständig eingerichtet oder noch nicht freigegeben – bitte später noch einmal versuchen.", "The App Store doesn’t know the full version yet. The product isn’t fully set up or approved in App Store Connect yet – please try again later."), ok: false, code: "kein-produkt" }
        : { t: tr(`Der Kauf hat nicht geklappt: ${text}. Bitte später noch einmal versuchen.`, `The purchase didn’t work: ${text}. Please try again later.`), ok: false });
    } finally { if (lebt.current) setBeschaeftigt(false); }
  }, [s, beschaeftigt, setzen]);

  const wiederherstellen = useCallback(async () => {
    if (!s || beschaeftigt) return;
    setBeschaeftigt(true); setHinweis(null);
    try {
      const r = (await s.restore({ id: PRODUKT })) || {};
      setzen(!!r.owned);
      if (r.owned) setHinweis({ t: tr("Kauf wiederhergestellt. Die Vollversion ist freigeschaltet.", "Purchase restored. The full version is unlocked."), ok: true });
      else if (r.cancelled) setHinweis({ t: tr("Anmeldung abgebrochen.", "Sign-in cancelled."), ok: true });
      else if (r.error) setHinweis({ t: tr(`Abgleich mit dem App Store nicht möglich: ${r.error}`, `Couldn’t check with the App Store: ${r.error}`), ok: false });
      else setHinweis({ t: tr("Für diese Apple-ID ist kein Kauf der Vollversion hinterlegt.", "No full-version purchase was found for this Apple Account."), ok: false });
    } catch (e) {
      setHinweis({ t: tr(`Abgleich mit dem App Store nicht möglich: ${String((e && e.message) || e)}`, `Couldn’t check with the App Store: ${String((e && e.message) || e)}`), ok: false });
    } finally { if (lebt.current) setBeschaeftigt(false); }
  }, [s, beschaeftigt, setzen]);

  return { voll: !s || gekauft, kaufbar: !!s && verfuegbar, preis, beschaeftigt, hinweis, kaufen, wiederherstellen };
}

export { useVollversion, FUNKTIONEN, PRODUKT };
