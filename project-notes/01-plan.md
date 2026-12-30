# TsekMate: plan by role
Test Scanning and Evaluation Kit: Mobile Assistant for TEachers. Size: large. Maintainer: ADN LRMS (edits HTML/JS, redeploys Apps Script, hosts on GitHub Pages).

1. **Architect.** Offline-first PWA of plain ES modules, no build step, so LRMS can edit and upload files directly. Scanner is our own code in a Web Worker (no 8 MB OpenCV). Optional server: Apps Script + Google Sheet, same as GIYA and SUKAT. One geometry file (`layout.js`) feeds the PDF, the preview and the scanner, so they can never disagree. Out of scope v1: numeric-grid items, multi-page sheets, learner portal.
2. **Tech lead.** Order: layout > pdf > omr > accuracy tests > crypto/vault > screens > cloud > PWA. Only third-party runtime code: pdf.js (Apache-2.0) loaded when a PDF is uploaded.
3. **UI.** A teacher's pencil case: pencil yellow for the one main action, graphite text, blue ballpen for links and selection, red pen for wrong answers. Navigation items are answer bubbles that get shaded. Archivo typeface. Light mode only.
4. **UX.** Table-first tool. Home answers "what still needs checking?". Scan is always one tap away and needs no setup.
5. **Copy.** Plain, exact, calm. "Item 14 looks erased. Which one?" not "Ambiguous detection".
6. **Main action.** Scan. Secondary: new test.
7. **SEO / 8. AI search.** Tool behind a password: title, description and icons only; robots allowed on the entry page, nothing else to index.
9. **Content.** Admin guide, teacher guide, privacy notice template, in-app help.
10. **Speed.** App shell under 170 KB gzipped, worker scanning, pdf.js lazy.
11. **Security.** See 11-security.md.
12. **Operations.** GitHub Pages; Actions builds the APK; server in the division's Google account; no running cost.
13. **Compatibility.** 320-1920 px, Chromium/WebKit/Firefox engines where available, touch/mouse/keyboard.
