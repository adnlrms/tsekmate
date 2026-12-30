# TsekMate: administrator guide
For the LRMS person who runs TsekMate. Use a Google account owned by the division.

## A. Set up the server (once, about 15 minutes)
Skip this if teachers will use TsekMate without accounts.
1. In Google Drive make a new Google Sheet named **TsekMate Server**.
2. Extensions > Apps Script. Delete what is there, then paste all of `server/Code.gs`.
3. Project Settings (gear) > tick **Show "appsscript.json"**. Open that file and paste `server/appsscript.json`.
4. Choose the function **setup** at the top and press **Run**. Allow the permissions it asks for.
5. Open **Execution log** and copy the **setup code**. It works only once.
6. Deploy > New deployment > Web app. Execute as **Me**, access **Anyone**. Deploy, then copy the address that ends in `/exec`.
7. In `docs/app/config.js` paste the address between the quotes after `server:`. Raise `VERSION` in `docs/app/sw.js`. Upload both files.
8. Open the admin console: your TsekMate address with `admin/` at the end, for example `https://adnlrms.github.io/tsekmate/admin/`.
9. Press **First administrator? Use the setup code** and fill in the form. You are signed in at once.

"Access: Anyone" only lets the apps reach the server. Every action still needs a signed-in account.

## B. The admin console
**TsekMate Admin** is its own app with a dark icon. Open its address, then press **Install TsekMate Admin** on the sign-in page, or use the install icon in the address bar. On iPhone: Safari, Share, Add to Home Screen. It can sit beside the teacher app on the same device.

The console is only for running TsekMate. It has no classes, exams, answer keys or scanning, and it keeps no learner records on your device. Administrator accounts do not work in the teacher app, and teacher accounts do not work here. **If you also teach, make yourself a second account as a teacher.**

| Page | What you do there |
|---|---|
| Overview | See what needs attention: expired passwords, accounts without a school, no recent server copy |
| Accounts | Add, edit, reset or deactivate teachers and administrators |
| Schools | Keep the list of schools, IDs and districts |
| Results | Filter MPS by school year, district, school, grade, subject, type and term. Download Excel |
| Templates | Publish official answer sheets |
| Activity | See who did what, and when |
| Settings | Division name, sign-in notice, password rules, submissions, server copy |

### Start in this order
1. **Settings:** type the division name and the data privacy contact.
2. **Schools > Add schools:** paste the names from Excel. School ID and district are optional.
3. **Accounts > Add from Excel:** paste names and schools. Check the list, then create the accounts.
4. **Download the list of passwords at once.** They cannot be shown again. Give each teacher only their own row, then delete the file.
5. **Templates > New template**, if every school should use the same sheet.

### Accounts
- **Forgot password:** press the key icon beside the name. The teacher signs in with the new temporary password **and their recovery code**. Without that code nobody can open their old work, including you.
- **Temporary passwords** stop working after 14 days. Change this in Settings.
- **Teacher moved to another school:** press the pencil icon and choose the new school. Earlier results stay with the old school.
- **Teacher left:** press the lock icon to deactivate the account. Nothing is deleted.
- **Too many tries:** the account opens again by itself after 15 minutes, or at once if you reset the password. A device the teacher has used before is counted separately, so strangers cannot lock the teacher out of it.
- **Keep two administrators**, so one can reset the other's password.

### Official templates
Teachers see them first under New test. They receive a new or changed template the next time their app syncs. Hiding or removing one does not affect tests already made with it. A teacher can still change the design after choosing it.

## C. Results
Only class totals arrive, never learner names. School years start in June, based on the date of the test. If a teacher sent something by mistake, press the bin icon to remove it. To stop new results after a reporting period, turn off **Accept submissions** in Settings.

## D. Backups
- Teachers' work is saved as locked files in the Drive folder **TsekMate sealed backups**. The server also keeps one copy a day for 30 days.
- **Settings > Make a copy now** saves a copy of the whole Sheet in the same folder. Do it monthly. The 12 newest copies are kept.
- To use a copy, paste its rows back into the original **TsekMate Server** sheet. **Do not delete the original sheet:** passwords work only with a secret stored in its Apps Script project.
- To bring back an older copy for one teacher: find the teacher's `id`, `file` and `rev` in the Users tab. In Drive, open the dated file (`id.date.sealed`) and copy all its text into the file whose address contains `file`. Then raise `rev` by 1.

## E. When something breaks
| Problem | What to do |
|---|---|
| "The division server is not answering" | Open the `/exec` address. It should show `"ok":true`. If not: Deploy > Manage deployments > Edit > New version |
| You changed Code.gs and nothing happened | Same step. A change is live only after a **new version** is deployed |
| Someone else used an account | Reset its password. That ends every open session |
| The console says the server was updated but not set up | Run **setup** once in Apps Script |
| The browser offers only one of the two apps, or opens the wrong one | That browser still has an older TsekMate. See part G |
| The camera does not open for anyone | The address must start with https |

## F. Updating the server
1. Make a copy of the **TsekMate Server** sheet.
2. Paste the new `server/Code.gs` over the old one and save.
3. Run **setup** once. It adds the new tabs and columns and keeps every account.
4. Deploy > Manage deployments > Edit > **New version** > Deploy. The address stays the same.

## G. Moving from version 1.3.0 or older
The teacher app moved from `/tsekmate/` to `/tsekmate/app/`.
1. Copy your server address from the old `docs/config.js` to the new `docs/app/config.js`.
2. Upload the new files. In the repository you may delete these old ones: `docs/config.js`, `docs/manifest.webmanifest`, `docs/css`, `docs/fonts`, `docs/icons`, `docs/js`, `docs/vendor`, `assets` and `capacitor.config.json`. **Keep `docs/sw.js` and `docs/start.js`.**
3. On each device, open TsekMate and press **Update** when asked. Classes, tests and scores stay.
4. Install the app again from the new address, then remove the old icon. **Download a backup first.** On a computer or Android, do not tick "delete data". On iPhone, removing the old icon erases what it saved, so restore the backup in the new one.

## H. Costs
None. GitHub Pages and Apps Script are free at this size. Google limits how long scripts may run each day, so watch the Apps Script dashboard if hundreds of teachers join.
