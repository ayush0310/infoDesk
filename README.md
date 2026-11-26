# Hospital Patient Info Desk

A web-hosted, **purely informational** guide for hospital patients. A new patient scans a QR code at
the entrance and the site walks them through what to do and where to go (ABHA, Scan & Share,
registration, vitals, doctor, tests and payment, pharmacy), with floor-plan maps, the hospital's
facilities, and the doctors available today.

- No patient login, no patient data stored, no payments processed, no HMIS integration.
- Hinglish (Roman script) for patients; every text field is language-keyed (`{ "hi-Latn": "…" }`)
  so more languages can be added without schema changes.
- Built for cheap Android phones on patchy data: pictographic, ~92 KB of JavaScript (gzipped) on
  first load, installable PWA that keeps working offline after the first visit.
- Multi-tenant-ready (every table has `hospitalId`), deployed single-tenant via `HOSPITAL_SLUG`.

Currently seeded hospital: **Sadar Hospital, Ramgarh** (see [Seed data](#seed-data) for what is
still needed from the hospital). Guides for staff: [docs/content-guide.md](docs/content-guide.md)
and [docs/floor-plans.md](docs/floor-plans.md).

## Contents

- [Quick start](#quick-start-docker--one-command)
- [Architecture](#architecture)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [Seed data](#seed-data)
- [Public API](#public-api) · [Admin app](#admin-app)
- [Deploying](#deploying) · [HTTPS](#https) · [Updating](#updating) ·
  [Node hosting service](#on-a-node-hosting-service-one-service-no-docker)
- [Backups and restore](#backups-and-restore)
- [Adding a new hospital](#adding-a-new-hospital)
- [Quality checks and CI](#quality-checks-and-ci)
- [Troubleshooting](#troubleshooting)

## Quick start (Docker — one command)

Requires [Docker Desktop](https://www.docker.com/products/docker-desktop/) (on Windows it needs
WSL 2: `wsl --install` in an admin terminal, then restart).

```bash
cp .env.example .env    # then set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD and JWT_SECRET
docker compose up --build
```

- Patient app: http://localhost
- Admin app: http://localhost/admin (log in with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`)
- API health: http://localhost/api/health

On start the API applies database migrations, seeds the hospital if it doesn't exist (it never
overwrites existing data) and creates the first super admin from `.env`.

## Architecture

```
phone ──► nginx (:80 / :443)
            ├── /api/*, /media/*  ──► api      Express 5 + Prisma 7 (apps/api) ──► PostgreSQL
            ├── /admin/*          ──► admin    React app for staff (apps/admin)
            └── /*                ──► patient  React PWA for patients (apps/patient)
```

| Folder            | What                                                                       |
| ----------------- | -------------------------------------------------------------------------- |
| `apps/api`        | Express API, Prisma schema + migrations, seed and admin scripts            |
| `apps/patient`    | Patient PWA (React, Vite, Tailwind, Leaflet)                               |
| `apps/admin`      | Admin app (React, Vite, Tailwind, Leaflet-Geoman), served under `/admin`   |
| `packages/shared` | Types, Zod schemas, pictogram mapping, availability + journey engine       |
| `infra/`          | Dockerfiles, nginx configs, certbot webroot                                |
| `e2e/`            | Playwright tests (patient journey on a 360 px phone, maps, offline, admin) |
| `docs/`           | Guides for content editors and floor plans; source floor-plan PDFs         |

Key design decisions:

- **Text is `LocalizedText` JSON**, e.g. `{ "hi-Latn": "Registration counter pe jaayein" }`.
  `t(text, lang)` from `@infodesk/shared` falls back to `hi-Latn`. Patient UI labels have Hinglish
  defaults in `packages/shared/src/ui-strings.ts`; hospitals can override any of them.
- **Journeys and reusable modules** (ABHA creation, Scan & Share, Payment) share one table
  (`JourneyFlow.kind`) and one node/edge structure. A `module_ref` node runs a module, then
  continues along its single outgoing edge. The engine is `packages/shared/src/journey.ts`;
  `validateFlows()` there is used by both the journey editor and the API, so a broken journey
  can't be saved.
- **Journey URLs** are `/journey/<flow>/<node>`, so a QR code at a counter can open the journey
  mid-way (e.g. `/journey/new-patient/tests` at the doctor's door). Progress is kept in the
  browser (`localStorage`), so reopening the site resumes.
- **"Available today"** = active + OPD scheduled on today's weekday + not on leave, computed in the
  hospital's timezone (default `Asia/Kolkata`). See `packages/shared/src/availability.ts`.
- **Maps** use Leaflet with the floor-plan image as the base layer (`CRS.Simple`), loaded only when
  a map is shown. Pins and route points are stored as % of the plan image, so replacing a plan
  with a sharper copy of the same drawing keeps them in place. Routes are pre-drawn per pair of
  places; the patient app uses the route from "you are here" (set by a `/?loc=<qrSlug>` QR code or
  the last journey step), else from an entrance. A graph (`PathNode`/`PathEdge`) can generate
  routes later without changing the `Route` table.
- **Media columns store keys** (`hospitals/<slug>/floors/ground.webp`), never URLs; the storage
  driver (local disk or S3/Cloudflare R2) turns keys into URLs.
- **Pictograms** come from one mapping file, `packages/shared/src/pictograms.ts` (Health Icons, CC0,
  plus a few Material Symbols, Apache-2.0). `npm run pictograms` writes each icon to
  `apps/*/public/pictograms/<key>.svg`, the same files you print for door signs.
- **Caching and offline:** public API responses have weak ETags and a 60-second
  `Cache-Control`; nginx gzips them. The service worker precaches the app and pictograms, uses
  network-first (cached fallback) for `/api` and cache-first for `/media`, and fetches the
  journey, rooms, routes and floor plans in the background after the first screen.

## Local development

Requires Node.js 24+ and Docker (for PostgreSQL only).

```bash
cp .env.example .env                  # optional for dev — defaults work
npm install                           # also builds packages/shared
docker compose up -d postgres         # database on localhost:5432
npm run db:deploy                     # apply migrations
npm run db:seed -- --sample-doctors   # hospital + placeholder doctors (dev only)
npm run dev                           # api :3001, patient :5173, admin :5174/admin/
```

The Vite dev servers proxy `/api` and `/media` to the API. `npm run dev` and Docker use the same
local database, but different media folders (`./media` vs the Docker `media` volume); after
seeding from the host, copy files into Docker with `docker compose cp media/hospitals api:/app/media/`.

| Command                    | What it does                                                              |
| -------------------------- | ------------------------------------------------------------------------- |
| `npm run dev`              | API + patient + admin with hot reload                                     |
| `npm run build`            | Production build of all workspaces                                        |
| `npm run lint`             | ESLint                                                                    |
| `npm run typecheck`        | Strict TypeScript across workspaces                                       |
| `npm run format`           | Prettier (`format:check` in CI)                                           |
| `npm test`                 | Unit tests (no database needed)                                           |
| `npm run test:integration` | API integration tests (needs the test database, see below)                |
| `npm run e2e`              | Playwright tests against http://localhost (`E2E_BASE_URL` to change)      |
| `npm run db:migrate`       | Create a migration after editing `apps/api/prisma/schema.prisma`          |
| `npm run db:deploy`        | Apply migrations                                                          |
| `npm run db:seed`          | Seed the hospital if missing (`-- --reset` recreates it, deleting edits!) |
| `npm run hospital:new`     | Create a blank hospital (see [below](#adding-a-new-hospital))             |
| `npm run pictograms`       | Regenerate pictogram SVGs after editing the mapping                       |

Tests:

```bash
npm test                                            # unit tests
docker compose --profile test up -d postgres-test   # throwaway DB on localhost:5433
npm run test:integration
docker compose up -d --build && npm run e2e         # browser tests against the Docker stack
```

## Environment variables

Every variable is documented in [`.env.example`](.env.example) and has a local default. The
important ones for a real deployment:

| Variable                                       | Why                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| `HOSPITAL_SLUG`                                | Which hospital this deployment serves                              |
| `POSTGRES_PASSWORD`                            | Change from the default                                            |
| `JWT_SECRET`                                   | Signs admin logins; without it admins are logged out on restart    |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`     | First super admin (created once; change the password in the admin) |
| `DOMAIN`                                       | Public domain for HTTPS                                            |
| `MEDIA_DRIVER=s3` + `S3_*`, `MEDIA_PUBLIC_URL` | Store uploads in S3 / Cloudflare R2 instead of the server's disk   |

## Seed data

`npm run db:seed` creates **Sadar Hospital, Ramgarh** from the hospital's room list and ground floor
plan (`apps/api/src/seed/data/`):

- 2 floors and 83 numbered rooms. Staff-only rooms (stores, DS office, server room, sterilization,
  OT, …) are kept with `isPublic = false` and hidden from patients.
- 12 departments (one per OPD room), facilities by category, the default journey and the ABHA
  creation, Scan & Share and Payment modules in Hinglish.
- Government of Jharkhand emblem as logo, "Jharkhand Sarkar" tagline, green brand colour. The
  emblem includes the State Emblem of India, whose use is restricted by law: confirm the hospital
  is authorised before going live.
- **Ground floor map** from `docs/floor-plans/ground-floor.pdf` (IT legend removed). Rooms that
  clearly appear on the plan are pinned; 27 routes follow its wide passages with Hinglish
  directions — **walk them on site and correct them in the Map editor**. Rooms not on the plan
  (e.g. Blood Sample Collection, Room 21) have no pin. The first floor has no plan yet.
- **Vitals Room** (new, Nov 2026): partitioned off the OPD waiting hall next to the Plaster Room.
  It is a map place without a room number, is not drawn on the plan image, and its pin is an
  estimate. The journey's Vitals step points to it, with routes from Registration and the main
  entrance.
- **No doctors.** `--sample-doctors` adds clearly labelled placeholders for development and tests;
  it is refused when `NODE_ENV=production`.

Still needed from the hospital (enter in the admin): first floor plan; doctor list with OPD days;
OPD timings, visiting hours and help-desk phone number; the Vitals Room's room number and exact
position (and an updated plan showing it); the exact spot of the ABHA help desk (Counter No. 5 at
the main entrance; pin estimated); where the Scan & Share / Scan & Pay QR boards are; whether registration is really in
Room 1; differences between the room list and the plan (separate Registration & Enquiry and Billing
counters, a Cash Counter by the Pharmacy, Family Planning floor, rooms only on one of the two).

## Public API

Read-only, scoped to `HOSPITAL_SLUG`, only patient-visible rooms. Types:
`packages/shared/src/api-types.ts`.

| Endpoint                                                | Returns                                            |
| ------------------------------------------------------- | -------------------------------------------------- |
| `GET /api/health`                                       | `{ status: "ok" }` when the database is reachable  |
| `GET /api/config`                                       | Hospital name, branding, phone numbers, UI strings |
| `GET /api/doctors?availableToday=true&department=<key>` | Doctors with today's status and weekly schedule    |
| `GET /api/departments`                                  | Departments with their OPD room                    |
| `GET /api/facilities`                                   | Facilities by category with their room             |
| `GET /api/locations?floorId=&type=`                     | Public rooms and places                            |
| `GET /api/floors`                                       | Floors with their plan image                       |
| `GET /api/routes`                                       | Pre-drawn routes (segments per floor, % points)    |
| `GET /api/notices`                                      | Active notices inside their date window            |
| `GET /api/flows`                                        | Journey + modules (nodes and edges by key)         |

## Admin app

http://localhost/admin (English). Step-by-step instructions for staff:
[docs/content-guide.md](docs/content-guide.md).

| Page              | What editors do there                                                         |
| ----------------- | ----------------------------------------------------------------------------- |
| Dashboard         | Who is available today, "Mark on leave today", show/hide notices              |
| Doctors / leave   | Doctors with weekly OPD days; leave periods                                   |
| Rooms & places    | Every room; untick "Show to patients" for staff-only rooms                    |
| Map editor        | Upload floor plans, place/drag pins, draw routes per floor (Leaflet-Geoman)   |
| Journey editor    | Steps, questions, answers, modules; problems are checked before saving        |
| QR codes          | "You are here" and journey-step QR codes: PNG download or print / save as PDF |
| Hospital settings | Name, logo, colours, phone numbers, timings, sections, app names, UI labels   |
| Users / Audit log | Accounts and roles (super admin only); who changed what                       |

Roles: **editor** = all content; **super_admin** = also hospital settings and users. Admin API:
`/api/admin/*` — httpOnly SameSite=Strict JWT cookie, `X-Requested-With: infodesk-admin` header
required on changes, Zod validation, audit log on every write, login rate limit.

## Deploying

Any Linux server with Docker (2 GB RAM is plenty) and a domain pointing at it. For a free
proof of concept on Oracle Cloud, follow [docs/deploy-oracle-free.md](docs/deploy-oracle-free.md).

```bash
git clone <this repo> infodesk && cd infodesk
cp .env.example .env
# edit .env: POSTGRES_PASSWORD (+ the same password in DATABASE_URL), JWT_SECRET,
# SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, HOSPITAL_SLUG, DOMAIN
docker compose up -d --build
```

The site is now on port 80. Add HTTPS before printing QR codes, because QR codes contain the URL.

### HTTPS

Uses Let's Encrypt with certbot on the host (webroot mode, no downtime):

```bash
sudo apt install certbot
sudo certbot certonly --webroot -w ./infra/certbot/www -d "$DOMAIN" --email you@example.org --agree-tos
docker compose -f docker-compose.yml -f docker-compose.https.yml up -d
# renewal (certbot installs a timer); reload nginx after each renewal:
sudo certbot renew --deploy-hook "cd $(pwd) && docker compose exec nginx nginx -s reload"
```

`infra/nginx/proxy-https.conf` redirects HTTP to HTTPS and sends HSTS. Admin cookies are marked
`Secure` automatically when the site is served over HTTPS.

### Updating

```bash
git pull
docker compose -f docker-compose.yml -f docker-compose.https.yml up -d --build
```

Migrations run automatically when the API container starts. Patients' phones pick up the new app
version on their next visit (the service worker updates itself).

### On a Node hosting service (one service, no Docker)

Hosts that build a Node app from the repo and run `npm start` (no nginx, one process) also work.
The API then serves the patient app at `/` and the admin at `/admin` itself.

- **Build command:** `npm ci --include=dev && npm run build`. The build needs devDependencies
  (TypeScript, Vite), which `npm ci` would skip when `NODE_ENV=production` is set.
- **Start command:** `npm start`. It applies migrations, seeds the hospital if it doesn't exist
  yet, then starts the server on the `PORT` the host gives.
- **Database:** create a PostgreSQL database on the host and set `DATABASE_URL`.
- **Environment:** set `NODE_ENV=production`, `JWT_SECRET`, `SEED_ADMIN_EMAIL`,
  `SEED_ADMIN_PASSWORD` and `HOSPITAL_SLUG`.
- **Media:** these hosts usually wipe the disk on every deploy or restart. Every start restores
  the seeded logo and ground floor plan, but files uploaded in the admin would be lost. To keep
  uploads, set `MEDIA_DRIVER=s3` with the `S3_*` settings and `MEDIA_PUBLIC_URL` (see
  `.env.example`), or attach a persistent disk and point `MEDIA_DIR` at it.

## Backups and restore

Back up both the database and uploaded media (floor plans, photos, audio):

```bash
docker compose exec -T postgres pg_dump -U infodesk -Fc infodesk > backup-$(date +%F).dump
docker compose cp api:/app/media ./media-backup-$(date +%F)
```

Restore:

```bash
docker compose exec -T postgres pg_restore -U infodesk -d infodesk --clean --if-exists < backup-2026-11-20.dump
docker compose cp ./media-backup-2026-11-20/. api:/app/media/
```

Run the backup daily from cron and copy the files off the server. With `MEDIA_DRIVER=s3`, media
lives in the bucket; use the bucket's versioning or replication instead.

## Adding a new hospital

Each deployment serves one hospital. For a new hospital:

```bash
npm run hospital:new -- --slug district-hospital-x --name "District Hospital X" \
  --admin-email admin@example.org --admin-password "a-long-password"
```

This creates the hospital with one building, a ground floor and the default journey + modules (no
rooms yet). Deploy with `HOSPITAL_SLUG=district-hospital-x` and `SEED_ON_START=false`, then add
everything else in the admin: hospital settings, floors and plans, rooms, pins and routes,
departments, facilities, doctors, and the places in the journey steps. In Docker, run the command
inside the API container: `docker compose exec api node dist/seed/new-hospital.js --slug … --name …`.

To bulk-load a room list as was done for Sadar Hospital, copy `apps/api/src/seed/data/` and adapt
`rooms.ts`.

## Quality checks and CI

GitHub Actions (`.github/workflows/ci.yml`) runs on every push and pull request:

1. Format, lint, strict typecheck, unit tests, production build, bundle budget (patient first-load
   JS ≤ 200 KB gzipped, `scripts/check-bundle-size.mjs`).
2. API integration tests against PostgreSQL.
3. The full Docker stack, Playwright (patient journey on a 360 × 740 phone, Back/resume, QR deep
   links, maps, offline, admin) and Lighthouse mobile (performance and accessibility ≥ 90,
   `lighthouserc.json`).

Last local Lighthouse run (mobile, simulated slow 4G): home 98, doctors 98, journey 98, journey
step with map 91, full map 94 performance; accessibility 100 except the zoomed-out full map (97 —
neighbouring room pins overlap until you zoom in).

## Troubleshooting

- **`/api/config` returns 503 `hospital_not_configured`** — no hospital with slug `HOSPITAL_SLUG`.
  Run `npm run db:seed` (or `hospital:new`) or fix the variable.
- **`Can't reach database server`** — start it: `docker compose up -d postgres`.
- **Admin login keeps logging out after restarts** — set `JWT_SECRET` in `.env`.
- **No admin user** — set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`, then restart the API
  container (it is only created if that email doesn't exist yet).
- **Floor plan or logo missing in Docker but fine in `npm run dev`** — media folders differ; copy
  with `docker compose cp media/hospitals api:/app/media/`.
- **Patients see old content** — public data is cached for up to a minute; the app itself
  updates on the next visit. Ask them to close and reopen the page.
- **Changed `schema.prisma`?** Run `npm run db:migrate` (creates a migration and regenerates the
  client) and commit the new folder in `apps/api/prisma/migrations`.
- **Windows: `npm`/`docker` not recognised** — restart VS Code / the terminal after installing.
- **Out of scope (by design):** video, HMIS integration, appointment booking, live queue status,
  processing payments, patient accounts, automatic route finding, Devanagari (schema-ready).
