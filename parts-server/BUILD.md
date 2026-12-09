# Renew Parts lab server

One Go program. It serves the parts app (`parts/index.html`, embedded at build time as `app.html`) and keeps shared lab data in SQLite.

Build: copy `parts/index.html` to `parts-server/app.html`, then `go build`. `pack.py` makes the Windows, Mac and Linux zips.

`live.js` is the sync layer that is pasted into the app before `function load()`. The app runs in demo mode unless it is served by this server.

Tests (need Node and Playwright): `tests/apitest.js` (30 checks), `tests/livetest.js` (32 checks, two devices), `tests/liveui.js` (11 checks, real screens). They expect the built binary next to them as `rps`.

Version 1.1.0 (Dec 1 2026) adds personal PINs, a shared practice PIN, the parts wall device and a lockout after wrong PINs. Tests: `tests/pintest.js` (server rules) and `tests/pinui.js` (real screens). Set `OLD_RPS` to a 1.0.1 binary to also test the upgrade of a server that is in use. The PIN code in the app sits before `function load()`, after the sync layer. `live.js` in this folder is the first version of the sync layer and is not kept in step with the app.

Drawer layout (Dec 9 2026): drag a drawer, undo and redo, grow columns with parts in place, a list of labels to print again. The code is in `parts-lay/lay.js`; `parts-lay/apply_lay.py` installs it into the app page. The cabinet list is now saved on the server as the collection `cabs` (no server change needed). Tests: `tests/laydrag.js` (mouse and finger, demo build) and `tests/laylive.js` (two devices on a real server; `OLD_APP` is the page from before the change, by default the committed one).
