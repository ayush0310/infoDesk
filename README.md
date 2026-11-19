# Hospital Patient Info Desk

A web-hosted, **purely informational** guide for hospital patients. A new patient scans a QR code at
the entrance and the site walks them through what to do and where to go (ABHA, Scan & Share,
registration, vitals, doctor, tests and payment, pharmacy), which facilities exist, and which
doctors are available today.

- No patient login, no patient data stored, no payments processed, no HMIS integration.
- Hinglish (Roman script) for patients; every text field is language-keyed (`{ "hi-Latn": "…" }`)
  so more languages can be added without schema changes.
- Built for cheap Android phones on patchy data: pictographic, small, cacheable, offline-capable.
- Multi-tenant-ready (every table has `hospitalId`), deployed single-tenant via `HOSPITAL_SLUG`.

Currently seeded hospital: **Sadar Hospital, Ramgarh** (see [Seed data](#seed-data)).

> **Status:** Phase 5 of 6 (admin app done; polish, PWA and docs next). See [Roadmap](#roadmap).

## Architecture

```
browser ──► nginx (:80)
              ├── /api/*, /media/*  ──► api      Express + Prisma (apps/api)  ──► PostgreSQL
              ├── /admin/*          ──► admin    React SPA for staff (apps/admin)
              └── /*                ──► patient  React PWA for patients (apps/patient)
```

| Folder            | What                                                                       |
| ----------------- | -------------------------------------------------------------------------- |
| `apps/api`        | Express 5 API, Prisma 7 schema/migrations, seed script                     |
| `apps/patient`    | Patient PWA (React, Vite, Tailwind)                                        |
| `apps/admin`      | Admin app (React, Vite, Tailwind), served under `/admin`                   |
| `packages/shared` | Types, Zod schemas, pictogram mapping, availability logic used by all apps |
| `infra/`          | Dockerfiles and nginx configs                                              |
| `docs/`           | Guides for content editors and floor-plan preparation (coming in phase 6)  |

Key design decisions:

- **Text is `LocalizedText` JSON**, e.g. `{ "hi-Latn": "Registration counter pe jaayein" }`.
  `t(text, lang)` from `@infodesk/shared` falls back to `hi-Latn`.
- **Journeys and reusable modules** (ABHA creation, Scan & Share, Payment) share one table
  (`JourneyFlow.kind`) and one node/edge structure. A `module_ref` node runs a module, then
  continues along its single outgoing edge. The engine is `packages/shared/src/journey.ts`.
- **Journey URLs** are `/journey/<flow>/<node>`, so a QR code at a counter can open the journey
  mid-way (e.g. `/journey/new-patient/tests` at the doctor's door). Progress is saved in the
  browser, so reopening the site resumes.
- **Media columns store keys** (`hospitals/<slug>/floors/g.svg`), never URLs — the storage driver
  (local disk or S3/R2) turns keys into URLs.
- **"Available today"** = active + scheduled on today's weekday + not on leave, computed in the
  hospital's timezone (default `Asia/Kolkata`). See `packages/shared/src/availability.ts`.
- **Map pins are optional** (`Location.x/y` nullable) so rooms can be entered before floor plans exist.
- **Maps** use Leaflet with the floor-plan image as the base layer (`CRS.Simple`), loaded only when a
  map is shown. Routes are pre-drawn per pair of places; the patient app picks the route from
  "you are here" (set by a `/?loc=<qrSlug>` QR code or the last journey step), else from an
  entrance. A graph (`PathNode`/`PathEdge`) can generate routes later without schema changes.
- Public API responses carry weak ETags + `Cache-Control` so repeat visits cost almost no data.
- **Pictograms** come from one mapping file, `packages/shared/src/pictograms.ts` (Health Icons,
  CC0, plus a few Material Symbols, Apache-2.0). `npm run pictograms` copies each icon to
  `apps/*/public/pictograms/<key>.svg`, the same files you can print for door signage.

## Quick start (Docker — one command)

Requires [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
docker compose up --build
```

- Patient app: http://localhost
- Admin app: http://localhost/admin
- API health: http://localhost/api/health

On first start the API applies migrations and seeds the hospital (never overwrites existing data).

## Local development

Requires Node.js 24+ and Docker (for PostgreSQL only).

```bash
cp .env.example .env              # optional — defaults work
npm install                       # also builds packages/shared
docker compose up -d postgres     # database on localhost:5432
npm run db:deploy                 # apply migrations
npm run db:seed -- --sample-doctors   # seed hospital + placeholder doctors (dev only)
npm run dev                       # api :3001, patient :5173, admin :5174
```

The Vite dev servers proxy `/api` and `/media` to the API. `npm run dev` and Docker share the
same local database, so sample doctors seeded for development also show up at http://localhost.
Remove them with `npm run db:seed -- --reset`.
Uploaded files are separate, though: `npm run dev` stores media in `./media`, Docker in the `media`
volume. After seeding from the host, copy files into Docker with
`docker compose cp media/hospitals api:/app/media/`.

### Scripts

| Command                    | What it does                                                   |
| -------------------------- | -------------------------------------------------------------- |
| `npm run dev`              | API + patient + admin with hot reload                          |
| `npm run build`            | Production build of all workspaces                             |
| `npm run lint`             | ESLint                                                         |
| `npm run typecheck`        | Strict TypeScript across workspaces                            |
| `npm run format`           | Prettier                                                       |
| `npm test`                 | Unit tests (no database needed)                                |
| `npm run test:integration` | API integration tests (needs the test database, see below)     |
| `npm run e2e`              | Playwright smoke test on a 360px phone (needs the app running) |
| `npm run db:migrate`       | Create a new migration after editing `schema.prisma` (dev)     |
| `npm run db:deploy`        | Apply migrations                                               |
| `npm run db:seed`          | Seed the hospital if missing (`-- --reset` to recreate it)     |
| `npm run pictograms`       | Regenerate pictogram SVGs after editing the mapping            |

### Tests

```bash
npm test                                         # unit tests
docker compose --profile test up -d postgres-test   # throwaway DB on localhost:5433
npm run test:integration
```

## Public API

All endpoints are read-only, scoped to `HOSPITAL_SLUG`, and return only patient-visible rooms.
Response types live in `packages/shared/src/api-types.ts`.

| Endpoint                                                | Returns                                            |
| ------------------------------------------------------- | -------------------------------------------------- |
| `GET /api/health`                                       | `{ status: "ok" }` when the database is reachable  |
| `GET /api/config`                                       | Hospital name, branding, phone numbers, UI strings |
| `GET /api/doctors?availableToday=true&department=<key>` | Doctors with today's status and weekly schedule    |
| `GET /api/departments`                                  | Departments with their OPD room                    |
| `GET /api/facilities`                                   | Facilities by category with their room             |
| `GET /api/locations?floorId=&type=`                     | Public rooms/places                                |
| `GET /api/floors`                                       | Floors (with plan image once uploaded)             |
| `GET /api/notices`                                      | Active notices inside their date window            |
| `GET /api/routes`                                       | Pre-drawn routes (segments per floor, % points)    |
| `GET /api/flows`                                        | Journey + modules (nodes and edges by key)         |

## Admin app

http://localhost/admin — log in with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `.env` (the seed
creates this super admin once; change the password in **Users** afterwards).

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

Roles: **editor** = all content; **super_admin** = also hospital settings and users. Every change
is validated with Zod on the server and written to the audit log. Admin API: `/api/admin/*`
(httpOnly SameSite=Strict JWT cookie + `X-Requested-With: infodesk-admin` header on changes).

## Environment variables

See [`.env.example`](.env.example) — every variable is documented there and has a local default.
The most important one is `HOSPITAL_SLUG`, which selects the hospital this deployment serves.

## Seed data

`npm run db:seed` creates **Sadar Hospital, Ramgarh** from its room & department list
(`apps/api/src/seed/data/`):

- 2 floors, 83 rooms with room numbers. Staff-only rooms (stores, DS office, server room,
  sterilization, OT, …) are imported with `isPublic = false` and hidden from patients.
- 12 departments (one per OPD room), facilities by category, the default journey and the
  ABHA creation, Scan & Share and Payment modules in Hinglish.
- **Ground floor map** from the hospital's plan (`docs/floor-plans/ground-floor.pdf`, rendered to
  `apps/api/seed-assets/floors/ground.webp`). Rooms that clearly appear on the plan are pinned and
  the main routes are drawn along its wide passages (`apps/api/src/seed/data/ground-floor.ts`) —
  verify them on site. Rooms not on the plan (e.g. Blood Sample Collection, Room 21) have no pin.
  The first floor has no plan yet.
- **No doctors.** `--sample-doctors` adds clearly labelled placeholders for development and tests;
  it is refused when `NODE_ENV=production`.

Information still needed from the hospital (enter via admin once available): OPD timings, visiting
hours, contact numbers, logo, the locations of the registration counter (assumed to be Room 1
"Reception & Billing"), vitals/nursing station, help desk, ABHA help desk and the Scan & Share /
Scan & Pay QR boards, lifts and stairs, and the doctor list with schedules.

## Backups

```bash
docker compose exec postgres pg_dump -U infodesk -Fc infodesk > backup.dump      # database
docker compose cp api:/app/media ./media-backup                                   # uploaded media
# restore
docker compose exec -T postgres pg_restore -U infodesk -d infodesk --clean < backup.dump
```

## Roadmap

1. ✅ Monorepo, Docker, DB schema, seed, config loading
2. ✅ Public API + patient app: home, doctors, facilities, notices
3. ✅ Journey engine + journey player
4. ✅ Maps: floors, pins, routes, "You are here" QR deep links
5. ✅ Admin app: auth, CRUD, flow editor, map editor, QR generator, audit log
6. PWA/offline, performance and accessibility pass, docs, CI

## Troubleshooting

- **`/api/config` returns 503 `hospital_not_configured`** — the database has no hospital with
  slug `HOSPITAL_SLUG`. Run `npm run db:seed` or fix the env var.
- **`Can't reach database server`** — start it with `docker compose up -d postgres`.
- **Changed `schema.prisma`?** Run `npm run db:migrate` (creates a migration and regenerates the client).
