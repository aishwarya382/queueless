import Session from "../models/Session.js";
import Branch from "../models/Branch.js";
import { signAccessToken } from "../utils/tokens.js";
import { logAudit } from "../utils/audit.js";
import { REFRESH_COOKIE_NAME } from "../utils/authHelpers.js";

export async function getSessions(req, res, next) {
  try {
    const sessions = await Session.find({
      userId: req.user._id,
      revoked: false,
      expiresAt: { $gt: new Date() },
    })
      .select("userAgent ip isCounterSession activeCounterId createdAt lastUsedAt expiresAt")
      .sort({ lastUsedAt: -1 });

    const list = sessions.map((s) => ({
      id: s._id,
      userAgent: s.userAgent,
      ip: s.ip,
      isCounterSession: s.isCounterSession,
      activeCounterId: s.activeCounterId,
      createdAt: s.createdAt,
      lastUsedAt: s.lastUsedAt,
      expiresAt: s.expiresAt,
      isCurrent: s._id.toString() === req.auth.sessionId,
    }));

    res.json({ sessions: list });
  } catch (error) {
    next(error);
  }
}

export async function revokeSession(req, res, next) {
  try {
    const session = await Session.findById(req.params.id);
    if (!session || session.userId.toString() !== req.user._id.toString()) {
      return res.status(404).json({ message: "Session not found" });
    }

    session.revoked = true;
    session.revokedAt = new Date();
    session.revokedReason = "user_revoked";
    await session.save();

    await logAudit({
      req,
      userId: req.user._id,
      email: req.user.email,
      action: "SESSION_REVOKED",
      role: req.user.role,
      organizationId: req.auth.organizationId,
      details: { revokedSessionId: session._id },
    });

    if (session._id.toString() === req.auth.sessionId) {
      res.clearCookie(REFRESH_COOKIE_NAME, { path: "/api/auth" });
    }

    res.json({ message: "Session revoked" });
  } catch (error) {
    next(error);
  }
}

export async function switchContext(req, res, next) {
  try {
    const { organizationId, branchId, counterId } = req.body;
    const user = req.user;

    let nextOrgId = req.auth.organizationId;
    if (organizationId !== undefined) {
      if (organizationId === null) {
        nextOrgId = null;
      } else {
        const allowedOrgs = [
          user.organizationId ? String(user.organizationId) : null,
          ...(user.organizationIds || []).map(String),
        ].filter(Boolean);

        if (user.role !== "super_admin" && !allowedOrgs.includes(String(organizationId))) {
          return res.status(403).json({ message: "You do not belong to that organization" });
        }
        nextOrgId = String(organizationId);
      }
    }

    let nextBranchId = req.auth.branchId;
    if (branchId !== undefined) {
      if (branchId === null) {
        nextBranchId = null;
      } else {
        const branch = await Branch.findById(branchId);
        if (!branch) {
          return res.status(404).json({ message: "Branch not found" });
        }
        if (nextOrgId && String(branch.organizationId) !== String(nextOrgId)) {
          return res.status(403).json({ message: "Branch does not belong to selected organization" });
        }
        const userBranches = (user.branchIds || []).map(String);
        if (
          !["super_admin", "org_admin"].includes(user.role) &&
          !userBranches.includes(String(branchId))
        ) {
          return res.status(403).json({ message: "You are not assigned to that branch" });
        }
        nextBranchId = String(branchId);
      }
    }

    let nextCounterId = req.auth.counterId;
    if (counterId !== undefined) {
      if (counterId === null) {
        nextCounterId = null;
      } else {
        const assigned = (user.assignedCounterIds || []).map(String);
        if (user.role === "staff" && !assigned.includes(String(counterId))) {
          return res.status(403).json({ message: "You are not assigned to that counter" });
        }
        nextCounterId = String(counterId);
      }
    }

    req.session.activeOrganizationId = nextOrgId;
    req.session.activeBranchId = nextBranchId;
    req.session.activeCounterId = nextCounterId;
    await req.session.save();

    const accessToken = signAccessToken({
      userId: user._id,
      role: user.role,
      organizationId: nextOrgId,
      branchId: nextBranchId,
      counterId: nextCounterId,
      sessionId: req.session._id,
    });

    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "CONTEXT_SWITCHED",
      role: user.role,
      organizationId: nextOrgId,
      branchId: nextBranchId,
      details: { counterId: nextCounterId },
    });

    res.json({
      accessToken,
      activeContext: {
        organizationId: nextOrgId,
        branchId: nextBranchId,
        counterId: nextCounterId,
      },
    });
  } catch (error) {
    next(error);
  }
}
