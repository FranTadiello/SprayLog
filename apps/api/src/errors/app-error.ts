export interface ErrorDetail {
  field: string;
  message: string;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: ErrorDetail[];

  constructor(statusCode: number, code: string, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found.") {
    super(404, "NOT_FOUND", message);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation failed.", details?: ErrorDetail[]) {
    super(422, "VALIDATION_ERROR", message, details);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflict.", code = "CONFLICT") {
    super(409, code, message);
  }
}
