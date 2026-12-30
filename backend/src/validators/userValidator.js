import { z } from "zod";
import { USER_ROLES } from "../constants/domainConstants.js";

export const userIdParamSchema = z
  .object({
    id: z.string().trim().min(1).max(30).regex(/^[A-Za-z0-9_-]+$/),
  })
  .strict();

export const listUsersQuerySchema = z
  .object({
    search: z.string().trim().max(120).optional().default(""),
    role: z.enum(["ALL", ...USER_ROLES]).optional().default("ALL"),
    active: z.enum(["ALL", "ACTIVE", "INACTIVE"]).optional().default("ALL"),
  })
  .strict();

export const nextEmployeeIdQuerySchema = z
  .object({
    role: z.enum(USER_ROLES).optional().default("OperationManager"),
  })
  .strict();

export const createUserSchema = z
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
    role: z.enum(USER_ROLES),
    department: z.string().trim().max(120).optional().default(""),
    phone: z.string().trim().max(30).optional().default(""),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters long.")
      .max(128),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2, "Full Name is required.").max(120).optional(),
    employeeId: z
      .string()
      .trim()
      .min(2, "Employee ID is required.")
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/, "Employee ID may only contain letters, numbers, hyphens, and underscores.")
      .transform((v) => v.toUpperCase())
      .optional(),
    email: z
      .email("Please enter a valid work email address.")
      .trim()
      .max(191)
      .transform((v) => v.toLowerCase())
      .optional(),
    role: z.enum(USER_ROLES).optional(),
    department: z.string().trim().max(120).optional(),
    phone: z.string().trim().max(30).optional(),
    newPassword: z
      .string()
      .min(6, "New password must be at least 6 characters long.")
      .max(128)
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict();
