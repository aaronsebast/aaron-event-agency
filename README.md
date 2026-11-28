# AARON · AI Event Production Agency

A free, open-source AI agency that helps one person produce a live event. Eight AI agents check the event every morning: ticket sales, artists, promotion, sponsors, the running order, crowd safety and the budget. Then the Event Producer agent audits their work, writes every task to a Google Sheet and emails a short brief saying what needs doing today.

It runs by itself on GitHub every day at 08:00 and costs nothing: GitHub Actions + the Gemini API free tier + Google Sheets and Gmail.

The example event, **Northern Lights Night** at Hall Saule in Riga on 19 December 2026, is made up so the agency has something realistic to work on. Every company and person in the data is fictional.

**[Website](https://aaronsebast.github.io/aaron-event-agency/)** · **[Live event dashboard](https://aaronsebast.github.io/aaron-event-agency/dashboard.html)** · [Setup guide](SETUP.md)

## The website

- **Company website**: what the agency does, the eight agents, how it works, pricing and contact.
- **Client portal** (sign in as `client` / `client123`): your events, a form to plan a new event, a live workspace where the agents run on your event, and every morning brief.
- **Admin portal** (sign in as `admin` / `admin123`): all clients and events, agent health, every run and the full ledger with filters and CSV export, integrations, and an architecture diagram.

The sign-in is a prototype that runs in the browser, so it's for demos, not real security. Live runs from the website use a Gemini key and the Google Sheet link that you enter once under **Connections**. They're saved only in that browser.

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
