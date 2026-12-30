import {
  createUser,
  deleteUser,
  getSuggestedEmployeeId,
  getUserById,
  listUsers,
  updateUser,
} from "../services/userService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getUsers = asyncHandler(async (req, res) => {
  const users = await listUsers(req.validated.query);
  return sendSuccess(res, {
    message: "Users retrieved.",
    data: users,
    meta: { total: users.length },
  });
});

export const getNextEmployeeId = asyncHandler(async (req, res) => {
  const result = await getSuggestedEmployeeId(req.validated.query.role);
  return sendSuccess(res, {
    message: "Suggested Employee ID generated.",
    data: result,
  });
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await getUserById(req.validated.params.id);
  return sendSuccess(res, {
    message: "User retrieved.",
    data: user,
  });
});

export const postUser = asyncHandler(async (req, res) => {
  const user = await createUser(req.validated.body, req.user.employeeId);
  return sendSuccess(res, {
    statusCode: 201,
    message: "User created successfully.",
    data: user,
  });
});

export const patchUser = asyncHandler(async (req, res) => {
  const user = await updateUser(req.validated.params.id, req.validated.body, req.user);
  return sendSuccess(res, {
    message: "User updated successfully.",
    data: user,
  });
});

export const removeUser = asyncHandler(async (req, res) => {
  const deletedUser = await deleteUser(req.validated.params.id, req.user);
  return sendSuccess(res, {
    message: "User removed successfully.",
    data: { deletedUser },
  });
});
