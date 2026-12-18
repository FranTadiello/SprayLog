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

export default fp(
  async (app: FastifyInstance) => {
    app.setNotFoundHandler((req, reply) => {
      reply
        .code(404)
        .send(body("NOT_FOUND", `Route ${req.method} ${req.url.split("?")[0]} not found.`));
    });

    app.setErrorHandler((err: FastifyError | Error, req, reply) => {
      if (err instanceof ZodError) {
        return reply
          .code(422)
          .send(body("VALIDATION_ERROR", "Validation failed.", zodDetails(err)));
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
          field: (v.instancePath || "").replace(/^\//, "").replace(/\//g, ".") ||
            String((v.params as { missingProperty?: string } | undefined)?.missingProperty ?? ""),
          message: v.message ?? "Invalid value.",
        }));
        return reply.code(422).send(body("VALIDATION_ERROR", "Validation failed.", details));
      }
      // Malformed JSON, unsupported content type, payload too large, etc.
      if (typeof fe.statusCode === "number" && fe.statusCode >= 400 && fe.statusCode < 500) {
        return reply.code(400).send(body("BAD_REQUEST", "Malformed or unsupported request."));
      }

      req.log.error({ err }, "Unhandled error");
      return reply.code(500).send(body("INTERNAL_ERROR", "Internal server error."));
    });
  },
  { name: "error-handler" },
);
