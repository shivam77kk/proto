import {
  createContainer,
  deleteContainer,
  getContainerDetail,
  listContainers,
  updateContainer,
  updateContainerStatus,
} from "../services/containerService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getContainers = asyncHandler(async (req, res) => {
  const containers = await listContainers(req.validated.query);
  return sendSuccess(res, {
    message: "Containers retrieved.",
    data: containers,
    meta: { total: containers.length },
  });
});

export const getContainer = asyncHandler(async (req, res) => {
  const detail = await getContainerDetail(req.validated.params.containerId);
  return sendSuccess(res, {
    message: "Container detail retrieved.",
    data: detail,
  });
});

export const postContainer = asyncHandler(async (req, res) => {
  const created = await createContainer(req.validated.body, req.user.employeeId);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Container added successfully.",
    data: created,
  });
});

export const patchContainer = asyncHandler(async (req, res) => {
  const updated = await updateContainer(
    req.validated.params.containerId,
    req.validated.body,
    req.user.employeeId
  );
  return sendSuccess(res, {
    message: "Container updated successfully.",
    data: updated,
  });
});

export const patchContainerStatus = asyncHandler(async (req, res) => {
  const updated = await updateContainerStatus(
    req.validated.params.containerId,
    req.validated.body,
    req.user.employeeId
  );
  return sendSuccess(res, {
    message: "Container status updated successfully.",
    data: updated,
  });
});

export const removeContainer = asyncHandler(async (req, res) => {
  const result = await deleteContainer(req.validated.params.containerId);
  return sendSuccess(res, {
    message: "Container deleted successfully.",
    data: result,
  });
});
