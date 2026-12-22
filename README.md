# Tops

Gratis darts-webapp. Statische bestanden, geen eigen server, geen buildstap.

- `js/vision.js`: bord zoeken en pijlen opmerken met de camera, op het toestel zelf
- `js/remote.js`: telefoon als losse camera, de stand op een ander scherm
- `js/party.js`: winmuziek (officiële YouTube-speler, laadt pas bij winst)
- `js/numbers.js`: leest de cijferring, zodat de app weet waar de 20 zit
- `js/pijl.js`: legt een 3D-pijl op het beeld en geeft een kans per vak
- `js/net.js`: telefoon-naar-telefoon via WebRTC; PeerJS brengt het eerste contact tot stand
- `?demo` achter het adres: nagebootste camera

Lokaal: `python3 -m http.server 4173`. Tests: `test/run.sh`, `node test/hard.test.js`, `node test/turn.test.js`, `node test/moved.test.js`, `node test/rules.test.js`, `node test/bot.test.js`, `node test/i18n.test.js`, `node test/caller.test.js`.

Camera werkt alleen via https (of localhost).

Lettertypen: Archivo (OFL, zie `fonts/OFL.txt`), cijfers daarvan bewerkt als "Tops Cijfer".

## Stem

De omroeper is Edwin uit [mesm-tts](https://huggingface.co/mesmertech/mesm-tts) (Apache 2.0, zie `vendor/stem/LICENSE` en `NOTICE`). De stem rekent in de browser zelf: `js/voice.js` speelt hem af, `js/names.js` regelt de uitspraak van namen.
