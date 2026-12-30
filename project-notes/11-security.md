# Security notes
| Risk | What protects against it |
|---|---|
| Lost or shared phone | Records and pictures are AES-256-GCM encrypted. The key is locked by the password (PBKDF2-SHA-256, 600,000 rounds) and by a 24-character recovery code. The app locks itself when idle |
| Guessing the password | Device: waits of 30 seconds, doubling, after 5 wrong tries. Server: 15-minute lock after 5 |
| Breach of the Google account or Sheet | Backups there are sealed on the teacher's device. Passwords never reach the server; it stores a salted, peppered HMAC of a derived value. Session tokens are stored only as hashes and last 12 hours |
| A teacher opening the admin console | The page can be opened by anyone, but it shows nothing without an administrator account. The server checks the role on every request |
| A stolen or unattended administrator device | The console keeps no learner records. Its sign-in ends when the tab closes, after 15 idle minutes (adjustable) or after 12 hours |
| Temporary passwords left unused | They expire after 14 days (adjustable) and must be changed at first sign-in |
| A harmful template reaching teachers | The server rebuilds each template from known fields and refuses the rest |
| An administrator hiding a change | Every administrator action is logged. The log can still be edited by whoever owns the Google Sheet |
| Script injection through names or titles | Text is never inserted as HTML. The Content Security Policy blocks inline scripts, eval and every site except Google's script servers |
| Formula injection in Excel or Sheets | Text cells are written as text |
| Swapped or altered records | Each record is sealed to its own ID; altered data fails to open |
| Lost updates between devices | Revision check on the server. Each answer, learner and key set is joined on its own, so two devices can correct one sheet. If both change the same item, the later change stays |
| Two windows open at once | The newer window takes over and the older one closes after saving |
| Damaged or altered records | Checked when opened and set aside, with a message |
| Wrong scores | 12-bit checksum and edge-mark check on every sheet, two agreeing camera frames, doubtful marks go to the teacher |

## Limits to know
- No system is unhackable. Someone with the password, or malware on an unlocked device, can read what the teacher can read.
- Someone who knows a username can block sign-in from new devices for 15 minutes by guessing. Devices already used by the teacher still work.
- The device wait slows people, not a specialist who copies the disk. A long password is what stops that.
- The file of new usernames and passwords is not encrypted. Delete it after handing the rows out.
- An administrator can see names, schools and class results, but not learner records.
- GitHub Pages cannot send a header against framing by other sites. Use a host that sends `X-Frame-Options: DENY` if that matters to you.
- The privacy notice in the app is a template. Have the division's Data Protection Officer review it (RA 10173).
