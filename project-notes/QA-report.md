# Test report, version 1.4.0, 30 December 2026

## New in 1.4.0: two separate apps
| Check | Result |
|---|---|
| TsekMate and TsekMate Admin installed in one browser | both installed; the admin app opens in its own window |
| The same try with 1.3.0 | both pages had one identity, so they were not two apps |
| A 1.3.0 device moving to 1.4.0 | update offered, classes kept, old offline copy removed |
| Both apps with the server off | both open; the admin app says it needs the internet |
| Files for the two Android apps | different names and identities; neither contains the other's code |

23 of 23 checks in `two_apps.py`. All earlier suites were run again at the new addresses and pass. Not tried: installing on Windows, Mac, Android or iPhone, and the finished APKs.

## Added in 1.3.0: separate admin console
| Check | Result |
|---|---|
| Admin console, from setup code to sign-out, and what the teacher then sees | 30 of 30, against a stand-in for Google's services |
| Nine console pages at 7 widths, 320 to 1920 px | no overflow or small targets |
| Teachers calling each of the 18 administrator actions directly | all refused |
| Administrators using the teacher app, or teachers using the console | both refused |
| 32 accounts created in one go | 7 seconds against the stand-in. Google's servers will be slower |

All earlier suites were run again and pass (table below). The scanner was not changed, so its accuracy tests from 1.2.0 still apply. The independent stress test covered 1.0.0 and 1.1.0, not this console.

## Independent stress test
A separate tester that did not build the app tried to break it, twice.

| Round | Version | Result |
|---|---|---|
| 1 | 1.0.0 | 3 critical and 9 serious problems. Do not use this version |
| 2 | 1.1.0 | Round 1 problems fixed. 11 more found, mostly with two or more devices |
| Final | 1.2.0 | All of the above were replayed: 42 of 42 checks pass. These final checks were run by the builder, using the tester's tools |

What was wrong in 1.0.0:
- A second learner with the same class number replaced the first learner's score.
- Scanning a sheet again undid the teacher's corrections.
- "Sign in again" after a password reset deleted scans that were not yet synced.
- A pasted 1-4 key could be read wrongly, renumbering a class moved scores, an unfinished Set B key gave a wrong MPS, and changing the design after scanning mixed up the answers.
- Failed saves gave no warning, and two open windows lost work.

One more problem was found and fixed while finishing 1.2.0: on the key screen, circles tapped after the first save were not stored. It never reached a delivered version.

## Reading accuracy (simulated photos)
| Test | Photos | Items read | Wrong without warning |
|---|---|---|---|
| Builder's simulator, 1.0.0 | 1,440 | 56,865 | 0 |
| Tester's harder simulator, 1.0.0 | 4,798 | 102,278 | 715, of which 635 were circled letters read as blank |
| Tester's harder simulator, 1.2.0 | 600 | 12,886 | 9, all circled or slashed letters read as blank |

- No sheet went to the wrong learner, set or test in any reading test.
- Version 1.2.0 shows blank items to the teacher, so those 9 would be seen unless that setting is turned off.
- In the last run, 104 of 12,886 items were sent to review without need.
- 493 of 656 sheets were read. The rest were refused, many on purpose: mirrored, badly cropped, or more sheets in one picture than can be read.
- In round 2, 14 wrong letters passed without warning in 70,434 items, only on very messy or creased sheets.

## Several devices
2,750 random histories on three devices, with scans, corrections, deletions, syncs in any order and some wrong clocks: every device ended with the same records. No paper was lost or counted twice unless the simulated teacher had deleted it or assigned it to two learners. If two devices correct the same item, the later one stays.

## Automatic checks
| Suite | Result |
|---|---|
| Scoring, statistics, layouts, joining, server rules, pasted lists | 45 of 45 |
| Stress test replay | 42 of 42 |
| Teacher journey, from set-up to restored backup | 32 of 32 |
| Round and hand-arranged sheets | 5 of 5 |
| Offline, hostile text, blocked scripts, idle lock, installability | 10 of 10 |
| Division accounts, two devices, reset, results | 9 of 9 (administrator steps moved to the console suite), against a stand-in for Google's services |
| Live camera, five sheets from a shaky video | 5 of 5, in about 6 seconds |
| 15 screens at 7 widths | no issues |

## Not tested
- A real phone camera, printer or pencil, Safari, Firefox
- The server on Google's own machines
- The finished APK. Google's build servers are blocked in this workspace

Check the first 30 real sheets by hand.

## Known limits
- One page per sheet, up to 150 items when they fit; no number-grid or matching items
- Reads only sheets made by TsekMate
- Sheet pictures stay on the device that scanned them
- An unnamed sheet scanned again on another day is asked about, because two learners can have equal answers
