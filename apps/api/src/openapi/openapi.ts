import { createRequire } from "node:module";
import type { StaticDocumentSpec } from "@fastify/swagger";
import {
  ADVANCE_BLOCK_WIND_MPH,
  advanceJobSchema,
  createJobSchema,
  JOB_STATUSES,
  listJobsQuerySchema,
  updateJobSchema,
} from "@spraylog/shared";
import type { ZodTypeAny } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

/**
 * OpenAPI document served at /api/docs. It is written by hand (static) instead of being
 * collected from Fastify route schemas: the controllers validate with Zod and the error
 * handler owns the error contract, and putting `schema` on routes would switch on Ajv and the
 * response serializer. test/openapi.test.ts checks that every registered route is documented.
 * Request bodies and the query are derived from the shared Zod schemas, so limits cannot drift.
 */
type OpenApiDocument = Extract<StaticDocumentSpec["document"], { openapi: string }>;
type SchemaObject = Record<string, unknown>;
type ParameterObject = Extract<
  NonNullable<NonNullable<OpenApiDocument["paths"][string]>["parameters"]>[number],
  { name: string }
>;

const { version } = createRequire(import.meta.url)("../../package.json") as { version: string };

/** PostgreSQL INT4 upper bound, same limit as the id parameter schema of the jobs module. */
const MAX_JOB_ID = 2_147_483_647;

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

/**
 * Renders the input side of a Zod schema as an OpenAPI 3.0 schema. Two things are removed
 * because they would be wrong: the empty `{}` that `z.unknown().pipe(...)` leaves in an `allOf`,
 * and `additionalProperties: false`, since the API strips unknown keys instead of rejecting them.
 */
function fromZod(schema: ZodTypeAny): SchemaObject {
  const json = zodToJsonSchema(schema, { target: "openApi3", $refStrategy: "none", effectStrategy: "input" });
  const { allOf, ...rest } = json as SchemaObject & { allOf?: SchemaObject[] };
  const object: SchemaObject = allOf ? { ...rest, ...allOf[allOf.length - 1] } : rest;
  delete object.additionalProperties;
  return object;
}

const listQuery = fromZod(listJobsQuerySchema);
const createRequest = fromZod(createJobSchema);
const createProperties = createRequest.properties as Record<string, SchemaObject>;

// Hand-tuned: the refinements (calendar date, at least one field) have no JSON Schema form.
const withDateFormat = (properties: Record<string, SchemaObject>) => ({
  ...properties,
  scheduledDate: { ...properties.scheduledDate, format: "date", example: "2026-12-22" },
});

const updateRequest = fromZod(updateJobSchema);
const advanceRequest = fromZod(advanceJobSchema);

const idParameter: ParameterObject = {
  name: "id",
  in: "path",
  required: true,
  description: "Job id.",
  schema: { type: "integer", minimum: 1, maximum: MAX_JOB_ID },
  example: 1,
};

const jsonContent = (schema: object, examples?: Record<string, { summary: string; value: unknown }>) => ({
  "application/json": { schema, ...(examples && { examples }) },
});

const errorExample = (
  summary: string,
  code: string,
  message: string,
  details?: { field: string; message: string }[],
) => ({
  summary,
  value: { error: { code, message, ...(details && { details }) } },
});

const errorResponse = (description: string, examples: ReturnType<typeof errorExample>[]) => ({
  description,
  content: jsonContent(ref("Error"), Object.fromEntries(examples.map((e, i) => [`example${i + 1}`, e]))),
});

const badRequest = errorResponse("The body is not valid JSON (or it is too large).", [
  errorExample("Malformed JSON", "BAD_REQUEST", "Malformed or unsupported request."),
]);

const unsupportedMediaType = errorResponse("The body is not JSON. Send it as `application/json`.", [
  errorExample("Not JSON", "UNSUPPORTED_MEDIA_TYPE", "Send the request body as application/json."),
]);

const notFound = errorResponse("No active job with this id (soft-deleted jobs count as missing).", [
  errorExample("Unknown job", "NOT_FOUND", "Job 999 not found."),
]);

const invalidId = errorExample("Invalid id", "VALIDATION_ERROR", "Validation failed.", [
  { field: "id", message: "id must be a positive integer between 1 and 2147483647." },
]);

const jobExample = {
  id: 1,
  fieldName: "North 40",
  crop: "Corn",
  productName: "Headline AMP fungicide",
  pilotName: "Jake Miller",
  droneModel: { code: "T50", name: "Agras T50", tankGal: 10.5 },
  applicationRate: 2.5,
  areaAcres: 120,
  scheduledDate: "2026-12-22",
  windMph: null,
  status: "PLANNED",
  totalGal: 300,
  tankLoads: 29,
  highWind: false,
  canAdvance: false,
  alert: null,
  createdAt: "2026-12-18T14:03:21.000Z",
  updatedAt: "2026-12-18T14:03:21.000Z",
};

const jobBody = (description: string) => ({
  description,
  content: jsonContent(ref("Job"), { planned: { summary: "A planned job", value: jobExample } }),
});

const createExample = {
  fieldName: "North 40",
  crop: "Corn",
  productName: "Headline AMP fungicide",
  droneModel: "T50",
  pilotName: "Jake Miller",
  applicationRate: 2.5,
  areaAcres: 120,
  scheduledDate: "2026-12-22",
  windMph: null,
};

const description = [
  "REST API for planning and tracking drone spray jobs.",
  "",
  "**Business rules**",
  `- Wind below ${ADVANCE_BLOCK_WIND_MPH} mph is required to start a job and to complete it.`,
  `- Status moves strictly forward: ${JOB_STATUSES.join(" -> ")}. Skipping or going back is rejected.`,
  "- COMPLETED jobs are read-only: they cannot be edited, only read or deleted.",
  "- Deleting a job is a soft delete: it disappears from the API but the row is kept.",
  "",
  'Errors share one shape: `{ "error": { "code", "message", "details"? } }`.',
  "A method a route does not accept answers `405` with an `Allow` header. An unknown route answers `404`.",
].join("\n");

export const openApiDocument: OpenApiDocument = {
  openapi: "3.0.3",
  info: { title: "SprayLog API", version, description },
  servers: [{ url: "/" }],
  tags: [
    { name: "Jobs", description: "Spray jobs and their lifecycle." },
    { name: "Reference data", description: "Read-only lists used to fill the job form." },
    { name: "Health", description: "Service status." },
  ],
  paths: {
    "/api/health": {
      get: {
        tags: ["Health"],
        summary: "Check the API and its database",
        operationId: "getHealth",
        responses: {
          "200": {
            description: "The API is up and the database answers.",
            content: jsonContent(ref("Health"), {
              up: { summary: "Healthy", value: { status: "ok", database: "up" } },
            }),
          },
          "503": {
            description: "The database is unreachable.",
            content: jsonContent(ref("Health"), {
              down: { summary: "Database down", value: { status: "error", database: "down" } },
            }),
          },
        },
      },
    },
    "/api/drone-models": {
      get: {
        tags: ["Reference data"],
        summary: "List drone models",
        operationId: "listDroneModels",
        responses: {
          "200": {
            description: "All drone models. The tank size is what job totals are computed from.",
            content: jsonContent({ type: "array", items: ref("DroneModel") }),
          },
        },
      },
    },
    "/api/crops": {
      get: {
        tags: ["Reference data"],
        summary: "List crops",
        operationId: "listCrops",
        responses: {
          "200": { description: "All crops.", content: jsonContent({ type: "array", items: ref("Crop") }) },
        },
      },
    },
    "/api/jobs": {
      get: {
        tags: ["Jobs"],
        summary: "List jobs",
        operationId: "listJobs",
        parameters: [
          {
            name: "status",
            in: "query",
            required: false,
            description: "Return only jobs in this status.",
            schema: (listQuery.properties as Record<string, SchemaObject>).status,
          },
        ],
        responses: {
          "200": {
            description: "Active (not deleted) jobs.",
            content: jsonContent({ type: "array", items: ref("Job") }),
          },
          "422": errorResponse("The status filter is not a valid status.", [
            errorExample("Invalid status", "VALIDATION_ERROR", "Validation failed.", [
              { field: "status", message: "Status must be one of: PLANNED, IN_PROGRESS, COMPLETED." },
            ]),
          ]),
        },
      },
      post: {
        tags: ["Jobs"],
        summary: "Create a job",
        description: "New jobs always start as PLANNED. Wind is optional here; it is needed later to advance the job.",
        operationId: "createJob",
        requestBody: {
          required: true,
          content: jsonContent(ref("CreateJobRequest"), {
            north40: { summary: "A planned job", value: createExample },
          }),
        },
        responses: {
          "201": jobBody("The job was created."),
          "400": badRequest,
          "415": unsupportedMediaType,
          "422": errorResponse("A field is missing or out of range.", [
            errorExample("Invalid fields", "VALIDATION_ERROR", "Validation failed.", [
              { field: "areaAcres", message: "Area must be greater than 0." },
              { field: "scheduledDate", message: "Scheduled date must be in YYYY-MM-DD format." },
            ]),
          ]),
        },
      },
    },
    "/api/jobs/{id}": {
      get: {
        tags: ["Jobs"],
        summary: "Get a job",
        operationId: "getJob",
        parameters: [idParameter],
        responses: {
          "200": jobBody("The job."),
          "404": notFound,
          "422": errorResponse("The id is not a valid job id.", [invalidId]),
        },
      },
      patch: {
        tags: ["Jobs"],
        summary: "Edit a job",
        description:
          "Partial update: send only the fields to change, at least one. `windMph: null` clears the wind. " +
          "Status cannot be changed here (use the advance endpoint), and COMPLETED jobs cannot be edited.",
        operationId: "updateJob",
        parameters: [idParameter],
        requestBody: {
          required: true,
          content: jsonContent(ref("UpdateJobRequest"), {
            wind: { summary: "Record the wind", value: { windMph: 8 } },
          }),
        },
        responses: {
          "200": jobBody("The updated job."),
          "400": badRequest,
          "415": unsupportedMediaType,
          "404": notFound,
          "409": errorResponse("The job is COMPLETED, so it is read-only.", [
            errorExample("Completed job", "JOB_NOT_EDITABLE", "Completed jobs cannot be edited."),
          ]),
          "422": errorResponse("The id or a field is invalid, or the body is empty or carries `status`.", [
            errorExample("Empty body", "VALIDATION_ERROR", "Validation failed.", [
              { field: "", message: "At least one field must be provided." },
            ]),
            errorExample("Status is not editable", "VALIDATION_ERROR", "Validation failed.", [
              { field: "status", message: "Status cannot be changed here; use the advance endpoint." },
            ]),
          ]),
        },
      },
      delete: {
        tags: ["Jobs"],
        summary: "Delete a job",
        description: "Soft delete, allowed in every status. The job stops appearing in the API.",
        operationId: "deleteJob",
        parameters: [idParameter],
        responses: {
          "204": { description: "The job was deleted. No body." },
          "404": notFound,
          "422": errorResponse("The id is not a valid job id.", [invalidId]),
        },
      },
    },
    "/api/jobs/{id}/advance": {
      post: {
        tags: ["Jobs"],
        summary: "Advance a job to its next status",
        description:
          `Moves PLANNED -> IN_PROGRESS or IN_PROGRESS -> COMPLETED; the server picks the next status. ` +
          `Wind must be below ${ADVANCE_BLOCK_WIND_MPH} mph. The wind sent in the body wins over the stored wind ` +
          "and is saved together with the new status. The body is optional when the job already has a wind.",
        operationId: "advanceJob",
        parameters: [idParameter],
        requestBody: {
          required: false,
          content: jsonContent(ref("AdvanceJobRequest"), {
            wind: { summary: "Start with a wind reading", value: { windMph: 7 } },
          }),
        },
        responses: {
          "200": jobBody("The job in its new status."),
          "400": badRequest,
          "415": unsupportedMediaType,
          "404": notFound,
          "409": errorResponse("The job cannot move forward from its current status.", [
            errorExample(
              "Already completed",
              "INVALID_STATUS_TRANSITION",
              "Invalid status transition: COMPLETED -> COMPLETED. Status can only advance one step at a time.",
            ),
          ]),
          "422": errorResponse("The wind is missing or too high, or the id or body is invalid.", [
            errorExample("No wind recorded", "WIND_REQUIRED", "Wind speed (windMph) is required to advance a job."),
            errorExample(
              "Wind too high",
              "WIND_TOO_HIGH",
              `Cannot advance job: wind is 16 mph (limit is below ${ADVANCE_BLOCK_WIND_MPH} mph).`,
            ),
          ]),
        },
      },
    },
  },
  components: {
    schemas: {
      Health: {
        type: "object",
        required: ["status", "database"],
        properties: {
          status: { type: "string", enum: ["ok", "error"] },
          database: { type: "string", enum: ["up", "down"] },
        },
      },
      Crop: {
        type: "object",
        required: ["id", "name"],
        properties: { id: { type: "integer", example: 1 }, name: { type: "string", example: "Corn" } },
      },
      DroneModel: {
        type: "object",
        required: ["id", "code", "name", "tankGal"],
        properties: {
          id: { type: "integer", example: 1 },
          code: { type: "string", example: "T50" },
          name: { type: "string", example: "Agras T50" },
          tankGal: { type: "number", description: "Tank size in gallons.", example: 10.5 },
        },
      },
      Job: {
        type: "object",
        description: "A spray job. Totals, wind flags and the alert are computed on read.",
        required: [
          "id",
          "fieldName",
          "crop",
          "productName",
          "pilotName",
          "droneModel",
          "applicationRate",
          "areaAcres",
          "scheduledDate",
          "windMph",
          "status",
          "totalGal",
          "tankLoads",
          "highWind",
          "canAdvance",
          "alert",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "integer", example: 1 },
          fieldName: { type: "string", example: "North 40" },
          crop: { type: "string", description: "Crop name.", example: "Corn" },
          productName: { type: "string", example: "Headline AMP fungicide" },
          pilotName: { type: "string", example: "Jake Miller" },
          droneModel: {
            type: "object",
            required: ["code", "name", "tankGal"],
            properties: {
              code: { type: "string", example: "T50" },
              name: { type: "string", example: "Agras T50" },
              tankGal: { type: "number", example: 10.5 },
            },
          },
          applicationRate: { type: "number", description: "Gallons per acre.", example: 2.5 },
          areaAcres: { type: "number", example: 120 },
          scheduledDate: { type: "string", format: "date", example: "2026-12-22" },
          windMph: {
            type: "number",
            nullable: true,
            description: "Last recorded wind; null until recorded.",
            example: null,
          },
          status: { type: "string", enum: [...JOB_STATUSES] },
          totalGal: {
            type: "number",
            description: "applicationRate x areaAcres, rounded to 2 decimals.",
            example: 300,
          },
          tankLoads: {
            type: "integer",
            description: "Full or partial tanks needed: ceil(totalGal / tankGal).",
            example: 29,
          },
          highWind: { type: "boolean", description: "True when wind is 10 mph or more (drift risk)." },
          canAdvance: {
            type: "boolean",
            description: `True when a wind below ${ADVANCE_BLOCK_WIND_MPH} mph is recorded. Says nothing about the status.`,
          },
          alert: { type: "string", nullable: true, description: "Set when highWind is true.", example: null },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CreateJobRequest: { ...createRequest, properties: withDateFormat(createProperties) },
      UpdateJobRequest: {
        ...updateRequest,
        minProperties: 1,
        properties: withDateFormat(updateRequest.properties as Record<string, SchemaObject>),
      },
      AdvanceJobRequest: advanceRequest,
      Error: {
        type: "object",
        required: ["error"],
        properties: {
          error: {
            type: "object",
            required: ["code", "message"],
            properties: {
              code: {
                type: "string",
                description: "Stable machine-readable code.",
                enum: [
                  "BAD_REQUEST",
                  "VALIDATION_ERROR",
                  "NOT_FOUND",
                  "INVALID_STATUS_TRANSITION",
                  "JOB_NOT_EDITABLE",
                  "WIND_REQUIRED",
                  "WIND_TOO_HIGH",
                  "INTERNAL_ERROR",
                ],
              },
              message: { type: "string" },
              details: {
                type: "array",
                description: "Per-field problems, present on VALIDATION_ERROR. An empty field means the whole body.",
                items: {
                  type: "object",
                  required: ["field", "message"],
                  properties: { field: { type: "string" }, message: { type: "string" } },
                },
              },
            },
          },
        },
      },
    },
  },
};
