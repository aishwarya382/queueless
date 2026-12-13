import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{7,15}$/, "Please enter a valid phone number")
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100),
});

export const customerLoginSchema = z.object({
  identifier: z.string().trim().min(3, "Email or phone is required"),
  password: z.string().min(1, "Password is required"),
});

export const staffLoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email").toLowerCase(),
  password: z.string().min(1, "Password is required"),
  forceReplaceSession: z.boolean().optional(),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const switchContextSchema = z.object({
  organizationId: z.string().trim().min(1).optional().nullable(),
  branchId: z.string().trim().min(1).optional().nullable(),
  counterId: z.string().trim().min(1).optional().nullable(),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(10, "Verification token is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, "Reset token is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const inviteSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  name: z.string().trim().min(2).max(80).optional(),
  role: z.enum(["org_admin", "branch_manager", "staff"]),
  organizationId: z.string().trim().optional(),
  branchIds: z.array(z.string().trim()).optional(),
  assignedCounterIds: z.array(z.string().trim()).optional(),
});

export const acceptInviteSchema = z.object({
  token: z.string().trim().min(10, "Invite token is required"),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});
