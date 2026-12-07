/* Vollversion als einmaliger In-App-Kauf (nur iOS-App).

   Kostenlos: alles, was Schülerinnen und Schüler zum Üben brauchen.
   Vollversion: was die Lehrkraft am eigenen Gerät nutzt (siehe FUNKTIONEN).

   Im Browser und auf Android ist alles frei; iOS benötigt einen Kaufnachweis.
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
  if (Capacitor.getPlatform() === "web" && typeof window !== "undefined" && window.__waageStore) return window.__waageStore;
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
  const [pflicht] = useState(() => !!s || Capacitor.getPlatform() === "ios");
  const [gekauft, setGekauft] = useState(() => pflicht ? lesen() : true);
  const [verfuegbar, setVerfuegbar] = useState(!!s);
  const [preis, setPreis] = useState("");
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const [hinweis, setHinweis] = useState(null);
  const lebt = useRef(true);
  useEffect(() => { lebt.current = true; return () => { lebt.current = false; }; }, []);
  const revision = useRef(0);
  const busy = useRef(false);
  const refreshPending = useRef(false);

  const setzen = useCallback((v) => { if (!lebt.current) return; setGekauft(v); merken(v); }, []);

  const auffrischen = useCallback(async () => {
    if (!s) return;
    if (busy.current) { refreshPending.current = true; return; }
    const nr = ++revision.current;
    try {
      const r = await s.status({ id: PRODUKT });
      if (!lebt.current || nr !== revision.current) return;
      if (r?.available === false) { setVerfuegbar(false); setPreis(""); return; }
      if (r?.available === true && typeof r.owned === "boolean") { setVerfuegbar(true); setzen(r.owned); }
    } catch (e) { /* offline o. Ä.: letzten bekannten Stand behalten */ }
    try {
      const p = await s.product({ id: PRODUKT });
      if (lebt.current && nr === revision.current) setPreis(p && typeof p.price === "string" ? p.price.trim().slice(0, 24) : "");
    } catch (e) { if (lebt.current && nr === revision.current) setPreis(""); }
  }, [s, setzen]);

  useEffect(() => {
    if (!s) return undefined;
    auffrischen();
    let weg = null, beendet = false;
    if (typeof s.addListener === "function") {
      Promise.resolve(s.addListener("change", () => auffrischen())).then((h) => { if (beendet) h?.remove?.(); else weg = h; }).catch(() => {});
    }
    const sichtbar = () => { if (document.visibilityState === "visible") auffrischen(); };
    document.addEventListener("visibilitychange", sichtbar);
    return () => { beendet = true; revision.current++; document.removeEventListener("visibilitychange", sichtbar); if (weg && weg.remove) weg.remove(); };
  }, [s, auffrischen]);

  const kaufen = useCallback(async () => {
    if (!s || !verfuegbar || !preis || busy.current) return;
    busy.current = true; revision.current++;
    setBeschaeftigt(true); setHinweis(null);
    try {
      const r = await s.buy({ id: PRODUKT });
      const erg = r && r.result;
      if (erg === "purchased") { setzen(true); setHinweis({ t: tr("Danke! Die Vollversion ist freigeschaltet.", "Thank you! The full version is unlocked."), ok: true }); }
      else if (erg === "pending") setHinweis({ t: tr("Der Kauf wartet noch auf Bestätigung, etwa durch „Kaufen anfragen“ in der Familie. Die Vollversion schaltet sich dann von selbst frei.", "The purchase is still waiting for approval, for example through Ask to Buy in Family Sharing. The full version will unlock by itself once it’s approved."), ok: true });
      else if (erg === "cancelled") setHinweis({ t: tr("Kauf abgebrochen. Es wurde nichts berechnet.", "Purchase cancelled. You have not been charged."), ok: true });
      else setHinweis({ t: tr("Unbekannter Kaufstatus. Bitte Kauf wiederherstellen.", "Unknown purchase status. Please restore purchases."), ok: false });
    } catch (e) {
      const text = String((e && e.message) || e);
      setHinweis(/product not found/i.test(text)
        ? { t: tr("Der App Store kennt die Vollversion noch nicht. Das Produkt ist in App Store Connect noch nicht vollständig eingerichtet oder noch nicht freigegeben – bitte später noch einmal versuchen.", "The App Store doesn’t know the full version yet. The product isn’t fully set up or approved in App Store Connect yet – please try again later."), ok: false, code: "kein-produkt" }
        : { t: tr(`Der Kauf hat nicht geklappt: ${text}. Bitte später noch einmal versuchen.`, `The purchase didn’t work: ${text}. Please try again later.`), ok: false });
    } finally { busy.current = false; if (lebt.current) { setBeschaeftigt(false); if (refreshPending.current) { refreshPending.current = false; auffrischen(); } } }
  }, [s, verfuegbar, preis, setzen, auffrischen]);

  const wiederherstellen = useCallback(async () => {
    if (!s || !verfuegbar || busy.current) return;
    busy.current = true; revision.current++;
    setBeschaeftigt(true); setHinweis(null);
    try {
      const r = (await s.restore({ id: PRODUKT })) || {};
      if (r.owned === true) setzen(true);
      else if (r.owned === false && !r.error && !r.cancelled) setzen(false);
      if (r.owned) setHinweis({ t: tr("Kauf wiederhergestellt. Die Vollversion ist freigeschaltet.", "Purchase restored. The full version is unlocked."), ok: true });
      else if (r.cancelled) setHinweis({ t: tr("Anmeldung abgebrochen.", "Sign-in cancelled."), ok: true });
      else if (r.error) setHinweis({ t: tr(`Abgleich mit dem App Store nicht möglich: ${r.error}`, `Couldn’t check with the App Store: ${r.error}`), ok: false });
      else setHinweis({ t: tr("Für diese Apple-ID ist kein Kauf der Vollversion hinterlegt.", "No full-version purchase was found for this Apple Account."), ok: false });
    } catch (e) {
      setHinweis({ t: tr(`Abgleich mit dem App Store nicht möglich: ${String((e && e.message) || e)}`, `Couldn’t check with the App Store: ${String((e && e.message) || e)}`), ok: false });
    } finally { busy.current = false; if (lebt.current) { setBeschaeftigt(false); if (refreshPending.current) { refreshPending.current = false; auffrischen(); } } }
  }, [s, verfuegbar, setzen, auffrischen]);

  return { voll: !pflicht || gekauft, kaufbar: pflicht, verfuegbar, preis, beschaeftigt, hinweis, kaufen, wiederherstellen };
}

export { useVollversion, FUNKTIONEN, PRODUKT };
