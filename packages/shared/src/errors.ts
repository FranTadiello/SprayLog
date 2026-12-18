import { COMPLETE_BLOCK_WIND_MPH, type JobStatus } from "./constants";

/** HTTP-agnostic codes; the API layer maps them to status codes. */
export type DomainErrorCode =
  | "INVALID_STATUS_TRANSITION"
  | "WIND_REQUIRED"
  | "WIND_TOO_HIGH"
  | "JOB_NOT_EDITABLE";

export class DomainError extends Error {
  readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class InvalidStatusTransitionError extends DomainError {
  readonly from: JobStatus;
  readonly to: JobStatus;

  constructor(from: JobStatus, to: JobStatus) {
    super(
      "INVALID_STATUS_TRANSITION",
      `Invalid status transition: ${from} -> ${to}. Status can only advance one step at a time.`,
    );
    this.from = from;
    this.to = to;
  }
}

export class WindRequiredError extends DomainError {
  constructor() {
    super("WIND_REQUIRED", "Wind speed (windMph) is required to complete a job.");
  }
}

export class WindTooHighError extends DomainError {
  readonly windMph: number;

  constructor(windMph: number) {
    super(
      "WIND_TOO_HIGH",
      `Cannot complete job: wind is ${windMph} mph (limit is below ${COMPLETE_BLOCK_WIND_MPH} mph).`,
    );
    this.windMph = windMph;
  }
}

export class JobNotEditableError extends DomainError {
  readonly status: JobStatus;

  constructor(status: JobStatus = "COMPLETED") {
    super("JOB_NOT_EDITABLE", "Completed jobs cannot be edited.");
    this.status = status;
  }
}
