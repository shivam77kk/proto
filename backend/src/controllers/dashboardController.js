import {
  getAdminDashboardMetrics,
  getHeaderSummaryMetrics,
  getOperationsDashboardMetrics,
} from "../services/dashboardService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getAdminDashboard = asyncHandler(async (_req, res) => {
  const data = await getAdminDashboardMetrics();
  return sendSuccess(res, {
    message: "Admin dashboard metrics retrieved.",
    data,
  });
});

export const getOperationsDashboard = asyncHandler(async (_req, res) => {
  const data = await getOperationsDashboardMetrics();
  return sendSuccess(res, {
    message: "Operations dashboard metrics retrieved.",
    data,
  });
});

export const getDashboardSummary = asyncHandler(async (_req, res) => {
  const data = await getHeaderSummaryMetrics();
  return sendSuccess(res, {
    message: "Summary metrics retrieved.",
    data,
  });
});
