import User from "../models/User.js";
import Session from "../models/Session.js";
import {
  signAccessToken,
  generateOpaqueToken,
  hashToken,
  getRefreshCookieOptions,
} from "../utils/tokens.js";
import { issueCsrfCookie } from "../middleware/csrf.js";
import { logAudit } from "../utils/audit.js";
import { sendVerificationEmail } from "../utils/mailer.js";
import {
  REFRESH_COOKIE_NAME,
  getRedirectPath,
  getAvailableContexts,
  checkAccountAndPassword,
  createSessionAndIssueTokens,
} from "../utils/authHelpers.js";

function buildIdentifierQuery(identifier) {
  const cleaned = identifier.trim();
  const email = cleaned.toLowerCase();
  const phone = cleaned.replace(/[\s-]/g, "");
  const digits = phone.replace(/^\+/, "");

  const query = [{ email }, { phone }];
  if (/^\d{10}$/.test(digits)) {
    query.push({ phone: { $regex: `${digits}$` } });
  }
  return query;
}

export async function getCsrfToken(req, res) {
  const csrfToken = issueCsrfCookie(res);
  res.json({ csrfToken });
}

export async function register(req, res, next) {
  try {
    const { name, email, phone, password } = req.body;

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(400).json({ message: "Unable to create account with provided details" });
    }

    if (phone) {
      const existingPhone = await User.findOne({ phone });
      if (existingPhone) {
        return res.status(400).json({ message: "Unable to create account with provided details" });
      }
    }

    const { rawToken, tokenHash } = generateOpaqueToken();

    const user = await User.create({
      name,
      email,
      phone: phone || undefined,
      passwordHash: password,
      role: "customer",
      status: "active",
      emailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    sendVerificationEmail(user.email, rawToken);
    const tokens = await createSessionAndIssueTokens(req, res, user);

    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "REGISTER",
      role: user.role,
      success: true,
    });

    res.status(201).json({
      accessToken: tokens.accessToken,
      csrfToken: tokens.csrfToken,
      user: user.toJSON(),
      activeContext: tokens.activeContext,
      availableContexts: tokens.availableContexts,
      redirectTo: getRedirectPath(user.role),
      verificationRequired: true,
    });
  } catch (error) {
    next(error);
  }
}

export async function customerLogin(req, res, next) {
  try {
    const { identifier, password } = req.body;
    const user = await User.findOne({
      $or: buildIdentifierQuery(identifier),
    }).select("+passwordHash");

    if (!user || user.role !== "customer") {
      await logAudit({
        req,
        email: identifier.trim().toLowerCase(),
        action: "LOGIN_FAILED",
        success: false,
        details: { portal: "customer" },
      });
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const ok = await checkAccountAndPassword(req, res, user, password, identifier);
    if (!ok) return;

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await createSessionAndIssueTokens(req, res, user);

    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "LOGIN_SUCCESS",
      role: user.role,
      success: true,
    });

    res.json({
      accessToken: tokens.accessToken,
      csrfToken: tokens.csrfToken,
      user: user.toJSON(),
      activeContext: tokens.activeContext,
      availableContexts: tokens.availableContexts,
      redirectTo: getRedirectPath(user.role),
    });
  } catch (error) {
    next(error);
  }
}

export async function staffLogin(req, res, next) {
  try {
    const { email, password, forceReplaceSession } = req.body;
    const user = await User.findOne({ email }).select("+passwordHash");
    const allowedRoles = ["org_admin", "branch_manager", "staff"];

    if (!user || !allowedRoles.includes(user.role)) {
      await logAudit({
        req,
        email,
        action: "LOGIN_FAILED",
        success: false,
        details: { portal: "staff" },
      });
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const ok = await checkAccountAndPassword(req, res, user, password, email);
    if (!ok) return;

    // Optional single active counter session rule for Counter Staff
    if (user.role === "staff") {
      const existingSession = await Session.findOne({
        userId: user._id,
        isCounterSession: true,
        revoked: false,
        expiresAt: { $gt: new Date() },
      });

      if (existingSession && !forceReplaceSession) {
        return res.status(409).json({
          code: "ACTIVE_COUNTER_SESSION",
          message:
            "You already have an active counter session on another device. Confirm to end it and continue.",
          activeSession: {
            id: existingSession._id,
            userAgent: existingSession.userAgent,
            lastUsedAt: existingSession.lastUsedAt,
          },
        });
      }

      if (existingSession && forceReplaceSession) {
        await Session.updateMany(
          { userId: user._id, isCounterSession: true, revoked: false },
          { revoked: true, revokedAt: new Date(), revokedReason: "replaced_by_new_login" }
        );
        await logAudit({
          req,
          userId: user._id,
          email: user.email,
          action: "SESSION_REVOKED",
          role: user.role,
          organizationId: user.organizationId,
          details: { reason: "replaced_by_new_counter_login" },
        });
      }
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await createSessionAndIssueTokens(req, res, user, user.role === "staff");

    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "LOGIN_SUCCESS",
      role: user.role,
      organizationId: user.organizationId,
      branchId: tokens.activeContext.branchId,
      success: true,
    });

    res.json({
      accessToken: tokens.accessToken,
      csrfToken: tokens.csrfToken,
      user: user.toJSON(),
      activeContext: tokens.activeContext,
      availableContexts: tokens.availableContexts,
      needsCounterSelection: user.role === "staff" && (user.assignedCounterIds?.length || 0) > 1,
      redirectTo: getRedirectPath(user.role),
    });
  } catch (error) {
    next(error);
  }
}

export async function adminLogin(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user || user.role !== "super_admin") {
      await logAudit({
        req,
        email,
        action: "LOGIN_FAILED",
        success: false,
        details: { portal: "admin" },
      });
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const ok = await checkAccountAndPassword(req, res, user, password, email);
    if (!ok) return;

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await createSessionAndIssueTokens(req, res, user);

    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "LOGIN_SUCCESS",
      role: user.role,
      success: true,
    });

    res.json({
      accessToken: tokens.accessToken,
      csrfToken: tokens.csrfToken,
      user: user.toJSON(),
      activeContext: tokens.activeContext,
      availableContexts: tokens.availableContexts,
      redirectTo: getRedirectPath(user.role),
    });
  } catch (error) {
    next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawRefresh) {
      return res.status(401).json({ message: "Refresh token missing" });
    }

    const incomingHash = hashToken(rawRefresh);
    const session = await Session.findOne({
      $or: [{ refreshTokenHash: incomingHash }, { usedTokenHashes: incomingHash }],
    }).select("+usedTokenHashes");

    if (!session) {
      return res.status(401).json({ message: "Invalid refresh token" });
    }

    // If an old or revoked refresh token is reused, revoke every session for this user
    if (session.revoked || session.usedTokenHashes.includes(incomingHash)) {
      await Session.updateMany(
        { userId: session.userId, revoked: false },
        { revoked: true, revokedAt: new Date(), revokedReason: "token_reuse" }
      );
      await logAudit({
        req,
        userId: session.userId,
        action: "TOKEN_REUSE_DETECTED",
        success: false,
        details: { sessionId: session._id },
      });
      res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
      return res.status(401).json({
        message: "Refresh token reuse detected. All sessions have been revoked.",
      });
    }

    if (session.expiresAt <= new Date()) {
      session.revoked = true;
      session.revokedAt = new Date();
      session.revokedReason = "expired";
      await session.save();
      res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
      return res.status(401).json({ message: "Session expired. Please log in again." });
    }

    const user = await User.findById(session.userId);
    if (!user || user.status !== "active") {
      return res.status(401).json({ message: "Account unavailable" });
    }

    const lastUsedSec = Math.floor(session.lastUsedAt.getTime() / 1000);
    if (user.changedPasswordAfter(lastUsedSec)) {
      session.revoked = true;
      session.revokedAt = new Date();
      session.revokedReason = "password_changed";
      await session.save();
      res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
      return res.status(401).json({ message: "Password changed. Please log in again." });
    }

    // Rotate refresh token on every refresh
    const { rawToken: newRawRefresh, tokenHash: newHash } = generateOpaqueToken();
    session.usedTokenHashes.push(incomingHash);
    if (session.usedTokenHashes.length > 20) {
      session.usedTokenHashes = session.usedTokenHashes.slice(-20);
    }
    session.refreshTokenHash = newHash;
    session.lastUsedAt = new Date();
    await session.save();

    const activeContext = {
      organizationId: session.activeOrganizationId
        ? String(session.activeOrganizationId)
        : user.organizationId
        ? String(user.organizationId)
        : null,
      branchId: session.activeBranchId
        ? String(session.activeBranchId)
        : user.branchIds?.[0]
        ? String(user.branchIds[0])
        : null,
      counterId: session.activeCounterId ? String(session.activeCounterId) : null,
    };

    const accessToken = signAccessToken({
      userId: user._id,
      role: user.role,
      organizationId: activeContext.organizationId,
      branchId: activeContext.branchId,
      counterId: activeContext.counterId,
      sessionId: session._id,
    });

    res.cookie(REFRESH_COOKIE_NAME, newRawRefresh, getRefreshCookieOptions());
    const csrfToken = issueCsrfCookie(res);
    const availableContexts = await getAvailableContexts(user);

    res.json({
      accessToken,
      csrfToken,
      user: user.toJSON(),
      activeContext,
      availableContexts,
    });
  } catch (error) {
    next(error);
  }
}

export async function logout(req, res, next) {
  try {
    req.session.revoked = true;
    req.session.revokedAt = new Date();
    req.session.revokedReason = "user_logout";
    await req.session.save();

    await logAudit({
      req,
      userId: req.user._id,
      email: req.user.email,
      action: "LOGOUT",
      role: req.user.role,
      organizationId: req.auth.organizationId,
      success: true,
    });

    res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
    res.json({ message: "Logged out successfully" });
  } catch (error) {
    next(error);
  }
}

export async function logoutAll(req, res, next) {
  try {
    await Session.updateMany(
      { userId: req.user._id, revoked: false },
      { revoked: true, revokedAt: new Date(), revokedReason: "logout_all" }
    );

    await logAudit({
      req,
      userId: req.user._id,
      email: req.user.email,
      action: "LOGOUT_ALL",
      role: req.user.role,
      organizationId: req.auth.organizationId,
      success: true,
    });

    res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
    res.json({ message: "Logged out of all devices" });
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    const availableContexts = await getAvailableContexts(req.user);
    res.json({
      user: req.user.toJSON(),
      activeContext: {
        organizationId: req.auth.organizationId,
        branchId: req.auth.branchId,
        counterId: req.auth.counterId,
      },
      availableContexts,
      redirectTo: getRedirectPath(req.user.role),
    });
  } catch (error) {
    next(error);
  }
}
