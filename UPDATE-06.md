# Update 06 – Android/iOS
Basis: Original + Update 01 + Sammelupdate 02–05.
Android: Launcher-Icons aus bestehendem iOS-Icon, native Zurück-Navigation, Systemleisten-Inset, PDF-Datei über FileProvider und Teilen-Menü. Beide Android-Workflows installieren die nativen Dateien nach cap sync.
iOS: vorhandenes StoreKit-Plugin um native PDF-Übergabe erweitert; Kaufmethoden unverändert. iPad-Popover berücksichtigt.
Web: PDF statt HTML, Download nur als angefordert gemeldet.
Gerätetest: Icon, Zurück in Untermenüs, Lernpfad, Startseite, Systemleisten, alle PDF-Schaltflächen, Teilen/Speichern/Drucken über Systemmenü, Abbruch, iPad-Popover, Kauf und Wiederherstellung. Kein eigener PDF-Viewer oder direkter Druckdialog. PDF des Rechenwegs ist textbasiert und enthält nicht sämtliche Inhalte des früheren HTML-Exports (Kontext/Probe/Grafik).
Prüfung: JS-Modul-Syntax und Python-Syntax; vollständige Tests wegen fehlendem esbuild nicht ausführbar. Native Builds und Gerätetests offen. Separater Branch empfohlen.
