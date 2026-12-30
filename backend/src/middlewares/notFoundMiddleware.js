import { sendError } from "../utils/apiResponse.js";

export function notFoundMiddleware(req, res) {
  return sendError(res, {
    statusCode: 404,
    code: "NOT_FOUND",
    message: "The requested resource was not found.",
    requestId: req?.requestId,
  });
}
