import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";

/**
 * Accepts an empty body when `Content-Type: application/json` is sent
 * (e.g. `fetch(url, { method: "POST", headers: { "Content-Type": "application/json" } })`).
 * Fastify's default parser rejects it with 400 FST_ERR_CTP_EMPTY_JSON_BODY before any
 * controller runs; here an empty/whitespace-only body is treated as "no body" (undefined).
 *
 * Non-empty bodies are delegated to Fastify's own default parser (`getDefaultJsonParser`),
 * which uses secure-json-parse with the same "error" prototype/constructor-poisoning
 * actions as the built-in one, so malformed JSON still yields a 400 and `__proto__`
 * payloads are still rejected. Body size limit and Content-Length handling are unchanged
 * (they are enforced before the parser runs).
 */
export default fp(
  async (app: FastifyInstance) => {
    const secureParse = app.getDefaultJsonParser("error", "error");

    // Only JSON is accepted: without a parser, `text/plain` (and any other type) gets 415, not a string body.
    app.removeContentTypeParser("text/plain");
    app.removeContentTypeParser("application/json");
    app.addContentTypeParser("application/json", { parseAs: "string" }, (req, rawBody, done) => {
      // parseAs: "string" guarantees a string at runtime; the typings also allow Buffer.
      const body = typeof rawBody === "string" ? rawBody : rawBody.toString("utf8");
      if (body.trim().length === 0) {
        done(null, undefined);
        return;
      }
      secureParse(req, body, done);
    });
  },
  { name: "json-body" },
);
