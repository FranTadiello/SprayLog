# End-to-end tests (Playwright)

Eleven tests, in nine files, drive the real web app against the real API and a dedicated database. They cover the main scenarios of the [test plan](../TEST_PLAN.md).

## Run

```sh
npm run test:e2e        # from the repo root; `npm test` runs unit tests first, then this
```

Needs the Postgres container (`npm run db:up`) and Chromium (`npx playwright install chromium`, once).

The suite owns its own database, `spraylog_e2e`: `DATABASE_URL_E2E` if set, otherwise `DATABASE_URL` with `_e2e`
appended to the database name. Before the API starts, `start-api.ts` (through `prepare-database.ts`) refuses to continue if that database is the
dev or test one, creates it if missing, applies the migrations and re-seeds the six sample jobs. Playwright starts the
API (port 3100) and the web app (port 5174) itself, on ports of their own so `npm run dev` (3000 / 5173, dev
database) can keep running. Locally it reuses e2e servers already running on those ports.

Tests that only read use the seed. Tests that change data create their own job through the API (`fixtures.ts`)
and the job is deleted when the test ends; the seed jobs are never changed.

## Debug

```sh
npm run test:e2e:ui                        # from the repo root: watch mode with time travel (same as `npx playwright test --ui` run inside e2e/)
npx playwright test --headed --debug       # step through with the inspector
npx playwright show-report                 # HTML report of the last run
npx playwright show-trace test-results/<test>/trace.zip
```

Traces are kept for failed tests (on the first retry in CI); screenshots only on failure.
