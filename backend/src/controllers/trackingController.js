import { deleteTrackingLog, listTrackingLogs } from "../services/trackingService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getTrackingLogs = asyncHandler(async (req, res) => {
  const logs = await listTrackingLogs(req.validated.query);
  return sendSuccess(res, {
    message: "Tracking history retrieved.",
    data: logs,
    meta: { total: logs.length },
  });
});

export const removeTrackingLog = asyncHandler(async (req, res) => {
  const result = await deleteTrackingLog(req.validated.params.trackingId);
  return sendSuccess(res, {
    message: "Tracking entry deleted successfully.",
    data: result,
  });
});
