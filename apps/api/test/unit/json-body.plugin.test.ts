import Fastify, { type FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import jsonBody from "../../src/plugins/json-body.js";

describe("json-body plugin (bare Fastify, no database)", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = Fastify({ logger: false });
    await app.register(jsonBody);
    // Echo route: reports whether the body is undefined and what it is.
    app.post("/echo", async (req) => ({
      isUndefined: req.body === undefined,
      body: req.body ?? null,
    }));
    app.setErrorHandler((err: { statusCode?: number; code?: string }, _req, reply) => {
      reply.code(err.statusCode ?? 500).send({ code: err.code });
    });
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
  });

  const post = (payload?: string, headers: Record<string, string> = { "content-type": "application/json" }) =>
    app.inject({ method: "POST", url: "/echo", headers, payload });

  it.each([[""], ["  "], ["\n"], ["\r\n\t"], [" \n \t \r "]])("empty/whitespace body %j -> undefined", async (p) => {
    const res = await post(p);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ isUndefined: true, body: null });
  });

  it("no payload with the JSON header -> undefined", async () => {
    const res = await post(undefined);
    expect(res.statusCode).toBe(200);
    expect(res.json().isUndefined).toBe(true);
  });

  it("content-length: 0 -> undefined", async () => {
    const res = await post(undefined, { "content-type": "application/json", "content-length": "0" });
    expect(res.statusCode).toBe(200);
    expect(res.json().isUndefined).toBe(true);
  });

  it.each([
    ['{"a":1}', { a: 1 }],
    ['  {"a":1}\n', { a: 1 }],
    ['{"é":"ção ✓ 🚜"}', { é: "ção ✓ 🚜" }],
    ['{"n":{"x":[1,2,{"y":null}]}}', { n: { x: [1, 2, { y: null }] } }],
    ["[]", []],
    ['"text"', "text"],
    ["42", 42],
    ["true", true],
  ])("valid JSON %s is parsed", async (p, expected) => {
    const res = await post(p);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ isUndefined: false, body: expected });
  });

  it("JSON null is parsed as null (not undefined)", async () => {
    const res = await post("null");
    expect(res.statusCode).toBe(200);
    expect(res.json().isUndefined).toBe(false);
  });

  it.each([["{"], ['{"a":}'], ["["], ["undefined"], ["{'a':1}"], ['{"a":1} x'], ['{"a":"trunc']])(
    "malformed JSON %j -> 400 FST_ERR_CTP_INVALID_JSON_BODY",
    async (p) => {
      const res = await post(p);
      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe("FST_ERR_CTP_INVALID_JSON_BODY");
    },
  );

  it.each([['{"__proto__":{"x":1}}'], ['{"constructor":{"prototype":{"x":1}}}']])(
    "poisoning payload %s -> 400 and Object.prototype untouched",
    async (p) => {
      const res = await post(p);
      expect(res.statusCode).toBe(400);
      expect(({} as Record<string, unknown>).x).toBeUndefined();
    },
  );

  it("does not change non-JSON content types (text/plain stays a string)", async () => {
    const res = await post('{"a":1}', { "content-type": "text/plain" });
    expect(res.statusCode).toBe(200);
    expect(res.json().body).toBe('{"a":1}');
  });
});
