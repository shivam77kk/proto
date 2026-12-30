import { z } from "zod";
import { CONTAINER_STATUSES } from "../constants/domainConstants.js";

export const trackingIdParamSchema = z
  .object({
    trackingId: z.string().trim().min(1).max(24).regex(/^[A-Za-z0-9_-]+$/),
  })
  .strict();

export const listTrackingQuerySchema = z
  .object({
    search: z.string().trim().max(150).optional().default(""),
    actor: z.enum(["ALL", "SYSTEM", "OM"]).optional().default("ALL"),
    status: z.enum(["ALL", ...CONTAINER_STATUSES]).optional().default("ALL"),
    containerId: z
      .string()
      .trim()
      .max(30)
      .optional()
      .default("")
      .transform((v) => v.toUpperCase()),
    limit: z.coerce.number().int().min(1).max(500).optional().default(200),
  })
  .strict();
