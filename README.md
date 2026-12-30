# TsekMate
**T**est **S**canning and **E**valuation **K**it: **M**obile **A**ssistant for **TE**achers. Makes answer sheets, reads them with a camera, and reports scores, MPS and item analysis.
Developed by Majel Guindulman, Co-Developed by ADN|LRMS.

| Folder | What it is |
|---|---|
| `docs/` | The website. Upload as is to any https host. No build step |
| `docs/app/` | **TsekMate**, the teacher app |
| `docs/admin/` | **TsekMate Admin**, the division console. It borrows shared parts from `docs/app/` |
| `docs/app/config.js` | Server address and credit line, for both apps. The only file you need to edit |
| `docs/sw.js`, `docs/start.js` | Move devices that used version 1.3.0 or older to the new address. Keep them |
| `tools/` | Prepares the two Android apps, with their icons |
| `server/` | Optional division server for Google Apps Script |
| `.github/workflows/` | Builds the two Android apps on GitHub |
| `guides/` | Administrator guide and teacher guide |
| `project-notes/` | Acceptance criteria, plan, security notes, test report |
| `test/` | Automatic tests |

## Put it online (about 10 minutes)
1. On GitHub (for example the `adnlrms` account), create a repository named `tsekmate`.
2. Upload in two rounds, because GitHub takes 100 files at a time: first the `docs` folder, then everything else, including the hidden `.github` folder. On a Mac, press Cmd+Shift+. in Finder to see it.
3. Settings > Pages > Deploy from a branch > `main`, folder `/docs` > Save.
4. After a minute the site is online. The camera needs this https address. Opening `index.html` by double-click will not work.

| App | Address |
|---|---|
| Start page with both | `https://adnlrms.github.io/tsekmate/` |
| TsekMate (teachers) | `https://adnlrms.github.io/tsekmate/app/` |
| TsekMate Admin | `https://adnlrms.github.io/tsekmate/admin/` |

## Android APKs
The Actions tab runs "Build the two Android apps" after each upload. When it is green, get `TsekMate.apk` and `TsekMate-Admin.apk` under Releases. They have different identities, so one phone can hold both.

**Installing from the browser is better for teachers.** That app updates itself. These APKs are signed with a test key that GitHub makes new for every build, so a newer APK refuses to install over an older one, and removing the old one erases its records. Teachers who use the APK must download a backup first. A permanent signing key fixes this and is also needed for Google Play.

## Division accounts (optional)
See `guides/admin-guide.md`.

## Change something
Teacher app: edit the file in `docs/app/`, then raise `VERSION` in `docs/app/sw.js` so installed devices update. TsekMate Admin always takes the newest files by itself.

## Test
`npm test` checks scoring, layouts and server rules. For the browser tests run `npm start`, then `python3 test/e2e.py`, `shapes.py`, `stress.py`, `camera.py`, `offline.py`, `screens.py`, `division.py`, `admin.py` and `two_apps.py` (Python with Playwright, OpenCV, Pillow and openpyxl, plus poppler and ffmpeg). Run `e2e.py` first: the others reuse its files.

## Other people's work used here
pdf.js by Mozilla (Apache 2.0), Tabler Icons (MIT), Archivo typeface (SIL OFL 1.1). The scanner and the PDF and Excel writers are our own code.
