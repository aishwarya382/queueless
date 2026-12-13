import AuditLog from "../models/AuditLog.js";

export async function logAudit({
  req = null,
  userId = null,
  email = "",
  action,
  role = null,
  organizationId = null,
  branchId = null,
  success = true,
  details = {},
}) {
  try {
    await AuditLog.create({
      userId,
      email,
      action,
      role,
      organizationId,
      branchId,
      ip: req?.ip || req?.headers?.["x-forwarded-for"] || "",
      userAgent: req?.headers?.["user-agent"] || "",
      success,
      details,
    });
  } catch (error) {
    // Audit logging should never crash the primary request flow
    if (process.env.NODE_ENV !== "test") {
      console.error("Audit log failed:", error.message);
    }
  }
}
