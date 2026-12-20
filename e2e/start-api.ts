import { prepareDatabase } from "./prepare-database";

/**
 * Starts the API for the E2E suite. The database is prepared first because Playwright starts the web servers
 * before `globalSetup`, and the API's readiness URL (/api/health) queries the database: it must already exist.
 * `DATABASE_URL` is set only after that, so the safety check above still sees the developer's real one.
 */
process.env.DATABASE_URL = await prepareDatabase();

const server = "../apps/api/src/server.ts"; // a variable, so the API's sources are not type-checked as part of e2e
await import(server);
