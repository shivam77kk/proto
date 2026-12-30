import { z } from "zod";
import { CONTAINER_STATUSES } from "../constants/domainConstants.js";
import { optionalEmailOrEmpty } from "./authValidator.js";

const etaField = z
  .union([z.string(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return "";
    return val.trim();
  })
  .refine(
    (val) => {
      if (val === undefined || val === "") return true;
      return !Number.isNaN(new Date(val).getTime());
    },
    { message: "Please provide a valid ETA date and time." }
  );

export const containerIdParamSchema = z
  .object({
    containerId: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/, "Invalid Container ID format.")
      .transform((v) => v.toUpperCase()),
  })
  .strict();

export const listContainersQuerySchema = z
  .object({
    scope: z.enum(["ACTIVE", "DELAYED", "ARCHIVED", "ALL"]).optional().default("ALL"),
    status: z.enum(["ALL", ...CONTAINER_STATUSES]).optional().default("ALL"),
    companyId: z.string().trim().max(20).optional().default("ALL"),
    search: z.string().trim().max(150).optional().default(""),
    sort: z.enum(["UPDATED_DESC", "ETA_ASC", "ID_ASC"]).optional().default("UPDATED_DESC"),
  })
  .strict();

export const createContainerSchema = z
  .object({
    containerId: z
      .string()
      .trim()
      .min(3, "Container ID is required.")
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/, "Container ID may only contain letters, numbers, hyphens, and underscores.")
      .transform((v) => v.toUpperCase()),
    sourcePort: z.string().trim().min(2, "Source Port is required.").max(150),
    destinationPort: z.string().trim().min(2, "Destination Port is required.").max(150),
    eta: etaField,
    shippingCompanyId: z.string().trim().min(1, "Shipping Company is required.").max(20),
    customerName: z.string().trim().min(2, "Customer Name is required.").max(150),
    itemName: z.string().trim().max(200).optional().default(""),
    address: z.string().trim().max(1000).optional().default(""),
    customerPhone: z.string().trim().max(40).optional().default(""),
    customerEmail: optionalEmailOrEmpty.optional().default(""),
    status: z.enum(CONTAINER_STATUSES).optional().default("YetToStart"),
    initialComment: z.string().trim().max(1000).optional().default(""),
  })
  .strict();

export const updateContainerSchema = z
  .object({
    sourcePort: z.string().trim().min(2, "Source Port is required.").max(150).optional(),
    destinationPort: z.string().trim().min(2, "Destination Port is required.").max(150).optional(),
    eta: etaField,
    shippingCompanyId: z.string().trim().min(1, "Shipping Company is required.").max(20).optional(),
    customerName: z.string().trim().min(2, "Customer Name is required.").max(150).optional(),
    itemName: z.string().trim().max(200).optional(),
    address: z.string().trim().max(1000).optional(),
    customerPhone: z.string().trim().max(40).optional(),
    customerEmail: optionalEmailOrEmpty.optional(),
    status: z.enum(CONTAINER_STATUSES).optional(),
    statusComment: z.string().trim().max(1000).optional().default(""),
  })
  .strict();

export const updateContainerStatusSchema = z
  .object({
    newStatus: z.enum(CONTAINER_STATUSES),
    comment: z.string().trim().min(1, "Please enter a note explaining this status update.").max(1000),
    location: z.string().trim().max(150).optional().default(""),
    milestoneTitle: z.string().trim().max(180).optional().default(""),
    vesselName: z.string().trim().max(150).optional().default(""),
  })
  .strict();
