import { z } from "zod";
import { SHIPPING_COMPANY_STATUSES } from "../constants/domainConstants.js";
import { isSafeHttpUrl } from "../utils/urlSafety.js";

export const companyIdParamSchema = z
  .object({
    id: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9_-]+$/),
  })
  .strict();

export const listCompaniesQuerySchema = z
  .object({
    search: z.string().trim().max(150).optional().default(""),
    tracking: z.enum(["ALL", "AVAILABLE", "MANUAL"]).optional().default("ALL"),
    status: z.enum(["ALL", ...SHIPPING_COMPANY_STATUSES]).optional().default("ALL"),
  })
  .strict();

export const createCompanySchema = z
  .object({
    name: z.string().trim().min(2, "Shipping Company Name is required.").max(150),
    onlineTrackingAvailable: z.boolean().default(false),
    onlineTrackingUrl: z.string().trim().max(500).optional().default(""),
    status: z.enum(SHIPPING_COMPANY_STATUSES).optional().default("Active"),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.onlineTrackingAvailable &&
      !isSafeHttpUrl(data.onlineTrackingUrl, { blockPrivateHosts: true })
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["onlineTrackingUrl"],
        message: "Please enter a valid public Tracking Portal URL (starting with https:// or http://).",
      });
    }
  });

export const updateCompanySchema = z
  .object({
    name: z.string().trim().min(2, "Shipping Company Name is required.").max(150).optional(),
    onlineTrackingAvailable: z.boolean().optional(),
    onlineTrackingUrl: z.string().trim().max(500).optional(),
    status: z.enum(SHIPPING_COMPANY_STATUSES).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.onlineTrackingAvailable === true &&
      data.onlineTrackingUrl !== undefined &&
      !isSafeHttpUrl(data.onlineTrackingUrl, { blockPrivateHosts: true })
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["onlineTrackingUrl"],
        message: "Please enter a valid public Tracking Portal URL (starting with https:// or http://).",
      });
    }
  });

export const deleteCompanyQuerySchema = z
  .object({
    reassignToCompanyId: z
      .string()
      .trim()
      .max(20)
      .regex(/^[A-Za-z0-9_-]+$/, "Invalid replacement Shipping Company ID.")
      .optional(),
  })
  .strict();

export const deleteCompanyBodySchema = z
  .object({
    reassignToCompanyId: z
      .string()
      .trim()
      .max(20)
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional()
      .nullable(),
  })
  .strict()
  .optional()
  .default({});
