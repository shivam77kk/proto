import {
  createShippingCompany,
  deleteShippingCompany,
  getShippingCompanyById,
  listShippingCompanies,
  updateShippingCompany,
} from "../services/shippingCompanyService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getShippingCompanies = asyncHandler(async (req, res) => {
  const companies = await listShippingCompanies(req.validated.query);
  return sendSuccess(res, {
    message: "Shipping companies retrieved.",
    data: companies,
    meta: { total: companies.length },
  });
});

export const getShippingCompany = asyncHandler(async (req, res) => {
  const company = await getShippingCompanyById(req.validated.params.id);
  return sendSuccess(res, {
    message: "Shipping company retrieved.",
    data: company,
  });
});

export const postShippingCompany = asyncHandler(async (req, res) => {
  const company = await createShippingCompany(req.validated.body, req.user.employeeId);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Shipping company added successfully.",
    data: company,
  });
});

export const patchShippingCompany = asyncHandler(async (req, res) => {
  const company = await updateShippingCompany(
    req.validated.params.id,
    req.validated.body,
    req.user.employeeId
  );
  return sendSuccess(res, {
    message: "Shipping company updated successfully.",
    data: company,
  });
});

export const removeShippingCompany = asyncHandler(async (req, res) => {
  const bodyTarget = req.validated.body?.reassignToCompanyId || null;
  const queryTarget = req.validated.query?.reassignToCompanyId || null;

  const result = await deleteShippingCompany(
    req.validated.params.id,
    bodyTarget || queryTarget,
    req.user.employeeId
  );
  return sendSuccess(res, {
    message: "Shipping company deleted successfully.",
    data: result,
  });
});
