import { z } from "zod";

export const syncJobIdParamSchema = z
  .object({
    jobId: z.string().trim().min(1).max(24).regex(/^[A-Za-z0-9_-]+$/),
  })
  .strict();

export const listSyncJobsQuerySchema = z
  .object({
    containerId: z
      .string()
      .trim()
      .max(30)
      .optional()
      .default("")
      .transform((v) => v.toUpperCase()),
  })
  .strict();

export const triggerSyncJobSchema = z
  .object({
    containerId: z
      .string()
      .trim()
      .min(3, "Container ID is required.")
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/)
      .transform((v) => v.toUpperCase()),
  })
  .strict();
