# Triage

**A lightweight incident tracker for small engineering teams.** Report what's broken, move it through a clear workflow (open → investigating → monitoring → resolved), keep a timestamped timeline of every update, and see what needs attention on a live dashboard, including mean time to resolve (MTTR).

Built with the MERN stack: **MongoDB, Express.js, React and Node.js**.

![Dashboard](docs/screenshots/dashboard.png)

---

## Contents

- [The problem](#the-problem)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [API reference](#api-reference)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [AI development experience (Code0)](#ai-development-experience-code0)
- [Known limitations](#known-limitations)
- [Future improvements](#future-improvements)

---

## The problem

When something breaks in production, small teams usually coordinate in a busy chat channel. Updates get buried, nobody is sure whether an issue is still being worked on, and afterwards there's no clean record of what happened or how long it took to fix.

Triage gives each incident one place to live:

- a **severity** (SEV1–SEV4) so everyone knows how urgent it is,
- a **status** that can only move through a defined workflow,
- a **timeline** that automatically records status changes and edits, plus notes from teammates,
- a **resolution note** that is required before closing, so the root cause is always written down,
- a **dashboard** showing active incidents and how quickly the team resolves them.

## Features

**Accounts**
- Register and log in with email + password (passwords hashed with bcrypt, sessions with JWT)
- Session restored automatically on refresh; expired/invalid tokens log the user out
- Login and register are rate limited (20 attempts / 15 min per IP)

**Incidents**
- Report an incident with title, affected service, severity and impact description
- List with **filters** (status, "active", severity), **search** (title or service) and **pagination**; filters live in the URL so a view can be bookmarked or shared
- Detail page with full **timeline**: who did what, and when
- **Status workflow** enforced by the server. The UI only shows the moves that are allowed:

  | From | Can move to |
  | --- | --- |
  | open | investigating, resolved |
  | investigating | monitoring, resolved |
  | monitoring | investigating, resolved |
  | resolved | investigating (reopen) |

- **Resolving requires a resolution note** (root cause + fix); reopening clears the resolved time
- Edit details; severity changes are logged (e.g. "severity SEV3 → SEV1")
- Only the reporter can delete an incident

**Dashboard**
- Active incidents, active SEV1 count, resolved count, **mean time to resolve**
- Active incidents by severity and the most affected services, computed in one MongoDB aggregation

**Quality**
- Validation on both sides: instant feedback in the browser, strict Zod schemas on the API
- One consistent JSON error format with field-level details
- Loading, empty and error states on every page; responsive down to phone width
- Unit and integration tests for the API, unit tests for the frontend, GitHub Actions CI

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, React Router 7, Vite, plain CSS |
| Backend | Node.js (20.19+), Express 4 |
| Database | MongoDB with Mongoose 9 |
| Validation | Zod 4 (server), matching client-side checks |
| Auth & security | JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit` |
| Testing | Jest, Supertest, `mongodb-memory-server` (API); Vitest (frontend) |
| Tooling | GitHub Actions CI, Docker Compose (local MongoDB), Prettier, EditorConfig |

## Architecture

```mermaid
flowchart LR
  subgraph Browser["React app (client/)"]
    Pages["Pages & components"] --> ApiClient["api/client.js<br/>adds JWT, parses errors"]
  end

  ApiClient -- "JSON over HTTP" --> Routes

  subgraph API["Express API (server/)"]
    Routes["Routes"] --> MW["Middleware<br/>requireAuth · validate (Zod)"]
    MW --> Controllers["Controllers<br/>HTTP in / out"]
    Controllers --> Services["Services<br/>business rules"]
    Services --> Models["Mongoose models"]
    Errors["Central error handler"]
  end

  Models --> Mongo[("MongoDB")]
```

Each layer has one job:

| Layer | Responsibility | Example |
| --- | --- | --- |
| **Routes** | Map URL + method to a handler, attach middleware | `PATCH /api/incidents/:id/status` |
| **Middleware** | Authentication and input validation before any logic runs | `requireAuth`, `validate({ body: statusChangeSchema })` |
| **Controllers** | Read validated input, call a service, send the response | `incident.controller.js` |
| **Services** | Business rules that don't care about HTTP | "can this incident move from open to monitoring?" |
| **Models** | Data shape, schema-level validation, indexes | `Incident.js`, `User.js` |
| **Error handler** | Turn any thrown error into `{ error: { message, details } }` with the right status code | `errorHandler.js` |

**What happens when someone resolves an incident**

1. React calls `api.changeStatus(id, { status: 'resolved', note })`, which adds `Authorization: Bearer <token>`.
2. `requireAuth` verifies the JWT and loads the user.
3. `validate` checks the body with Zod: status must be valid, and a note is required when resolving. Bad input → `400`.
4. The controller calls `incidentService.changeStatus`, which checks the workflow (`statusFlow.js`). Not allowed → `409`.
5. The service sets `resolvedAt`, pushes a `status_change` entry to the timeline and saves.
6. The response is the full updated incident (including `allowedTransitions`), so the page re-renders with no second request.

### Project structure

```
triage/
├── client/                     React app (Vite)
│   └── src/
│       ├── api/client.js       every HTTP call in one place
│       ├── context/            AuthContext (current user, login/logout)
│       ├── hooks/useApi.js     loading / error / data for a request
│       ├── components/         forms, badges, timeline, status actions, route guards
│       ├── pages/              dashboard, incident list/detail/new, login, register
│       └── utils/              formatting, client-side validation, constants
├── server/                     Express API
│   ├── src/
│   │   ├── config/             env loading, MongoDB connection
│   │   ├── models/             User, Incident (with embedded timeline)
│   │   ├── validators/         Zod schemas for every request
│   │   ├── middleware/         auth, validate, notFound, errorHandler
│   │   ├── routes/             auth, incidents, stats, health
│   │   ├── controllers/        thin HTTP layer
│   │   ├── services/           incident rules, dashboard aggregation
│   │   ├── utils/              AppError, asyncHandler, statusFlow, escapeRegex
│   │   ├── app.js              builds the Express app (used by tests)
│   │   └── server.js           connects to MongoDB and starts listening
│   ├── scripts/seed.js         demo users + realistic incidents
│   └── tests/                  unit/ and integration/
├── docs/screenshots/
├── docker-compose.yml          local MongoDB
└── .github/workflows/ci.yml    runs all tests and the frontend build
```

### Data model

```
User      { name, email (unique, lowercase), password (bcrypt hash, never returned), createdAt }

Incident  { title, description, service, severity: SEV1–SEV4,
            status: open | investigating | monitoring | resolved,
            reportedBy → User, resolvedAt,
            timeline: [ { kind: created | status_change | edited | note,
                          message, from, to, author → User, createdAt } ],
            createdAt, updatedAt }
```

The timeline is **embedded** in the incident document because it is always read together with the incident and stays small (dozens of entries, not thousands). Indexes on `{ status, severity, createdAt }` and `service` support the list filters.

### Key decisions

- **The server owns the workflow.** The detail response includes `allowedTransitions`, so the UI never duplicates the rules and can't offer an illegal move.
- **Validate at the edge.** Zod schemas clean and check every body, query and URL param before controllers run; controllers only read `req.validated`.
- **Same error for unknown email and wrong password** on login, so the form can't be used to discover registered emails.
- **Search input is regex-escaped** before it reaches MongoDB, so text like `.*` is matched literally.
- **One aggregation for the dashboard** (`$facet`), instead of several round trips.
- **`app.js` is separate from `server.js`**, so tests can send requests to the app without opening a port or a real database.

## API reference

All responses are JSON. Successful responses look like `{ "data": ... }` (lists also include `meta`). Errors look like:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "service", "message": "Use a service slug like checkout-api" }]
  }
}
```

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | – | API and database status (`200` ok / `503` DB down) |
| `POST` | `/api/auth/register` | – | `{ name, email, password }` → `{ user, token }` |
| `POST` | `/api/auth/login` | – | `{ email, password }` → `{ user, token }` |
| `GET` | `/api/auth/me` | ✔ | Current user |
| `GET` | `/api/incidents` | ✔ | List. Query: `status` (`open`, `investigating`, `monitoring`, `resolved`, `active`), `severity`, `q`, `page`, `limit` (max 50) |
| `POST` | `/api/incidents` | ✔ | `{ title, description, service, severity }` |
| `GET` | `/api/incidents/:id` | ✔ | Incident + timeline + `allowedTransitions` |
| `PATCH` | `/api/incidents/:id` | ✔ | Any of `{ title, description, service, severity }` |
| `PATCH` | `/api/incidents/:id/status` | ✔ | `{ status, note }`; `note` required when `status` is `resolved` |
| `POST` | `/api/incidents/:id/updates` | ✔ | `{ message }`: adds a note to the timeline |
| `DELETE` | `/api/incidents/:id` | ✔ reporter | Delete (only the person who reported it) |
| `GET` | `/api/stats` | ✔ | Dashboard numbers: totals, active by severity, top services, MTTR |

| Status | When |
| --- | --- |
| `400` | Validation failed, malformed JSON, invalid id |
| `401` | Missing, invalid or expired token; wrong login |
| `403` | Logged in but not allowed (deleting someone else's incident) |
| `404` | Incident or route not found |
| `409` | Email already registered; status change not allowed by the workflow |
| `413` | Request body over 100 kB |
| `429` | Too many login/register attempts |
| `500` | Unexpected error (details hidden in production) |

<details>
<summary>Try it with curl</summary>

```bash
# Register and keep the token
TOKEN=$(curl -s -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Asha","email":"asha@example.com","password":"password123"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.token')

# Report an incident
curl -s -X POST http://localhost:4000/api/incidents \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Checkout API returning 502s","service":"checkout-api","severity":"SEV1","description":"Card payments failing for 20% of users"}'

# Try to resolve without a note -> 400
curl -s -X PATCH http://localhost:4000/api/incidents/<id>/status \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"resolved"}'
```

</details>

## Getting started

### Prerequisites

- **Node.js 20.19 or newer** (22 or 24 LTS recommended)
- **MongoDB**: any one of
  - a local install of MongoDB Community Server, or
  - Docker: `docker compose up -d` from the repo root, or
  - a free MongoDB Atlas cluster (copy its connection string)

### 1. Install

```bash
git clone https://github.com/<your-username>/triage.git
cd triage

cd server && npm install
cd ../client && npm install
```

### 2. Configure the API

```bash
cd server
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

Edit `server/.env`:

| Variable | Example | Notes |
| --- | --- | --- |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/triage` | or your Atlas connection string |
| `JWT_SECRET` | a long random string | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `1d` | how long a login lasts |
| `PORT` | `4000` | the React dev server proxies `/api` here |
| `CLIENT_ORIGIN` | `http://localhost:5173` | allowed CORS origin(s), comma-separated |

### 3. Add demo data (optional, recommended)

```bash
cd server
npm run seed
```

Creates two users and 10 realistic incidents. Log in with **`demo@triage.dev` / `demo1234`**.
⚠️ The seed script deletes existing incidents first. Don't point it at a database you care about.

### 4. Run

Two terminals:

```bash
# Terminal 1: API on http://localhost:4000
cd server
npm run dev

# Terminal 2: React app on http://localhost:5173
cd client
npm run dev
```

Open **http://localhost:5173**. Check the API directly at http://localhost:4000/api/health.

### Production build

```bash
cd client && npm run build      # static files in client/dist
cd ../server && npm start       # NODE_ENV=production hides internal error messages
```

If the API is hosted on a different origin, set `VITE_API_URL` (see `client/.env.example`) before building, and add the frontend URL to `CLIENT_ORIGIN`.

## Testing

```bash
cd server
npm test                  # all API tests
npm run test:unit         # fast, no database
npm run test:integration  # real HTTP requests against an in-memory MongoDB

cd ../client
npm test                  # frontend unit tests (Vitest)
```

> The first integration run downloads a MongoDB binary for `mongodb-memory-server` (around 100 MB), so it needs an internet connection and takes a minute. Later runs are fast. Tests never touch the database in your `.env`.

**What's covered**

| Suite | What it checks |
| --- | --- |
| `server/tests/unit/statusFlow` | every allowed and blocked status transition |
| `server/tests/unit/validators` | trimming/lowercasing, slug rule, resolution-note rule, query defaults and caps |
| `server/tests/unit/errorHandler` | each error type maps to the right status; 500s hide details in production |
| `server/tests/unit/app` | 404 JSON, malformed JSON, missing/tampered token, validation before DB, security headers |
| `server/tests/integration/auth` | register, duplicate email, bcrypt hashing, login, same error for wrong password/unknown email, `/me` |
| `server/tests/integration/incidents` | create, filters/search/pagination, sort order, 400 vs 404 ids, full workflow, blocked transitions, note required, reopen, edit logging, notes, delete permissions |
| `server/tests/integration/stats` | empty-state zeros, counts, top services, exact MTTR |
| `client/src/utils/*.test.js` | time/duration formatting, client-side validation |

GitHub Actions runs all of these plus the production build on every push (`.github/workflows/ci.yml`).

### Manual test checklist

Major workflows, checked in the browser:

- [ ] Register a new account → lands on the dashboard
- [ ] Log out, log back in; refresh the page → still logged in
- [ ] Wrong password → "Invalid email or password"
- [ ] Report an incident with an invalid service (`Checkout API`) → field error shown, nothing saved
- [ ] Report a valid incident → redirected to its detail page, timeline shows "reported this incident"
- [ ] Start investigating → Move to monitoring → Resolve without a note (blocked) → Resolve with a note
- [ ] Reopen the resolved incident → status back to Investigating, "Time to resolve" disappears
- [ ] Edit severity SEV3 → SEV1 → timeline shows "severity SEV3 → SEV1"
- [ ] Post an update from a second account → author shown correctly
- [ ] Second account cannot see the Delete button; reporter can delete
- [ ] Filter list by status/severity, search by service, paginate; refresh keeps the filters
- [ ] Dashboard numbers match the list; MTTR updates after resolving
- [ ] Stop the API → pages show "Cannot reach the server" with a retry button
- [ ] Visit `/incidents/123` → "Incident not found"

### Bugs found and fixed during development

| Bug | Cause | Fix |
| --- | --- | --- |
| Dashboard scrolled sideways on phones | CSS grid `1fr` columns can't shrink below the width of long, non-wrapping incident titles | Use `minmax(0, 1fr)` so the column can shrink and titles truncate with an ellipsis |
| Timeline line ran past the last entry into the "Post update" box | One vertical line was drawn for the whole list | Draw a short connector per entry and skip it on the last one |

## Screenshots

| Incident list with filters | Incident detail and timeline |
| --- | --- |
| ![Incident list](docs/screenshots/incidents.png) | ![Incident detail](docs/screenshots/incident-detail.png) |

| Resolving requires a note | Form validation | Mobile |
| --- | --- | --- |
| ![Resolve form](docs/screenshots/resolve-form.png) | ![Validation](docs/screenshots/form-validation.png) | ![Mobile dashboard](docs/screenshots/mobile-dashboard.png) |

## AI development experience (Code0)

I used the **Code0 VS Code extension** with a free OpenRouter model.

### 1. Debugging: integration tests couldn't connect to the test database

- **What I asked Code0:** "Why do only the integration tests fail with this, and how do I fix it?" (error: `Missing required sub-document 'driver' in the client metadata document`)
- **What Code0 did:** Looked through the project and the git diff, found that the `runtimeAdapters: { os }` option was missing from `mongoose.connect()` in the test helper, put it back and re-ran the tests.
- **What I checked:** Ran `npm test` myself: all tests pass. Code0's explanation of *why* the option is needed was vague, so I looked into it: the MongoDB driver loads Node's `os` module in a way Jest blocks, so we pass `os` in directly.
- **Result:** Integration tests pass again. A small unit test (`mongoHandshake.test.js`) makes sure this doesn't break again.

### 2. Understanding: what happens when an incident is resolved

- **What I asked Code0:** "Explain what happens, file by file, when a user resolves an incident."
- **What Code0 did:** Correctly explained the controller and service part: check the move is allowed, set the status and resolved time, add an entry to the timeline.
- **What I checked:** It skipped the earlier steps, so I traced them in the code myself: route → login check → validation (a note is required to resolve) → controller → service → response.
- **Result:** No code change; a clear picture of the full request flow.

### 3. Checking the Zod 3 → 4 upgrade

- **What I asked Code0:** "Check `src/validators/incident.schemas.js` for any leftover Zod 3 syntax and explain what changed in Zod 4."
- **What Code0 did:** Confirmed there was no old Zod 3 syntax left, which was right. Some of its explanations of the differences were not accurate.
- **What I checked:** Ran `npm audit` (0 vulnerabilities) and `npm test` (all passing).
- **Result:** Upgrade confirmed; no code change needed.

**Overall:** Code0 was good at finding and fixing a problem on its own, but its explanations sometimes needed checking, so I verified each answer against the code and the tests. I also used Claude (Anthropic) for the initial scaffolding, the dependency upgrades and debugging.

## Known limitations

- **One shared workspace.** Every registered user sees every incident; there are no teams, roles or admin users.
- **No real-time updates.** Teammates see each other's changes after a refresh, not live (no WebSockets).
- **Last write wins.** Two people changing the same incident at the same moment are not detected (no optimistic locking).
- **JWT in `localStorage`.** Simple and stateless, but readable by any script on the page if an XSS bug existed; an httpOnly cookie would be safer. Tokens can't be revoked before they expire.
- **Rate limiting is in memory**, so it resets on restart and isn't shared across multiple server instances.
- **Search is a case-insensitive regex** over title and service, fine at this scale but not a full-text search.
- **No password reset or email verification.**
- **Deleting a user** leaves their incidents in place, shown as "deleted user".

## Future improvements

- Sort the incident list by severity or last update
- Assign an incident to an on-call owner, with "my incidents" filter
- Live updates with WebSockets or Server-Sent Events
- Slack/email notification when a SEV1 is opened
- Post-mortem export (Markdown/PDF) built from the timeline
- Dockerfiles for the API and client, and a one-command `docker compose up` for the whole stack
