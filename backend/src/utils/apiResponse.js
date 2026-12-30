export function sendSuccess(res, { statusCode = 200, message = "OK", data = null, meta } = {}) {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

export function sendError(
  res,
  { statusCode = 500, message = "Request failed", code = "INTERNAL_ERROR", details, requestId } = {}
) {
  const safeStatus = Number.isInteger(statusCode) && statusCode >= 400 && statusCode <= 599
    ? statusCode
    : 500;
  const payload = {
    success: false,
    message,
    code,
  };
  if (requestId) {
    payload.requestId = requestId;
  }
  if (details !== undefined) {
    payload.details = details;
  }
  return res.status(safeStatus).json(payload);
}
