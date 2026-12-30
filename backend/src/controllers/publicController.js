import { getPublicOverviewMetrics } from "../services/publicService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getPublicOverview = asyncHandler(async (_req, res) => {
  const data = await getPublicOverviewMetrics();
  return sendSuccess(res, {
    message: "Public overview metrics retrieved.",
    data,
  });
});
