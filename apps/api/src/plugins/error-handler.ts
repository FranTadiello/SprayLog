import { DomainError, type DomainErrorCode } from "@spraylog/shared";
import type { FastifyError, FastifyInstance } from "fastify";
import fp from "fastify-plugin";
import { ZodError } from "zod";
import { AppError, type ErrorDetail } from "../errors/app-error.js";

export interface ErrorBody {
  error: { code: string; message: string; details?: ErrorDetail[] };
}

const DOMAIN_STATUS: Record<DomainErrorCode, number> = {
  INVALID_STATUS_TRANSITION: 409,
  WIND_REQUIRED: 422,
  WIND_TOO_HIGH: 422,
  JOB_NOT_EDITABLE: 409,
};

function body(code: string, message: string, details?: ErrorDetail[]): ErrorBody {
  return { error: { code, message, ...(details && details.length > 0 ? { details } : {}) } };
}

function zodDetails(err: ZodError): ErrorDetail[] {
  return err.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
}

/** A registered path and the methods it answers, e.g. `/api/jobs/:id` -> GET, HEAD, PATCH, DELETE. */
interface RouteEntry {
  matcher: RegExp;
  methods: Set<string>;
}

function pathMatcher(pattern: string): RegExp {
  const source = pattern
    .split("/")
    .map((segment) =>
      segment.startsWith(":") ? "[^/]+" : segment === "*" ? ".*" : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    )
    .join("/");
  return new RegExp(`^${source}$`);
}

export default fp(
  async (app: FastifyInstance) => {
    // Remember which methods each path answers, to tell "wrong method" (405) from "no such route" (404).
    const routes = new Map<string, RouteEntry>();
    app.addHook("onRoute", (route) => {
      const entry = routes.get(route.url) ?? { matcher: pathMatcher(route.url), methods: new Set<string>() };
      for (const method of [route.method].flat()) entry.methods.add(method);
      routes.set(route.url, entry);
    });

    app.setNotFoundHandler((req, reply) => {
      const path = req.url.split("?")[0] ?? "";
      const allowed = new Set<string>();
      for (const { matcher, methods } of routes.values()) {
        if (matcher.test(path)) methods.forEach((method) => allowed.add(method));
      }
      if (allowed.size > 0) {
        return reply
          .code(405)
          .header("Allow", [...allowed].sort().join(", "))
          .send(body("METHOD_NOT_ALLOWED", `Method ${req.method} is not allowed on ${path}.`));
      }
      reply.code(404).send(body("NOT_FOUND", `Route ${req.method} ${path} not found.`));
    });

    app.setErrorHandler((err: FastifyError | Error, req, reply) => {
      if (err instanceof ZodError) {
        return reply.code(422).send(body("VALIDATION_ERROR", "Validation failed.", zodDetails(err)));
      }
      if (err instanceof AppError) {
        return reply.code(err.statusCode).send(body(err.code, err.message, err.details));
      }
      if (err instanceof DomainError) {
        return reply.code(DOMAIN_STATUS[err.code]).send(body(err.code, err.message));
      }

      const fe = err as FastifyError;
      // Fastify's own JSON-schema validation, if a route ever uses it.
      if (fe.validation) {
        const details = fe.validation.map((v) => ({
          field:
            (v.instancePath || "").replace(/^\//, "").replace(/\//g, ".") ||
            String((v.params as { missingProperty?: string } | undefined)?.missingProperty ?? ""),
          message: v.message ?? "Invalid value.",
        }));
        return reply.code(422).send(body("VALIDATION_ERROR", "Validation failed.", details));
      }
      // A body that is not JSON (text/plain, XML, multipart...), or a body with no Content-Type.
      if (fe.code === "FST_ERR_CTP_INVALID_MEDIA_TYPE") {
        return reply.code(415).send(body("UNSUPPORTED_MEDIA_TYPE", "Send the request body as application/json."));
      }
      // Malformed JSON, payload too large, etc.
      if (typeof fe.statusCode === "number" && fe.statusCode >= 400 && fe.statusCode < 500) {
        return reply.code(400).send(body("BAD_REQUEST", "Malformed or unsupported request."));
      }

      req.log.error({ err }, "Unhandled error");
      return reply.code(500).send(body("INTERNAL_ERROR", "Internal server error."));
    });
  },
  { name: "error-handler" },
);
