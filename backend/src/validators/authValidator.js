import { z } from "zod";
import { USER_ROLES } from "../constants/domainConstants.js";

const optionalEmailOrEmpty = z
  .string()
  .trim()
  .max(191)
  .refine((val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
    message: "Please enter a valid email address.",
  });

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Full Name is required.").max(120),
    employeeId: z
      .string()
      .trim()
      .min(2, "Employee ID is required.")
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/, "Employee ID may only contain letters, numbers, hyphens, and underscores.")
      .transform((v) => v.toUpperCase()),
    email: z
      .email("Please enter a valid work email address.")
      .trim()
      .max(191)
      .transform((v) => v.toLowerCase()),
    role: z.enum(USER_ROLES).optional().default("OperationManager"),
    department: z.string().trim().max(120).optional().default(""),
    phone: z.string().trim().max(30).optional().default(""),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters long.")
      .max(128, "Password is too long."),
    remember: z.boolean().optional().default(true),
  })
  .strict();

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1, "Work email or Employee ID is required.").max(191),
    password: z.string().min(1, "Password is required.").max(128),
    remember: z.boolean().optional().default(true),
  })
  .strict();

export { optionalEmailOrEmpty };
