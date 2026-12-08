# Update 08 – Intuitives Entdecken und Gruppieren

## Basis und Installation

Dieses Update baut auf Abschlussupdate 07 auf. Die ursprünglichen Dateien der neun ersetzten Quell-, Test- und Datenschutzdateien wurden per Git-Blob-SHA-1 mit dem GitHub-Stand `9a8230872816595356bb82ac79bc742156f10b89` abgeglichen; alle neun stimmten überein. Das Archiv enthält vollständige Ersatzdateien und neue Dateien, keine Diffs. Nur in einen separaten Branch einspielen, dann Tests, Pages, Android und iOS ausführen. Update 07 bleibt bis zur erfolgreichen Prüfung der Release-Stand. GitHub wurde nicht verändert.

## Bedienung

- Geführt ist der neue Standard im freien Umformen: Antippen/Wegnehmen oder Dazulegen verändert beide Seiten gleich. Im Aufbau bleibt jede Schale unabhängig. Die Lernpfade behalten ihre bisherigen stationsbezogenen Regeln und öffnen das Rechenmenü zunächst; reine Probierstationen und Stationen ohne sichtbare Waage erhalten kein Gruppierungswerkzeug.
- Einstellungen > Wie möchtest du umformen? > Geführt / Gruppieren / Klassisch. Gruppieren startet das Markierungswerkzeug bei einer neuen geeigneten Aufgabe; Klassisch erhält die bisherigen einseitigen Züge und das offene Rechenmenü. Die Wahl wird lokal gespeichert. Die Schaltfläche für beidseitige Züge kann zusätzlich vorübergehend umgestellt werden.
- Unter der Waage: Bewegen / Wegnehmen, Haufen markieren, automatische Aufteilung in 2–5 Haufen. Weitere Anzahlen, Multiplikation, Addition/Subtraktion und LGS-Verfahren bleiben im aufklappbaren Menü „Mathematische Umformungen“ verfügbar.
- Manuelles Beispiel `3x+6=15`: Haufen markieren; links dreimal je ein x und zwei Kugeln einkreisen oder antippen und jeweils „Haufen bilden“; rechts dreimal fünf Kugeln auswählen und bestätigen. Markierte Steine erhalten Nummern. Wenn alle Teile korrekt aufgeteilt sind, bleiben die Haufen mit Nummer 1 hervorgehoben, die übrigen werden blasser. „Je einen Haufen behalten“ führt einen einzigen dokumentierten Divisionsschritt aus (`:3`, Ergebnis `x+2=5`). Anschließend kann auf beiden Seiten 2 weggenommen werden.
- Markierung löschen, letzten Haufen je Seite lösen, alle Haufen zurücksetzen oder abbrechen: keine Veränderung der Gleichung. Escape und die native Android-Zurück-Taste schließen das Markierungswerkzeug. Bei Aufgaben- oder Rechenstandswechsel werden Markierungen verworfen. Markierungen werden nicht persistiert.
- Bei einer offenen einseitigen Änderung: andere Schale passend verändern oder zurücknehmen. Im geführten freien Modus gibt es zusätzlich „Andere Seite genauso verändern“, sofern nur eine Schale verändert wurde und die Änderung auf der anderen Seite zulässig ist. Bei zwei unterschiedlich veränderten Schalen hilft weiterhin das manuelle Ausgleichen/Undo.

## Mathematische und technische Grenzen

- Die Gruppierung prüft pro Schale identische symbolische Terme (x, y, Konstanten, Vorzeichen und Brüche), vollständige Aufteilung und gleiche Gruppenzahl auf beiden Seiten. Es werden nicht nur Objekte gezählt oder angenommene Lösungswerte verglichen. Maximal 12 manuelle Gruppen je Schale. Gruppierung ist bei offenen Ungleichgewichtsänderungen nicht verfügbar.
- In der Markierungsansicht werden bis zu 24 gleichartige Stücke einzeln dargestellt; größere Mengen bleiben gebündelt. Ein Bündel bzw. ein Bruchstein kann nur als Ganzes markiert werden. Automatisches visuelles Zerschneiden einer Kugel in Bruchteile ist noch nicht enthalten. Die vorhandene automatische Aufteilung bzw. der symbolische Kalkülmodus bleibt verfügbar. Leere Schalen können nicht manuell in leere Gruppen eingeteilt werden.
- Pointer Events mit Pointer Capture, Stift/Finger/Maus; Lasso erfasst den Mittelpunkt der Spielsteine innerhalb des gezeichneten Polygons. Alternative: Antippen oder Enter/Leertaste. Die Freihandlinie erscheint während der Geste; danach bleiben nummerierte Markierungen, keine frei positionierbaren dauerhaften Lasso-Konturen. Die Entfernung ist als visuelle Vorschau (verblassende Gruppen) und anschließende direkte Umformung umgesetzt, nicht als neue komplexe Wegnahme-Animation.
- Keine neuen Bibliotheken oder Berechtigungen. Keine Änderungen an StoreKit, nativen Build-Workflows oder dem Kaufmodell. Datenschutztexte ergänzen den lokal gespeicherten Bedienmodus.

## Ausgeführte Prüfungen

Isolierte Fachtests mit echtem Projektcode und minimalem React-Stub ausschließlich zum Laden von i18n (keine React-UI-Ausführung):

| Suite | Bestanden | Fehlgeschlagen |
|---|---:|---:|
| lib | 20 | 0 |
| stateCodec | 8 | 0 |
| worksheet | 12 | 0 |
| abschluss | 26 | 0 |
| gruppieren | 13 | 0 |
| Gesamt | 79 | 0 |

Die Gruppierungssuite enthält 792 reproduzierbare Partitionen, Prüfungen gegen unterschiedliche Terme, falsche Gruppenzahlen, unvollständige Schalen, doppelte IDs und offene Änderungen, sowie Bruch-/Antikugel- und Polygonprüfungen. Alle 44 JavaScript-/JSX-/MJS-Dateien wurden mit dem TypeScript-Parser geprüft: 0 Syntaxfehler. Der vollständige Testlauf `npm test` scheitert lokal an der nicht verfügbaren esbuild-Installation (ERR_MODULE_NOT_FOUND); npm ci wurde nach dem Timeout beendet. Die neue UI-Suite ist geschrieben, aber nicht lokal ausgeführt. Sie prüft u. a. Menü, synthetische Lasso-/Abbruchgeste, Tastaturgruppierung, beidseitige Division, geführtes Wegnehmen und Spiegeln, sowie Speicherung der Einstellung. Bestehende Test-Suites verwenden bewusst den klassischen Modus; die Tests der frischen Installation prüfen die neue Voreinstellung. Native Builds und Gerätetests sind noch nicht ausgeführt.

## Vor Freigabe prüfen (GitHub + Samsung S25 + iPad/iPhone)

- [ ] GitHub Tests, Pages, Android und TestFlight grün.
- [ ] In `3x+6=15` jeweils drei Gruppen markieren: Ergebnis `x+2=5` und genau ein `:3` im Rechenweg.
- [ ] Mit Finger, S Pen/Apple Pencil, Maus und Tastatur auswählen; abgebrochene Geste verändert nichts.
- [ ] Unterschiedliche Gruppen und unvollständige Markierungen dürfen nicht zur Division führen.
- [ ] Markierung löschen, letzten Haufen lösen, Abbruch, Android Zurück, Undo/Redo prüfen.
- [ ] `3x+2=x+8`: geführtes Wegnehmen, freie einseitige Änderung und passendes Ergänzen testen.
- [ ] Bedienmodus nach Neustart; Hoch-/Querformat und alle Waagenstile.
- [ ] Lernpfade (auch symbolische Stationen), LGS, PDF-Export und In-App-Kauf als Regression prüfen.
