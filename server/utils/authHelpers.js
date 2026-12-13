import Session from "../models/Session.js";
import Organization from "../models/Organization.js";
import Branch from "../models/Branch.js";
import Queue from "../models/Queue.js";
import {
  signAccessToken,
  generateOpaqueToken,
  getRefreshCookieOptions,
} from "./tokens.js";
import { issueCsrfCookie } from "../middleware/csrf.js";
import { logAudit } from "./audit.js";

export const REFRESH_COOKIE_NAME = "qless_refresh";
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const REFRESH_TTL_DAYS = 7;

export function getRedirectPath(role) {
  const routes = {
    super_admin: "/admin/dashboard",
    org_admin: "/org/dashboard",
    branch_manager: "/branch/dashboard",
    staff: "/staff/dashboard",
    customer: "/app/home",
  };
  return routes[role] || "/app/home";
}

export function getDefaultContext(user) {
  const orgId = user.organizationId || user.organizationIds?.[0] || null;
  const branchId = user.branchIds?.[0] || null;
  const counterId =
    user.role === "staff" && user.assignedCounterIds?.length === 1
      ? user.assignedCounterIds[0]
      : null;

  return {
    organizationId: orgId ? String(orgId) : null,
    branchId: branchId ? String(branchId) : null,
    counterId: counterId ? String(counterId) : null,
  };
}

export async function getAvailableContexts(user) {
  const orgIds = [];
  if (user.organizationId) {
    orgIds.push(String(user.organizationId));
  }
  for (const id of user.organizationIds || []) {
    if (!orgIds.includes(String(id))) {
      orgIds.push(String(id));
    }
  }

  let organizations = [];
  if (user.role === "super_admin") {
    organizations = await Organization.find({ isActive: true }).select("name slug type");
  } else if (orgIds.length > 0) {
    organizations = await Organization.find({ _id: { $in: orgIds } }).select("name slug type");
  }

  let branches = [];
  if (user.role === "org_admin" && orgIds.length > 0) {
    branches = await Branch.find({
      organizationId: { $in: orgIds },
      isActive: true,
    }).select("name code organizationId");
  } else if ((user.branchIds || []).length > 0) {
    branches = await Branch.find({
      _id: { $in: user.branchIds },
      isActive: true,
    }).select("name code organizationId");
  }

  let counters = [];
  if ((user.assignedCounterIds || []).length > 0) {
    counters = await Queue.find({
      _id: { $in: user.assignedCounterIds },
    }).select("name location branchId organizationId");
  }

  return { organizations, branches, counters };
}

// Shared password + account-status + lock check used by customer, staff, and admin logins
export async function checkAccountAndPassword(req, res, user, password, identifier) {
  if (user.status === "suspended") {
    res.status(403).json({ message: "Account is suspended" });
    return false;
  }

  if (user.status === "invited") {
    res.status(403).json({ message: "Please accept your invite link before logging in" });
    return false;
  }

  if (user.isLocked()) {
    res.status(423).json({
      message: "Account is temporarily locked due to failed attempts. Try again later.",
    });
    return false;
  }

  const isMatch = await user.matchPassword(password);
  if (isMatch) {
    return true;
  }

  user.failedLoginAttempts += 1;
  if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
    user.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    await user.save();
    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "ACCOUNT_LOCKED",
      role: user.role,
      organizationId: user.organizationId,
      success: false,
      details: { failedAttempts: user.failedLoginAttempts },
    });
  } else {
    await user.save();
    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "LOGIN_FAILED",
      role: user.role,
      organizationId: user.organizationId,
      success: false,
      details: { identifier, reason: "wrong_password" },
    });
  }

  res.status(401).json({ message: "Invalid credentials" });
  return false;
}

export async function createSessionAndIssueTokens(req, res, user, isCounterSession = false) {
  const activeContext = getDefaultContext(user);
  const { rawToken, tokenHash } = generateOpaqueToken();
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  const session = await Session.create({
    userId: user._id,
    refreshTokenHash: tokenHash,
    userAgent: req.headers["user-agent"] || "Unknown device",
    ip: req.ip || "",
    isCounterSession,
    activeOrganizationId: activeContext.organizationId,
    activeBranchId: activeContext.branchId,
    activeCounterId: activeContext.counterId,
    expiresAt,
  });

  const accessToken = signAccessToken({
    userId: user._id,
    role: user.role,
    organizationId: activeContext.organizationId,
    branchId: activeContext.branchId,
    counterId: activeContext.counterId,
    sessionId: session._id,
  });

  res.cookie(REFRESH_COOKIE_NAME, rawToken, getRefreshCookieOptions());
  const csrfToken = issueCsrfCookie(res);
  const availableContexts = await getAvailableContexts(user);

  return { accessToken, csrfToken, session, activeContext, availableContexts };
}
