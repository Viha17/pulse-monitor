<div align="center">

# Pulse

**Know when your website stops working.**

Pulse visits your websites and APIs around the clock, messages you on Discord or Slack when one goes down, and gives your users a public status page. Self-hosted, so the data stays yours.

![CI](https://github.com/Viha17/pulse-monitor/actions/workflows/ci.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)

</div>

![The Sites page: a red band says "Customer API is down" and why, with every site listed below](docs/sites.jpg)

<details>
<summary>The public status page</summary>

![The public status page with 90 days of history per service](docs/public-page.jpg)

</details>

<sub>Screenshots use demo data.</sub>

## How it works

1. You add a website or API by typing its address.
2. Pulse visits it on a schedule you choose, for example every minute.
3. One failed visit is ignored. After two in a row, Pulse records an outage and messages you.
4. When the site works again, Pulse closes the outage and tells you how long it lasted.

## Features

**Checks**
- Any HTTP(S) address, with a time limit, expected status code and text that must be on the page
- SSL certificates: a warning at 14, 7, 3 and 1 days before they expire
- Few false alarms: several failures in a row are needed, and if Pulse loses its own connection it doesn't blame your sites

**What you see**
- One plain sentence at the top: "Everything is working" or "Customer API is down", and why
- Per site: 24 hours of checks, a response-time chart, results over 24 hours, 7 and 30 days, and every outage
- "Checks have stopped" when the checker isn't running, instead of old results that look current

**Sharing and automation**
- A public status page with 90 days of history. It never shows addresses or error details
- Messages to Discord, Slack or any JSON webhook
- A REST API with a bearer token

## Architecture

```mermaid
flowchart LR
    subgraph Web["apps/web · Next.js"]
        D[Dashboard] --- S[Status page] --- A[REST API]
    end
    subgraph Worker["apps/worker · Node"]
        Sync[Scheduler sync] --> Q[(BullMQ queue)]
        Q --> C[Checker x N]
        C --> N[Alerts]
    end
    Web -- read/write --> PG[(PostgreSQL)]
    Sync -- active monitors --> PG
    C -- results, incidents --> PG
    Q <--> R[(Redis)]
    C -- HTTP / TLS --> T((Your sites))
    N --> X((Discord / Slack / Webhook))
```

| Package | Responsibility |
| --- | --- |
| `packages/core` | Drizzle ORM schema, migrations, DB client and alert formatting, shared by both apps |
| `apps/worker` | Schedules and runs checks, decides up or down, records incidents, sends alerts |
| `apps/web` | Next.js App Router dashboard, public status page and REST API |

## Design decisions

**The database is the single source of truth.** The web app never talks to Redis. Every 10 seconds the worker reconciles active monitors in Postgres with BullMQ job schedulers, adding, rescheduling or removing them. Creating, pausing or deleting a monitor in the UI therefore needs no extra wiring, and the worker recovers its schedule after a restart.

**BullMQ for scheduling instead of `setInterval`.** Repeatable jobs live in Redis, so they survive restarts. Concurrency is bounded, and you can scale to several worker processes without checking the same site twice.

**The up/down logic is a pure state machine** (`apps/worker/src/evaluate.ts`). It doesn't touch the network or the database, so it's fully covered by unit tests: threshold handling, alert-once-while-down, recovery events and certificate warnings.

**Stats are computed in SQL.** Uptime percentages use `count(*) filter (...)`, p95 uses `percentile_cont`, and the history bars and charts are bucketed in the database, so a page never loads thousands of raw checks. A composite index on `(monitor_id, checked_at desc)` keeps these fast, and the worker prunes raw checks older than `RETENTION_DAYS`.

**The public page shares one result.** Strangers open it, often all at once during an outage. Counting 90 days of checks for five sites (648,000 rows) takes about a second, so the result is kept in memory for 15 seconds and shared by every visitor. Changing a site clears it immediately.

**Results are written under a row lock.** A check can take seconds, and someone may pause or edit the site meanwhile. The worker re-reads the row with `SELECT ... FOR UPDATE` before saving, so it never overwrites a newer state, and it closes outages by current state rather than by transition, so pausing a site while it is down can't leave an outage open forever.

**Every page checks the login itself.** In the App Router a check in the shared layout is not enough: the page still renders and its data ends up in the redirect response. Each page calls `requireAdmin()` before loading anything. After five wrong passwords a visitor waits 15 minutes, with an overall limit for guessing spread over many addresses. Sessions are HMAC-signed httpOnly cookies, secrets are compared in constant time, and the REST API stays off until you set a key. **Without `PULSE_ADMIN_PASSWORD` the dashboard is open**, which is meant for local use only.

## Run it on your computer

Requirements: Node.js 22+ and Docker.

```bash
git clone https://github.com/Viha17/pulse-monitor.git
cd pulse-monitor
cp .env.example .env

docker compose up -d        # Postgres on :5433, Redis on :6380
npm install
npm run db:migrate
npm run build
npm start                   # web on http://localhost:3000 + worker
```

Open http://localhost:3000 and add your first site. Your sites are stored in your own database, never in this repository.

Working on the code? Use `npm run dev` instead: it reloads on every change, but is slower and needs much more memory.

## Put it on a server

Everything runs in Docker, and CI starts this exact setup on every push.

```bash
cp .env.example .env        # set PULSE_ADMIN_PASSWORD, PULSE_SECRET and optionally PULSE_API_KEY
docker compose --profile app up -d --build
```

This starts Postgres, Redis, the worker (which runs migrations on boot) and the web app on port 3000. Put a reverse proxy with HTTPS in front of it, such as Caddy or nginx. Postgres and Redis only listen on the server itself.

## REST API

Set `PULSE_API_KEY` and send it as a bearer token.

```bash
# List monitors
curl -H "Authorization: Bearer $PULSE_API_KEY" http://localhost:3000/api/monitors

# Create a monitor
curl -X POST http://localhost:3000/api/monitors \
  -H "Authorization: Bearer $PULSE_API_KEY" -H "Content-Type: application/json" \
  -d '{"name":"My API","url":"https://api.example.com/health","intervalSeconds":30,"keyword":"ok"}'

# Update / delete
curl -X PATCH  .../api/monitors/1 -H "..." -d '{"intervalSeconds":120}'
curl -X DELETE .../api/monitors/1 -H "..."
```

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/monitors` | List all monitors |
| `POST` | `/api/monitors` | Create a monitor |
| `GET` | `/api/monitors/:id` | Monitor plus its latest 50 checks |
| `PATCH` | `/api/monitors/:id` | Update any fields |
| `DELETE` | `/api/monitors/:id` | Delete a monitor and its history |
| `GET` | `/api/health` | Liveness and database check (no auth) |

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://pulse:pulse@localhost:5433/pulse` | Postgres connection string |
| `REDIS_URL` | `redis://localhost:6380` | Redis connection string |
| `PULSE_ADMIN_PASSWORD` | _(empty)_ | Dashboard password. **Set this before anyone else can reach Pulse** |
| `PULSE_SECRET` | _(password)_ | Key used to sign session cookies |
| `PULSE_API_KEY` | _(empty)_ | Enables the REST API |
| `RETENTION_DAYS` | `90` | Days of check history to keep (the status page shows 90) |
| `INTERNET_CHECK_HOSTS` | `1.1.1.1:443,8.8.8.8:443` | Tried when a site gives no answer, to tell "the site is down" from "Pulse is offline". Empty switches it off |
| `WORKER_CONCURRENCY` | `10` | Checks run in parallel per worker |

## Tech stack

TypeScript · Next.js 16 (App Router, Server Actions) · React 19 · Tailwind CSS 4 · PostgreSQL · Drizzle ORM · BullMQ · Redis · Zod · Vitest · Docker · GitHub Actions

## Roadmap

- [ ] Multi-region checks with quorum (only alert when several locations agree)
- [ ] TCP, ping and DNS monitors
- [ ] Email and Telegram alerts
- [ ] Maintenance windows
- [ ] Status page custom domain and branding
- [ ] Real-time dashboard over WebSockets / SSE

## License

[MIT](LICENSE)
