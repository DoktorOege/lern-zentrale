# Lern-Zentrale

Lern-Web-App für Mathilda: Englisch, Niederländisch und Mathe fest drin, weitere Fächer im Eltern-Bereich (⚙️, PIN) an-/abschaltbar.

- `public/index.html` – die App
- `public/inhalte.js` – eingebaute Lerneinheiten (aus Lern-Champion, English-Finale, Nederlands-Finale)
- Mathe-Klassenarbeit Dez. 2026 (Teiler/Vielfache, Teilbarkeit, Primzahlen/ggT/kgV, Brüche, Erweitern/Kürzen, Mix): Objekt `MA` in `index.html` – Erklärseiten + zufällig erzeugte Aufgaben mit Rechenweg
- `public/einheiten/` – die kompletten Prüfungstrainings (English-Finale Unit 2, Nederlands-Finale Les 3+4)
- `worker.js` – Abgleich Handy ⇄ Pi (`/api/state`, Speicher KV „LZ“) und Vokabeln aus Fotos lesen (`/api/ocr`, Workers AI)
- `wrangler.jsonc` – Cloudflare-Worker `lern-zentrale`

Standard-PIN: 1234 (im Eltern-Bereich ändern). ntfy-Thema wie bei den anderen Apps.

Live: https://lern-zentrale.kma-online.workers.dev
