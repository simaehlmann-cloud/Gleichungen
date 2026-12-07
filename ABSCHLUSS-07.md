# Waagemodell – Abschlussupdate 07 / Release Candidate 1.0.0

Stand: 07.12.2026. Grundlage: `c5c32bd583a5af0cffa7c06625fc3042cbe90541`, Git-Tree `53073b2db22b63c875fe9e025816eca4766d8168` (89 Dateien, identisch mit der ursprünglichen ZIP plus Updates 01, 02–05 und 06). Android #45, Tests #41, Pages #51 und iOS #14 waren auf diesem Stand erfolgreich. Das ist noch kein Build-Nachweis für Update 07.

## Installation

Alle Dateien aus diesem Archiv in das vorhandene Repository mit gleicher Ordnerstruktur übernehmen; bestehende gleichnamige Dateien ersetzen. Es handelt sich um vollständige Ersatzdateien, nicht Diffs. Nur Update 06 ist Voraussetzung. Keine zusätzlichen npm-Pakete, keine Änderungen an Produkt-ID, Versionsnummer, Icons, Signing, Workflows oder StoreKit-Swift-Code. Vorzugsweise zunächst ein Branch `release/1.0.0-final` und Pull Request, damit die Tests vor dem Merge laufen. Alternativ alle Dateien zusammen in einem Commit auf main hochladen. Beispiel-Commit: `Release: Rechenlogik, Wiederherstellung, PDF und Kaufstatus absichern`. Auf main die automatischen Tests, Android und Pages prüfen und danach iOS (TestFlight) manuell starten. Signierten Android-Release nur bei Bedarf auslösen. Keine Secrets aus dem ZIP übernehmen (es enthält keine).

## Korrekturen

- Bruchrechenoperationen intern mit BigInt, Ergebnis exakt gekürzt. Kompatible externe `{n,d}`-Darstellung mit sicheren Ganzzahlen. Nicht darstellbare Resultate werden abgelehnt statt gerundet. Numerischer Bereich bleibt begrenzt; eine vollständige BigInt-Umstellung des Datenformats ist bewusst nicht Bestandteil. Die grafische Waage und Regler verwenden weiterhin numerische Näherungen. Große Zwischenprodukte bei komplexen LGS können kontrolliert abgewiesen werden, auch wenn der Endwert klein wäre.
- Parser und Lernantworten strenger; Sonderfälle bei LGS, exakte Lösungskontrolle/Probe; falsche Anzahl von Gleichungen bei Sachaufgaben nicht mehr akzeptiert. Stufe 5 bleibt auch bei sehr ungünstigem Zufall ein LGS.
- Große Mengen über 140 grafisch als beschriftetes Element statt Tausender Spielsteine; Haufen-Vorschau begrenzt. Ziehen eines solchen Mengenelements bewegt ein Teil; keine Änderung des mathematischen Werts. Begrenzung auf 64 Waagen und 2000 Protokollstände je Waage. Lange Protokolle können trotzdem spürbar auf schwächeren Geräten sein.
- Zustandscodierung validiert Struktur, Modus, Kontext, Anzahlen und Datenbereich. Bestehende gültige Links bleiben lesbar. Einseitige Änderung samt Anker bleibt erhalten. Native App speichert zuletzt bearbeiteten freien Rechenstand lokal, Web nutzt weiterhin Adresszeile; Lernpfad-Aufgaben werden nicht gespeichert. Kein vollständiger Sitzungs-Backup: Undo/Redo-Historie, Regler, Lernaufgaben und sämtliche UI-Einstellungen werden nicht als Teil des Rechenstands gesichert. Bei Überschreitung der 250.000-Zeichen-Grenze bleibt auf nativen Geräten die letzte speicherbare Fassung erhalten. Speicherung ist Best Effort, abhängig von Geräte-/WebView-Speicher.
- Premium-Sperren auch beim Einlesen von Aufgabenlinks: LGS und Sachkontexte entsprechend der vorhandenen Rechte. Bei erstmaliger Installation ohne bestätigten Cache kann ein gekaufter Premium-Link zunächst gesperrt sein, bis StoreKit abgeglichen bzw. der Kauf wiederhergestellt wurde. Offline-Cache unverändert als Komfortfunktion, keine manipulationssichere Server-Lizenz. Kauf nur bei einem vom Store gelieferten Preis; Wiederherstellung bleibt unabhängig vom Preis möglich. iOS-only-Kaufmodell, kostenlose Web/Android-Fassung beibehalten.
- Undo/Redo, Wechsel von Aufgaben/Phasen, Drag-Abbruch und Android-Zurück-Verhalten stabilisiert. Mathematische Rückgängig-Funktion bleibt unabhängig von der Systemtaste.
- PDF aus aktuellem Rechenweg enthält Kontext, Ausgangsaufgabe, Protokoll, Lösung, exakte Probe (soweit innerhalb Zahlenbereich), gegebenenfalls offene einseitige Änderung und Fehlerprotokoll. Blankoblatt ohne Lösung/Fehlerprotokoll. Aufgabenserie: vier Aufgaben pro Seite, Lösungsseite separat; A4, Seitenzahlen, umlautfähige WinAnsi-Kodierung bei ASCII-sicherer Übergabe an native Plugins. Kein grafisches Abbild der Waage im PDF; keine separate native Vorschau oder direkter Druckdialog. Teilen/Speichern über vorhandene Systemschnittstelle. Android löscht alte temporäre Exportdateien bei späterem Export nach 24 Stunden; extern gespeicherte PDFs nicht betroffen.
- Datenschutztexte DE/EN an lokalen Rechenstand, temporäre PDF-Dateien und Web-URLs angepasst. Keine Rechtsberatung oder verbindliche Prüfung des Impressums bzw. Datenschutzrechts.

## Tatsächlich ausgeführte Prüfungen für Update 07

| Test | Ergebnis |
|---|---|
| lib.test.jsx | 20 bestanden |
| stateCodec.test.jsx | 8 bestanden |
| worksheet.test.jsx | 12 bestanden |
| lernpfade.test.jsx | 90 bestanden, darin 300 Aufgaben je 20 Lernstationen (6.000) plus Sonderfall-Stichproben |
| abschluss.test.jsx | 26 bestanden, darunter 5.000 Bruchpaare mit Grundrechenarten gegen BigInt-Referenz |
| Summe | 156 bestanden, 0 fehlgeschlagen |
| JS/JSX-Parsing und Transpilierung mit TypeScript | 40 Dateien, 0 Syntaxdiagnosen (kein Vite-Build) |
| PDF-Dateien | 14 Beispiele (Stufen 1–5, Blanko und aktueller Rechenweg je DE/EN), pdfinfo A4, pdftotext erfolgreich; 2 Seiten gerendert und visuell kontrolliert |
| git diff --check | keine Whitespace-Fehler |

Die fünf Fachtests wurden isoliert mit Node 22 ausgeführt. React-Hooks wurden lediglich als nicht aufrufbare Imports ersetzt; für den Lernfortschritts-Fachtest diente ein In-Memory-localStorage-Testdouble statt jsdom. Die echte React-UI wurde dadurch NICHT getestet. `npm ci --offline` schlug wegen fehlender gecachter Abhängigkeit (yauzl) fehl, Online-Installation in der Umgebung nicht möglich. Somit kein reguläres vollständiges `npm test`, kein neuer Vite-Build, kein nativer Gradle-/Xcode-Build für 07, keine Live-StoreKit-Transaktion und kein Gerätetest. Die neue Testdatei wird automatisch im normalen CI-Runner entdeckt. Der frühere grüne Build ist der unveränderte Ausgangsstand. UI-Änderungen bedürfen der Regressionstests auf GitHub und echten Geräten.

## Freigabekriterien (vor Veröffentlichung, nicht automatisch erfüllt)

- [ ] Alle neuen Tests und Produktionsbuild in GitHub Actions grün, auf demselben Commit.
- [ ] Android APK auf Samsung S25 installieren; Icon, Back-Taste in Dialogen und Lernpfaden, Startseite, Zurück aus Teilen-Menü, Safe Areas, Querformat, große Systemschrift und TalkBack prüfen.
- [ ] Auf Android PDF mit Lösung, Blankoblatt und alle fünf Stufen speichern/teilen, externe Datei wirklich öffnen, Abbruch prüfen; Rechenstand bei App-Neustart und Offline-Betrieb prüfen.
- [ ] iOS-Workflow mit Update 07 vollständig grün; neuen Build in TestFlight installieren (nicht alten Build 14). iPhone/iPad hoch/quer, Safe Area, VoiceOver und Dynamic Type, PDF teilen, speichern und drucken über Systemmenü.
- [ ] Kauf auf iOS mit Sandbox/TestFlight: frische Installation ohne Kauf, Store-Preis, erfolgreicher Kauf, Kaufabbruch, Ask to Buy/ausstehender Kauf, Wiederherstellen auf zweitem Gerät, Offline-Start, Erstattung und erneute Sperre, Aufgabenlink/Premium-Sperre. Kein echter Kauf in diesem Review ausgeführt.
- [ ] App Store Connect: Produkt `de.schule.waagemodell.vollversion`, Typ Non-Consumable, gewünschter lokalisierter Preis, Beschreibung, Review-Screenshot, Verträge/Steuern/Bank, passende Verfügbarkeit, gemeinsam mit Version 1.0.0 einreichen. Produktkonfiguration nicht im Repo nachweisbar.
- [ ] Metadaten DE/EN, Screenshots iPhone/iPad, Support- und Datenschutzerklärungs-URL, Altersfreigabe, App-Datenschutzangaben, ggf. EU-Händlerstatus, Kontakt und Review-Hinweise (wo Kauf/Wiederherstellung und Lehrkraft-Funktionen liegen). Kids-Kategorie nur bei erfüllten zusätzlichen Anforderungen auswählen. Rechte am App-Icon und sonstigen Assets prüfen.
- [ ] Abhängigkeiten anhand des tatsächlichen Lockfiles mit `npm audit` und ggf. Lizenzprüfung in funktionierender Umgebung bewerten; keine ungeprüften Major-Upgrades kurz vor Release. Keine Live-Sicherheitsprüfung der Abhängigkeiten erfolgt.
- [ ] Signing-Warnung `IOS_SIGNING_IDENTITY` ggf. mit Zertifikat abgleichen; funktionierenden Fallback nicht ohne Grund ändern. SDK-Anforderungen bei Einreichung erneut prüfen.

## Apple-Quellen (abgerufen 07.12.2026)

- https://developer.apple.com/app-store/review/guidelines/ — insbesondere Kaufwiederherstellung, Datenschutzerklärung, Review Notes.
- https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase — erster In-App-Kauf zusammen mit neuer App-Version.
- https://developer.apple.com/support/upcoming-requirements/requirement-20260428a — seit 28.04.2026 Xcode 26 / entsprechendes SDK oder neuer. Der vorhandene Workflow wählt Xcode 26. Weitere Anforderungen können sich ändern.
- https://developer.apple.com/support/upcoming-requirements/ — vor Einreichung erneut abgleichen.

**Freigabe:** Abschlussupdate ist ein Release Candidate. Erst nach den oben genannten realen Tests und App-Store-Connect-Prüfungen veröffentlichen. Keine Änderungen am entfernten Repository vorgenommen.
