export class AppError extends Error {
  constructor(message, statusCode = 500, code = "INTERNAL_ERROR", details = undefined, options = undefined) {
    super(message, options?.cause ? { cause: options.cause } : undefined);
    const parsedStatus = Number.isInteger(statusCode) && statusCode >= 400 && statusCode <= 599
      ? statusCode
      : 500;
    this.name = "AppError";
    this.statusCode = parsedStatus;
    this.code = String(code || "INTERNAL_ERROR");
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}
