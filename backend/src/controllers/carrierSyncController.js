import { deleteSyncJob, listSyncJobs, triggerCarrierSync } from "../services/carrierSyncService.js";
import { AppError } from "../utils/appError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getSyncJobs = asyncHandler(async (req, res) => {
  const { containerId } = req.validated.query;
  if (req.user.role !== "Admin" && !containerId) {
    throw new AppError(
      "You do not have permission to list all carrier sync records.",
      403,
      "FORBIDDEN"
    );
  }
  const result = await listSyncJobs({ containerId });
  return sendSuccess(res, {
    message: "Carrier sync jobs retrieved.",
    data: result,
    meta: { total: result.jobs.length },
  });
});

export const postSyncJob = asyncHandler(async (req, res) => {
  const result = await triggerCarrierSync(req.validated.body.containerId);
  return sendSuccess(res, {
    statusCode: 202,
    message: "Carrier sync request accepted.",
    data: result,
  });
});

export const removeSyncJob = asyncHandler(async (req, res) => {
  const result = await deleteSyncJob(req.validated.params.jobId);
  return sendSuccess(res, {
    message: "Sync record deleted successfully.",
    data: result,
  });
});
