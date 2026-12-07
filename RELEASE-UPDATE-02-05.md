# Sammelupdate 02–05 – Teilumfang, Release-Kandidat
Basis: Original-ZIP vom 1.12.2026 plus Update 01. Nur geänderte Dateien übernehmen. Kein direkter GitHub-Commit.

## Änderungen
- Validierung und Auslagerung des bisherigen URL-Zustandsformats; ungültige Brüche, Notizen und Struktur werden abgelehnt. Obergrenzen: 250000 Zeichen, 64 Waagen, 2000 Schritte je Waage. Zu lange Zustände werden nicht mehr in der URL gespeichert (kein Ersatzspeicher). Bestehendes Format bleibt erhalten.
- Eingabegrenze 2048 Zeichen für Gleichungen.
- Native Capacitor-Aufgabenlinks verweisen auf die GitHub-Pages-Adresse; deren Erreichbarkeit auf dem Gerät prüfen.
- Tastaturfokus, größere Touch-Ziele, 16px Eingabeschrift auf Touch-Geräten, schmale Startseite.
- Lehrkraft-Bereich: acht unterschiedliche Aufgaben aus einer der fünf bestehenden Stufen, PDF A4 mit separatem Lösungsblatt; Web Share API oder Download. Keine neuen Abhängigkeiten. PDF verwendet ASCII-Umschrift, kein getaggtes barrierefreies PDF.
- Datenschutztexte präzisiert. Keine Änderung an Kaufpreis, StoreKit oder Signierung.

## Prüfung
8 isolierte Zustands-/Parserprüfungen, 12 isolierte PDF-/Aufgabenprüfungen bestanden; 4800 generierte Gleichungen per Einsetzen geprüft. React-Import für reine Modulprüfungen lokal durch Stub ersetzt (nicht im ZIP). JSX-Transpilierung mit TypeScript ohne Syntaxdiagnosen. Beispiel-PDF mit pdfinfo und pdftotext geprüft. Vollständiges npm test nicht möglich: esbuild fehlt. Kein Vite-/iOS-Build und kein Gerätetest durchgeführt.

## Noch offen / vor Veröffentlichung
- [ ] GitHub Actions Tests, Pages, Android, iOS erfolgreich.
- [ ] TestFlight: iPhone/iPad Hoch-/Querformat, Touch, VoiceOver, Schriftgrößen, PDF-Teilen und Drucken, Aufgabenlink auf zweitem Gerät.
- [ ] StoreKit: Kauf, Abbruch, ausstehender Kauf, Wiederherstellung, Offline, Erstattung; bestehendes Update 01 unverändert.
- [ ] App Store Connect: Produkt-ID, Preis, Kauf zur Prüfung, Datenschutz, Altersfreigabe, Screenshots, Support-URL, Signierungswarnung prüfen.
- [ ] Vollständige exakte Arithmetik bei sehr großen Zwischenwerten (BigInt oder kontrollierte Fehlerbehandlung) noch nicht umgesetzt.
- [ ] Persistenz von Undo/Redo und offenen einseitigen Zügen, lokale Speicherung langer Zustände, weitere Modularisierung und umfassende Barrierefreiheit noch offen.
- [ ] PDF für aktuellen Rechenweg, frei wählbare Aufgabenzahl und native Druckintegration noch offen.

Kein vollständig abgeschlossenes Release 02–05. Erst in separatem Branch prüfen, dann übernehmen.
