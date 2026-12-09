# Setup guide

About 15 minutes, all free. You need a GitHub account and a Google account (any Gmail works).

When you're done:
- the agency runs by itself **every morning at 08:00** (Riga time) on GitHub's servers, with your laptop off
- every task is written to **your Google Sheet**
- the Event Producer's brief arrives **in your Gmail inbox**
- the dashboard website shows the latest run

---

## 1. Put the code on GitHub

Create a new **public** repository called `aaron-event-agency`. Leave it empty: no README, no licence.

Then upload this folder. The easiest way is the command line (or GitHub Desktop, which does the same):

```bash
cd aaron-event-agency
git init
git add -A
git commit -m "AARON AI Event Production Agency"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/aaron-event-agency.git
git push -u origin main
```

> **Uploading in the browser instead?** GitHub's web upload takes at most 100 files at a time, and the `employees/` folder has several hundred. Upload everything except `employees/`, then go to **Actions → Hire the team → Run workflow**. That installs the eight kits on GitHub and commits them for you. Make sure the hidden `.github` folder got uploaded too. If it didn't, create the two files in `.github/workflows/` with **Add file → Create new file** and paste their contents.

## 2. Get a free Gemini API key (2 minutes)

1. Go to **https://aistudio.google.com/apikey** and sign in with your Google account.
2. Click **Create API key** and copy it. Keep it private.

## 3. Connect the Google Sheet and email (5 minutes)

1. Go to **https://sheets.new** to create a sheet. Call it `Aaron Event Agency · Ledger`.
2. In the sheet, open **Extensions → Apps Script**.
3. Delete the code you see, paste in everything from `apps_script/Code.gs`, and change this line to your own secret word:
   ```js
   const TOKEN = 'CHANGE-ME-to-a-long-random-secret';
   ```
   Something like `northern-lights-7Kq29xP`. Click **Save**.
4. In the toolbar, choose the function **setup** and press **Run**. Google asks for permission:
   **Review permissions → your account → Advanced → Go to … (unsafe) → Allow**.
   This is normal for your own scripts. It needs permission to edit the sheet and send email as you.
5. Optional: choose **sendTestEmail** and press **Run**. You should get a test email within a minute.
6. Click **Deploy → New deployment**. Click the gear icon and choose **Web app**, then set:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click **Deploy** and copy the **Web app URL** (it ends with `/exec`).
7. Paste that URL into a new browser tab. You should see `{"ok":true,...}`. That means the bridge is live.

> **Who gets the email?** By default it goes to the Google account that owns the sheet. To send it somewhere else, put the address in `EMAIL_TO` in Code.gs. After any change to Code.gs, go to **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**, or the old code keeps running.

## 4. Add the secrets on GitHub

In your repository: **Settings → Secrets and variables → Actions → New repository secret**. Add:

| Name | Value |
|---|---|
| `GEMINI_API_KEY` | the key from step 2 |
| `SHEET_WEBHOOK_URL` | the web app URL from step 3 (ends with `/exec`) |
| `SHEET_TOKEN` | the same secret word you put in Code.gs |
| `SHEET_URL` | *(optional)* the normal link to your Google Sheet, so the email links to it |

Secrets are hidden. Nobody can read them, including people who can see the public repo.

## 5. Turn on the dashboard website

**Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder: `/docs` → Save.**

After a minute or two it's live at `https://YOUR-USERNAME.github.io/aaron-event-agency/`.

## 6. First run

1. Open the **Actions** tab. If GitHub asks, click **I understand my workflows, go ahead and enable them**.
2. Click **Daily agency run → Run workflow → Run workflow**.
3. Wait about 1–2 minutes for the green tick. Then check that:
   - the Google Sheet has **9 new rows** in the Ledger tab
   - the **brief is in your inbox** (check spam the first time and mark it "Not spam")
   - the dashboard shows the new run (refresh after a minute or so)

That's it. From now on it runs **every day at 08:00** by itself.

---

## Good to know

- **Timing.** GitHub's scheduler can start a few minutes late on busy mornings. That's normal.
- **It keeps itself awake.** GitHub pauses scheduled runs in a public repo after 60 days with no activity. Every run commits its results, so that doesn't happen.
- **Moving numbers.** `SIMULATE_SALES: "1"` in `.github/workflows/daily-agency.yml` adds a day of made-up ticket sales before each run, so every morning's brief is different. When you use real data, set it to `"0"`.
- **Your own event.** Replace the files in `data/` (brief, ticket sales export, bookings, venue rules, budget, sponsor leads). The agents read whatever is there.
- **Run it on your computer.** Install Node 20+, copy `.env.example` to `.env` and fill it in, then run `node agency/run.js`. With no key it does a **dry run** using the prepared example, which is handy for testing the Sheet connection.
- **Claude instead of Gemini.** Add an `ANTHROPIC_API_KEY` secret and remove `GEMINI_API_KEY`. This one is paid, not free.

## If something goes wrong

| What you see | Fix |
|---|---|
| Run is red: *Gemini rejected the API key* | Check the `GEMINI_API_KEY` secret: no spaces, the full key. |
| *wrong token* | `SHEET_TOKEN` on GitHub must match `TOKEN` in Code.gs exactly. If you changed Code.gs, deploy a **new version**. |
| *not JSON (is the web app deployed with access "Anyone"?)* | Redeploy the web app with **Who has access: Anyone**, and use the `/exec` URL, not `/dev`. |
| Brief not in the inbox | Look in **Spam**. Gmail often files a new automatic sender there. Open it, click **Report as not spam**, and add a filter for `subject:"Producer's brief"` with **Never send it to Spam**. |
| Ledger fills but no email | Run **sendTestEmail** in Apps Script and look for errors. Check your spam folder. |
| *HTTP 429* | The free Gemini limit was hit. The agency already waits and retries; just run it again later. |
| Dashboard still shows old data | Pages takes a minute to update after each run. Refresh with Ctrl+F5. |

---

## Website v3: backend update (security)

Version 3 of the Apps Script changes how the website talks to it. **The website no longer uses your secret word.** `TOKEN` is now an admin secret used only by GitHub Actions (`SHEET_TOKEN`); the browser calls a short list of public, rate-limited actions instead.

1. Open your sheet → **Extensions → Apps Script**.
2. Select everything in `Code.gs` and paste the new `apps_script/Code.gs` from this repo over it.
3. Put your own values back at the top: `TOKEN` (the same as `SHEET_TOKEN` on GitHub) and `EMAIL_TO`. Leave `DEMO_MODE = true`: every email then goes to you (the owner), with the intended recipient in the subject, so no real artist, sponsor, guest or venue is ever emailed from the demo.
4. Optional, for live AI on the website without putting a key in any browser: **Project Settings → Script properties → Add**: `GEMINI_API_KEY` = your Gemini key.
5. For your private **owner panel** (`owner.html`, not linked anywhere on the site): add the script property `OWNER_PASSPHRASE` with a passphrase of at least 12 characters. Open `owner.html`, paste the web app URL and that passphrase, and you'll see every order, message, customer workspace and daily brief from the sheet, from any device. Five wrong tries lock it for 15 minutes.
6. Choose **setup** → **Run** and allow the permissions. It adds the tabs Orders, Messages, Finance and Workspaces, and a daily trigger at about 09:00 Riga time.
7. **Deploy → Manage deployments → ✏️ → Version: New version → Deploy.** The URL stays the same.
8. On the website: log in → **Settings → Connections**. Paste only the web app URL and press **Save & test** (it should say *backend v3*), then switch on **Cloud automation**. A Gemini key typed there is kept for that browser tab only.

If you typed the secret word into the website before v3, change `TOKEN` in Code.gs and `SHEET_TOKEN` on GitHub to a new value: anything that was in a browser should be treated as seen.

Without step 8, everything still works in the browser: messages are marked *Simulated* instead of being sent.

---

## Backend v5: owner console sync, Excel reports, "reply REPORT"

1. Paste the new `apps_script/Code.gs` over the old one, put your `TOKEN` and `EMAIL_TO` back in, and save.
2. In Apps Script go to **Project Settings → Script properties** and add `OWNER_PASSPHRASE`, a long phrase of 12+ characters that only you know. It's separate from your console password.
3. Run **setup** once. It adds the **Config** tab and a trigger that answers REPORT emails every 15 minutes. Google asks for one new permission: reading your Gmail inbox. The script only looks at unread emails with "report", "todo" or "to-do" in the subject from the last 3 days, and only answers organisers' registered addresses.
4. Go to **Deploy → Manage deployments → ✏️ → New version → Deploy**.
5. On the website, open `owner.html`, sign in, and go to **Login & security**:
   - change the default `admin123` login;
   - type your `OWNER_PASSPHRASE` and press **Save & test**. From then on, your edits, cancellations and venue changes are saved to the Sheet, and other devices pick them up.
6. Optional: put your web app URL in `docs/assets/site-config.js` (`window.AARON_BACKEND = "https://script.google.com/macros/s/…/exec"`). Then every visitor's browser can read cancelled events and venue changes, not just browsers where someone pressed *Save & test*.

**How live updates work.** In the same browser, every open tab updates the moment something is saved. Other devices check Google every 2 minutes and whenever the tab comes back into view. It isn't instant there, because a free Google Apps Script has a daily run-time limit, and checking every few seconds from every open page would use it up. For instant updates on every device, a real launch would move to a server with a database and websockets.
