# AARON · AI Event Production Agency

A free, open-source AI agency that helps one person produce a live event. Eight AI agents check the event every morning: ticket sales, artists, promotion, sponsors, the running order, crowd safety and the budget. Then the Event Producer agent audits their work, writes every task to a Google Sheet and emails a short brief saying what needs doing today.

It runs by itself on GitHub every day at 08:00 and costs nothing: GitHub Actions + the Gemini API free tier + Google Sheets and Gmail.

The example event, **Northern Lights Night** at Hall Saule in Riga on 19 December 2026, is made up so the agency has something realistic to work on. Every company and person in the data is fictional.

**[Website](https://aaronsebast.github.io/aaron-event-agency/)** · **[Live event dashboard](https://aaronsebast.github.io/aaron-event-agency/dashboard.html)** · [Setup guide](SETUP.md)

## The website

AARON is set up as an AI event production agency based in **Riga, Latvia**. The website is a working **demo**: checkout is simulated, no money is taken, and nothing is emailed to real venues, artists or guests.

- **Company site** (`index.html`): an animated WebGL hero, the 8 agents, the 3 automation modes, plans, FAQ, a small **AI assistant** (bottom right) and a **WhatsApp** button to reach AARON (+371 25449941).
- **Riga venue directory** (`venues.html`): clubs, bars, pubs, event halls, open-air spaces and arenas. *Listed* venues are real places with facts from public sources (each one names its source); their rents are **AARON estimates**, and capacities are marked as public or estimated. *Sample* venues are fictional, with `example.com` contacts, so the full booking flow can be tried end to end.
- **Buy a plan** (`app.html#/buy`, or "Book" on any venue): choose a plan, create an account, pick a venue from the directory, describe the event, choose Manual, Semi-automated or Fully automated, and pay. The checkout has an animated card, Apple Pay, Google Pay, PayPal and Baltic bank link, all simulated.
- **AI venue booking**: after payment the Venue agent writes a booking request to the chosen venue, with one-click **Approve** and **Decline** links (`venue-reply.html`). In the demo the email is never sent to a real venue: open it as the venue from the dashboard ("Open as the venue") and the dashboard updates when you answer.
- **Personal dashboard per customer**: a "Needs your attention" centre plus one page per agent:
  1. **Tickets & box office**: your own ticket shop, orders, refunds, door check-in by ticket QR, promo codes, forecast.
  2. **Contracts & riders**: contracts sent and chased automatically every 5 days, with an urgent alert after 2 tries.
  3. **Promo studio**: posts, stories, reel scripts, SMS, newsletters and press releases in EN/LV/RU, plus a poster with a QR code. The AI never posts for you.
  4. **Sponsors**: a pipeline board, AI fit scores, pitches and follow-ups.
  5. **Venue & run-of-show**: the venue booking status, a running order checked against the curfew, suppliers and a deadline checklist.
  6. **Crowd safety**: guards, entry lanes and queue time, a live capacity counter and an incident log.
  7. **Budget & finance**: costs, income, VAT, break-even and profit, with export to Google Sheets.
  8. **Producer & reports**: approvals, outbox, the daily report and the event-day final report.
- **Ticket shop** (`tickets.html?e=<event>`, in English, Latvian and Russian): every guest gets **their own ticket with a unique QR code**. The QR holds a signed link to `verify.html`, so any phone camera or Google Lens opens a page that says whether the ticket is valid. On the organiser's door device it also checks the ticket in, once. Buyers find their tickets again at `tickets.html?mine=1`.
- **Admin portal**: every customer, order and automated message, plus integrations.
- **Owner panel** (`owner.html`, private, not linked): orders, messages, customer workspaces and daily briefs from the Google Sheet, unlocked with the owner passphrase.
- **Languages:** the website switches between English, Latvian, Russian, Ukrainian, German, French and Spanish (`assets/lang-data.js`).
- **Daily emails** use the site's look: a dark card with an animated aurora header.

**Motion and personal style.** The public pages open with a short intro loader. Then a 3D particle cloud follows you down the page and changes shape for each section: a mirror ball, the AARON "A", a sound wave and a ring of light. In "Meet the team" you scroll past the eight agents as glass cards in 3D. There's also parallax, scroll reveals, spotlight borders on hover, ripples on buttons and a cursor that labels what it's pointing at. Visitors can choose an accent colour, a motion level (Cinematic, Calm or Off) and high-contrast text from the **Experience** button. Anyone whose device asks for reduced motion gets a still page.

**Brand & look (for plan buyers).** In the dashboard, Brand & look styles the customer's own ticket shop:
- theme: Midnight, Daylight or High contrast;
- accent colour, with a live contrast check;
- headline font and corner style;
- the top of the shop: 3D particles, light flow, poster art, their own photo or a plain colour;
- tagline and motion level;
- which details guests see: intro, parallax, 3D tilt, countdown, tickets left, line-up.

A live preview updates as they click. The same page sets up their dashboard: dark, light or high-contrast theme, accent, density, motion and which home cards show.

**Owner console (for AARON only).** Sign in on the private page `owner.html`. The default login is `admin123` / `admin123`; change it straight away in *Login & security*, because the default stops working the moment you set your own. From the console the owner can change anything:
- **Events:** edit any detail and ticket price, pause sales, cancel (buyers are emailed and refunded, tickets stop working at the door), or delete. Deleted events go to Trash for 30 days.
- **Customers:** add a customer together with their event, edit them, reset a password, pause an account (signs them out), or delete them.
- **Orders:** refund (the places go back on sale) or email the buyer.
- **Venues:** add, edit or hide venues in the directory everyone sees.
- **Reports:** download or email any event's reports, or download one workbook for the whole agency.
- **Trash, audit log and login:** restore deleted events, see every change made, and change the owner login.

Every change shows up at once in every open tab: the ticket shop closes when an event is cancelled, and the organiser's dashboard shows a notice. With the Google backend connected and the owner passphrase entered, changes also reach other devices within about two minutes.

**Reports for every organiser.** *Reports & Excel* in each dashboard has:
- the financial report as a real Excel file (summary with VAT split out, ticket tiers, sales channels, every order, costs, income, artists);
- the daily report and the to-do list.

Organisers can download any of them, have them emailed, or switch on a weekly Excel and to-do email. They can also reply **REPORT** (or **TODO**) to any AARON email and get it back within about 15 minutes. On the day of the event, the final report arrives with the workbook attached.

**Finding things.** Press **Ctrl+K** (or *Find* at the top) to jump to any page, event, customer or action. The assistant ("Ask AARON AI") knows the signed-in organiser's numbers. It answers questions like "how are sales?" or "what should I do next?", links straight to the right page, and can download or email the Excel report from the chat.

**Try it:** open `app.html#/demo` (or "Try the demo dashboard" on the log-in page) to see the example event's dashboard. There are no shared demo passwords. The agency admin is created per browser at `app.html#/admin-setup`. Accounts and events are stored in the browser; see [SECURITY.md](SECURITY.md) for what that means.

**Why not Python for the website?** GitHub Pages only serves static files, so Python can't run there. Python *can* run on GitHub Actions, but the agents already run there in Node and share one rule set with the website and the Apps Script backend. For a real launch, the natural next step is a small server (Python with FastAPI is a good choice) plus a payment provider such as Stripe or Montonio.

## The team

| # | Agent | What it does | Kit it's built on |
|---|---|---|---|
| I | Box Office Analyst | Ticket sales, pace, sell-out date, slow tiers | `ad-manager-employee` |
| II | Artist Liaison | Contracts, riders, travel, set-time clashes, money owed | `sales-employee` |
| III | Promo Writer | Posts, stories, newsletter and SMS, with no banned phrases | `social-media-employee` |
| IV | Sponsorship Lead | Cleans the lead list, scores brands, writes a pitch | `sales-employee` |
| V | Venue & Logistics Planner | Run-of-show that fits the 02:45 music cut-off | `gtm-engineer` |
| VI | Crowd Safety Planner | Guards, entry lanes, queue time, capacity | `customer-satisfaction-employee` |
| VII | Budget Controller | Profit and loss, extra costs, break-even date | `ad-manager-employee` |
| VIII | **Event Producer** (project manager) | Audits everything, links findings, writes the ledger, emails the brief | `chief-of-staff` |

The kits come from [markfulton/ai-employees](https://github.com/markfulton/ai-employees). Each one is installed in `employees/<role>/` with its `.installed.json` receipt. `agency.json` gives each agent its event job (its charter) and says who hands work to whom.

## How a run works

1. **Read.** The agency loads the event's files from `data/`.
2. **Compute.** Code works out every number exactly (`agency/core.js`): sold tickets, sell-out date, set overlaps, guards needed, queue time, break-even. The AI never does the maths.
3. **Write.** Each agent gets its job and those numbers and writes its part with Gemini. Findings flow on: the ticket forecast feeds the safety plan, the safety extras feed the budget, and the booking problems feed the new running order.
4. **Check.** Code checks the AI's output. Promo copy must include the ticket link and none of the banned phrases. The running order must not overlap and must end by 02:45.
5. **Audit.** The Event Producer approves or flags each output, connects the findings and lists next actions with owners and dates.
6. **Report.** Every task becomes a row in the Google Sheet: `Timestamp | Agent Name | Task Performed | Output Status`. The brief is emailed, and the run is saved to `docs/data/latest.json` (dashboard) and `runs/` (history).

```
data/ ─► code (exact maths) ─► 7 AI agents ─► code checks ─► Event Producer ─┬─► Google Sheet ledger
                                                                             ├─► email brief (Gmail)
                                                                             └─► dashboard (GitHub Pages)
```

## What's in the repo

```
agency/            the agency: core.js (maths), agents.js (roles + prompts), llm.js (Gemini/Claude),
                   brief.js (email), data.js, run.js (one full run), examples.json (dry-run outputs)
data/              the event: brief, ticket sales, bookings, venue rules, budget, sponsor leads
apps_script/       Code.gs, the Google Sheet + email bridge
.github/workflows/ daily-agency.yml (every day 08:00), hire-team.yml (installs the kits)
docs/              the dashboard website (GitHub Pages) and the latest run
runs/              one JSON file and one email copy per day
employees/         the eight installed AI employee kits with .installed.json receipts
scripts/           hire_team.sh / .ps1, build_dashboard.js
tests/             checks that the maths and the code checks are right (run before every daily run)
agency.json        the team: roles, kits, charters, hand-offs
```

## Run it locally

```bash
node --test tests/*.test.js   # the maths
node agency/run.js            # a dry run with the prepared example (no key needed)
GEMINI_API_KEY=... node agency/run.js   # a real run
```

Needs Node 20 or newer, with no packages to install.

## Licence

MIT. Use it for your own events.
