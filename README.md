# Tops

Gratis darts-webapp. Statische bestanden, geen eigen server, geen buildstap.

- `js/vision.js`: bord en pijlen herkennen met de camera, op het toestel zelf
- `js/net.js`: telefoon-naar-telefoon via WebRTC; PeerJS brengt het eerste contact tot stand
- `?demo` achter het adres: nagebootste camera

Lokaal: `python3 -m http.server 4173`. Tests: `test/run.sh`, `node test/doubt.test.js`, `node test/rules.test.js`, `node test/bot.test.js`, `node test/i18n.test.js`, `node test/caller.test.js`.

Camera werkt alleen via https (of localhost).

Lettertypen: Archivo (OFL, zie `fonts/OFL.txt`), cijfers daarvan bewerkt als "Tops Cijfer".
