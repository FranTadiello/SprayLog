# SprayLog

SprayLog is a web app to plan jobs for spray drone pilots. You can:

- list jobs and filter them by status;
- create a job;
- see the details of a job: total volume, tank loads and the high wind alert;
- edit a job and move its status forward;
- delete a job.

Stack: React 19 and Vite (web), Fastify 5 and Prisma 7 (API), PostgreSQL 16, Zod, Vitest and Playwright.

## Requirements

- Node.js 22.12 or newer (Prisma 7 needs it; CI uses 22) and npm
- Docker with Docker Compose (Docker Desktop has both). Docker must be running, because it runs PostgreSQL
- Chromium, for the browser tests (see "Tests")

## Run it

1. Install the packages and create your settings file:

```sh
npm install
cp .env.example .env
```

2. Edit `.env`. Set `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` (the database that Docker creates). Use the same values in `DATABASE_URL`. `DATABASE_URL_TEST` is a second database, only for the API tests. It must be different from `DATABASE_URL`.

3. Start PostgreSQL (it uses port 5433 on your machine; you can change it with `POSTGRES_PORT` in `.env`), create the tables, generate the Prisma client and add the sample data:

```sh
npm run db:up
npm run db:migrate
npm run db:generate -w @spraylog/api
npm run db:seed
```

The seed fails if you skip `db:generate`, because the Prisma client does not exist yet.

`npm run db:seed` replaces all jobs with the six sample jobs. `npm run db:reset` recreates the whole database and then runs the seed, so you get the six sample jobs again.

4. Start the API and the web app:

```sh
npm run dev
```

- Web app: http://localhost:5173
- API: http://localhost:3000/api
- API docs (Swagger UI): http://localhost:3000/api/docs

5. Only for the API tests: prepare the test database once (it creates `DATABASE_URL_TEST` if it is missing and applies the migrations):

```sh
npm run db:test:prepare -w @spraylog/api
```

## Tests

```sh
npm test               # unit tests (shared, API, web), then the end-to-end tests
npm run test:unit      # only the unit tests
npm run test:e2e:ui    # end-to-end tests in the Playwright visual mode
npm run test:bugs      # tests for the bugs in the old planJob function (they fail on purpose)
```

- Install the browser once: `npx playwright install chromium`.
- The end-to-end tests use their own database, `spraylog_e2e`, which they create by themselves. They also use their own ports (3100 and 5174), so `npm run dev` can stay on.
- The unit and API tests were written together with the code. The 11 end-to-end tests cover the main flows. The things a test cannot judge (layout, focus ring, contrast) are in a short manual checklist.
- See [TEST_PLAN.md](TEST_PLAN.md) for the test strategy, the scenarios, the manual checklist and the tests I would automate next.
- See [BUG_REPORT.md](BUG_REPORT.md) for the 8 bugs I found in the colleague's `planJob` function. The code is in `bug-hunt/`. `npm test` does not run these tests, so it stays green.

## Business rules

- A new job starts as PLANNED.
- Total gallons = application rate x area.
- Tank loads = total gallons / tank size, rounded up. The tank size comes from the drone model.
- Wind of 10 mph or more shows "High wind, drift risk".
- Status only moves forward: PLANNED, IN_PROGRESS, COMPLETED.
- To start a job and to complete it, the wind must be filled in and be below 15 mph.
  The rule for **starting** a job is my own addition. It is not in the challenge text. A job cannot be in progress without a wind reading, so it did not make sense to start work without one.
- A COMPLETED job is read only. It can still be deleted.
- Delete is a soft delete: the row stays in the database but is hidden.

## Decisions and trade-offs

- PostgreSQL with Prisma, because the data is relational (jobs, drone models, crops).
- The API has layers: routes, controllers, services and repositories.
- Business rules and Zod schemas live once in `packages/shared`. The API and the web app both use them.
- Errors have one shape: `{ error: { code, message } }`.
- The web app keeps the list filters in the URL, so Back and links keep them.
- The design is mobile first and has a high contrast theme.
- CSS Modules with design tokens (shared colors, spaces and sizes).
- The OpenAPI document is a static document built from the Zod schemas, so the routes did not change.

## Design

The screens are in my own [Figma file](https://www.figma.com/design/kGWCykosK6gav4FSDi0QVu/SprayLog---ASD?m=auto&t=xGifuPXav87JUJ7z-1) (view access). Notes:

- Mobile-first design, adapted to tablet and desktop.
- Large touch targets, for use in the field.
- Errors show an icon and a text, not only a color, and each field shows its own message.
- A high contrast theme, with the choice saved in the browser.
- Colors, fonts and spaces are tokens in the Figma file, and the same tokens are in the code.

## Known limits and what I would do next

- There is no login.
- There is no pagination. All jobs load in one request.
- The saved wind can be old. "Start job" reuses the wind saved when the job was planned, and only asks for it when none is saved. I would ask the pilot to confirm the saved wind when the job goes from PLANNED to IN_PROGRESS. If no wind is saved, the pilot must still add it, as today.
- A job IN_PROGRESS can still change its drone, area and rate (only COMPLETED is read only). This changes the tank loads while the work is on. I would decide with the product owner what can change after a job starts.
- More end-to-end tests are planned but not written: tank size per drone, unknown job or page, server unreachable and high contrast after a reload (see section 6 of the test plan).
- Screens to add and edit drone models and crops. Today they are fixed lists in the database, and a new drone or crop needs a migration or a seed change.
- A "Duplicate job" action. The user could create a new job from an old one and not fill in everything again, for example with the same drone and the same crop.

## Time spent

Time spent: around 28 hours in total (15 to 21 December 2026).

## How I used AI

I used Claude Code (Anthropic) as a coding assistant. I worked with one chat that planned the slices and checked the work. Separate chats wrote the code and tests for each slice. I decided the scope and the product rules, reviewed every result, ran the tests and made every commit myself. The AI wrote most of the code and tests, so I checked the important parts by hand: the business rules, the status flow and the screens in the browser. The design is my own work (see "Design").

## Project layout

```text
apps/api          Fastify API, Prisma schema, migrations and seed
apps/web          React web app
packages/shared   business rules and Zod schemas used by both
e2e               Playwright end-to-end tests
bug-hunt          old planJob function and the tests that show its bugs
```
