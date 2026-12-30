# TsekMate: acceptance criteria
Status is filled in by QA (see QA-report.md).

**F1 Sheet in a few clicks.** As a teacher I pick a template, type a title and get a printable sheet.
- [x] DO 015 presets (ST 20/25/30, TE 40/50/60) and quick quizzes are one tap
- [x] Items, choices, sections, sets A-D, paper size, sheets per page, bubble size and sheet language can be changed with a live preview
- [x] The PDF prints true to size; learner-specific sheets carry name and class number already filled in
- [x] A design can be saved as my own template and reused
- [x] If the items do not fit, the app says how many do and what to change
- [x] Round, half-round, wave, heart and hand-arranged sheets can be made and scanned

**F2 Accurate scanning.** As a teacher I scan with the phone camera or upload photos/PDFs.
- [x] The sheet itself says which test it is; no need to choose the test first
- [x] Rear main lens is chosen, focus is continuous, torch and lens switch are offered where the device has them
- [x] Blurry, too-far or glary frames are refused with an instruction, never guessed
- [x] A live score needs agreement of at least two good frames
- [x] Unclear, erased, double or blank marks are listed for the teacher with the picture
- [x] Simulated phone photos: at least 99.9% of items read correctly or sent to review
- [x] Many images and multi-page PDFs can be uploaded together; two sheets in one picture are both read

**F3 Fast.** A frame is processed in under 150 ms on a laptop; the app opens offline.
**F4 Database.** Classes, tests, keys, templates, results and sheet pictures are stored, searchable, backed up, restored and synced.
**F5 Hard to hack.** Data at rest is encrypted; wrong password shows nothing; server never receives the password or learner data in clear; repeated guesses are locked out; no inline script can run.
**F6 Analysis.** MPS, descriptors, item difficulty and discrimination, distractors, reliability, least-learned items, class comparison and progress per learner; Excel and printable reports.
**F7 Installable** on Windows, Mac, Linux, Android, iPhone and iPad; works offline. (Chrome's install check passes. iPhone and the APK are not yet tried on a device.)
**F8 Usable by any teacher** on a 320 px phone up to a 1920 px screen, by touch, mouse or keyboard.

**F9 Admin console.** As a division administrator I run TsekMate from a page that has nothing to do with checking papers.
- [x] It is a separate page with its own sign-in; it has no classes, tests, keys or scanning
- [x] Administrator accounts are refused in the teacher app, and teacher accounts in the console
- [x] Teachers can be added from an Excel list, with usernames and temporary passwords made for them
- [x] Schools, results by school year, activity, system settings and server copies are managed there
- [x] Official templates reach teachers and come first under New test
- [x] The Android app contains no admin code
- [x] TsekMate and TsekMate Admin install as two apps with their own names, icons and windows
