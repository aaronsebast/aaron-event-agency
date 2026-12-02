# Security in the AARON demo

AARON's website is a **static demo on GitHub Pages**. There is no server of its own: accounts, events, orders and sessions live in each visitor's browser (localStorage), and an optional Google Apps Script backend sends email and keeps a ledger. This page says plainly what is protected and what can't be without a real server.

## What is in place

- **No shared or default passwords.** The example dashboard opens with "Try the demo" (`app.html#/demo`). The admin account is created per browser at `app.html#/admin-setup`.
- **Passwords** are hashed with PBKDF2-SHA256 (210,000 rounds, random salt per account), need at least 10 characters, and older hashes are upgraded at the next log-in.
- **Log-in throttling:** after 5 wrong tries the form locks, doubling each time up to 15 minutes.
- **Sessions** are random IDs with an expiry (8 hours, or 14 days with "keep me signed in"), so editing the stored session alone no longer makes someone admin.
- **No secrets in the browser.** The Apps Script `TOKEN` is used only by GitHub Actions. A Gemini key typed into the website stays in that tab (sessionStorage) and is forgotten when it closes. The safer option is the `GEMINI_API_KEY` script property, which never reaches a browser. Keys saved by older versions are wiped on load.
- **Backend (v3):** browsers can only call a few public actions, each rate-limited. Workspaces need their own random key. `DEMO_MODE` sends every email to the owner only, and `ping` no longer reveals the owner's address.
- **Owner panel** (`owner.html`): not linked from the site and marked noindex. Its all-device data comes from the Apps Script, which checks the `OWNER_PASSPHRASE` script property on every request and locks for 15 minutes after 5 wrong tries. The passphrase is kept for that browser tab only. The "This browser" side needs the admin passphrase.
- **Content Security Policy** on every page: scripts only from this site, no inline scripts or handlers, and network calls only to Google Apps Script and the Gemini API. All user text is escaped before it's shown.
- **Personal data:** the owner's email address was removed from the public run files (`runs/`, `docs/data/latest.json`) and from new runs. Older copies remain in git history. Rewriting history is a separate decision for the repo owner.
- **Honest demo data:** the example event and its sales are labelled as simulated everywhere they appear.

## What can't be secured without a server

- **Whoever controls a browser controls its data.** Someone can edit localStorage, so they can make themselves admin *in their own browser*, change their own orders, or mark their own tickets as checked in. They can't reach anyone else's data, because there is none on a shared server.
- **Ticket QR signatures use a public key.** The QR link is signed (HMAC-SHA256), so a typo'd or casually edited link shows "not valid", but the key has to ship with the website, so a determined person could forge one. Check-in ("already used") only works on the device that holds the event, which is the organiser's door device.
- **Payments are simulated.** No card data leaves the page and nothing is charged.
- **The venue reply page** works on the organiser's device in the demo, because the request is stored there.

## Before a real launch

1. Move accounts, sessions, orders and tickets to a server with a database (for example Python and FastAPI, or Node).
2. Sign tickets on the server with a secret key, and check in against the server so "already used" works on every door device.
3. Use a payment provider (Stripe, or a Baltic one such as Montonio) with hosted card fields.
4. Send venue requests and guest emails from the server, with `DEMO_MODE` off only once that's in place.
5. Add password reset by email, and consider rewriting git history to remove the old email address.

Found a problem? Message AARON on WhatsApp: +371 25449941.
