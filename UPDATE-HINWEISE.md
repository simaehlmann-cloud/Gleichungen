# Update 1 – Release-Stabilisierung

Dateien aus diesem ZIP in das bestehende Repository kopieren (Ordnerstruktur erhalten, vorhandene Dateien ersetzen). Grundlage: hochgeladene Gleichungen-main.zip. Keine Versionsnummer oder Produkt-ID geändert.

- Bruchrechnung: Nenner null und Division durch null werden abgelehnt.
- Parser: ungültige Dezimalzahlen und nicht sicher darstellbare Zahlentokens werden abgelehnt. Kein vollständiger Überlaufschutz für spätere Rechenoperationen.
- iOS: fehlendes oder nicht verfügbares StoreKit-Plugin schaltet nicht automatisch frei; zuletzt gespeicherter Kaufstatus bleibt erhalten. Web/Android weiterhin frei.
- Wiederherstellung: Fehler oder Abbruch löschen nicht den bisherigen Kaufstatus; parallele Kaufaktionen und veraltete Statusantworten werden abgefangen.
- Kaufdialog: nicht verfügbare Kaufaktionen deaktiviert, zweisprachiger Hinweis.
- Regressionstests ergänzt.

## Prüfung
`npm ci`, `npm test`, `npm run build`, `npx cap sync ios` im vollständigen Projekt ausführen. In dieser Umgebung fehlte esbuild; die vollständige Testsuite und der Build wurden nicht verifiziert. Acht isolierte Rechen-/Parser-Prüfungen mit Sprachstub bestanden; Syntaxprüfung der drei JS-Module bestanden. Native StoreKit-Tests auf TestFlight erforderlich: Neukauf, Abbruch, ausstehender Kauf, Wiederherstellung, Erstattung, Offline-Start und fehlendes Plugin. Der lokale Kaufcache bleibt bewusst erhalten und ist kein manipulationssicherer Kaufnachweis. Keine Änderungen an Swift, GitHub oder App Store Connect.
