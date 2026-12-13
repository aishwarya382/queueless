import User from "../models/User.js";
import Session from "../models/Session.js";
import Invite from "../models/Invite.js";
import { generateOpaqueToken, hashToken } from "../utils/tokens.js";
import { logAudit } from "../utils/audit.js";
import { sendPasswordResetEmail, sendInviteEmail } from "../utils/mailer.js";

export async function verifyEmail(req, res, next) {
  try {
    const tokenHash = hashToken(req.body.token);
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    }).select("+emailVerificationTokenHash +emailVerificationExpires");

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired verification token" });
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    await user.save();

    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "EMAIL_VERIFIED",
      role: user.role,
      success: true,
    });

    res.json({ message: "Email verified successfully" });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const user = await User.findOne({ email: req.body.email });

    if (user && user.status === "active") {
      const { rawToken, tokenHash } = generateOpaqueToken();
      user.resetPasswordTokenHash = tokenHash;
      user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();
      sendPasswordResetEmail(user.email, rawToken);
    }

    res.json({ message: "If an account with that email exists, a reset link has been sent." });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const tokenHash = hashToken(req.body.token);
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    }).select("+resetPasswordTokenHash +resetPasswordExpires");

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired password reset token" });
    }

    user.passwordHash = req.body.password;
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpires = null;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    await Session.updateMany(
      { userId: user._id, revoked: false },
      { revoked: true, revokedAt: new Date(), revokedReason: "password_reset" }
    );

    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "PASSWORD_RESET",
      role: user.role,
      organizationId: user.organizationId,
      success: true,
    });

    res.json({ message: "Password reset successful. Please log in." });
  } catch (error) {
    next(error);
  }
}

export async function inviteUser(req, res, next) {
  try {
    const { email, name, role, organizationId, branchIds = [], assignedCounterIds = [] } = req.body;
    const inviterRole = req.auth.role;

    if (inviterRole === "branch_manager" && role !== "staff") {
      return res.status(403).json({ message: "Branch Managers can only invite Staff accounts" });
    }

    if (inviterRole === "org_admin" && !["branch_manager", "staff"].includes(role)) {
      return res
        .status(403)
        .json({ message: "Organization Admins can only invite Branch Managers or Staff" });
    }

    const targetOrgId = inviterRole === "super_admin" ? organizationId : req.auth.organizationId;
    if (!targetOrgId) {
      return res.status(400).json({ message: "Organization is required for staff invites" });
    }

    const existingActive = await User.findOne({ email, status: "active" });
    if (existingActive) {
      return res.status(400).json({ message: "A user with this email is already active" });
    }

    let finalBranches = branchIds;
    if (inviterRole === "branch_manager") {
      const managerBranches = (req.user.branchIds || []).map(String);
      finalBranches = branchIds.filter((id) => managerBranches.includes(String(id)));
      if (finalBranches.length === 0 && req.auth.branchId) {
        finalBranches = [req.auth.branchId];
      }
    }

    const { rawToken, tokenHash } = generateOpaqueToken();

    await User.findOneAndUpdate(
      { email },
      {
        name: name || email.split("@")[0],
        email,
        role,
        organizationId: targetOrgId,
        organizationIds: [targetOrgId],
        branchIds: finalBranches,
        assignedCounterIds,
        status: "invited",
        passwordHash: `INVITED_${generateOpaqueToken().tokenHash}`,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const invite = await Invite.create({
      email,
      name: name || "",
      role,
      organizationId: targetOrgId,
      branchIds: finalBranches,
      assignedCounterIds,
      tokenHash,
      invitedBy: req.user._id,
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    });

    sendInviteEmail(email, rawToken, role);

    await logAudit({
      req,
      userId: req.user._id,
      email: req.user.email,
      action: "INVITE_CREATED",
      role: inviterRole,
      organizationId: targetOrgId,
      details: { invitedEmail: email, invitedRole: role, inviteId: invite._id },
    });

    res.status(201).json({
      message: "Invite sent successfully",
      invite: {
        id: invite._id,
        email: invite.email,
        role: invite.role,
        organizationId: invite.organizationId,
        expiresAt: invite.expiresAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function acceptInvite(req, res, next) {
  try {
    const { token, name, password } = req.body;
    const tokenHash = hashToken(token);

    const invite = await Invite.findOne({
      tokenHash,
      status: "pending",
      expiresAt: { $gt: new Date() },
    });

    if (!invite) {
      return res.status(400).json({ message: "Invalid or expired invite link" });
    }

    const user = await User.findOne({ email: invite.email });
    if (!user) {
      return res.status(404).json({ message: "Invited user record not found" });
    }

    user.name = name;
    user.passwordHash = password;
    user.role = invite.role;
    user.organizationId = invite.organizationId;
    user.organizationIds = [invite.organizationId];
    user.branchIds = invite.branchIds;
    user.assignedCounterIds = invite.assignedCounterIds;
    user.status = "active";
    user.emailVerified = true;
    await user.save();

    invite.status = "accepted";
    invite.acceptedAt = new Date();
    await invite.save();

    await logAudit({
      req,
      userId: user._id,
      email: user.email,
      action: "INVITE_ACCEPTED",
      role: user.role,
      organizationId: user.organizationId,
      success: true,
    });

    res.json({
      message: "Invite accepted. You can now log in via the staff portal.",
      redirectTo: "/staff/login",
    });
  } catch (error) {
    next(error);
  }
}

export async function registerFcmToken(req, res, next) {
  try {
    const fcmToken = req.body.fcmToken?.trim();
    if (!fcmToken) {
      return res.status(400).json({ message: "FCM token is required" });
    }

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { fcmTokens: fcmToken },
    });

    res.json({ message: "Push notification device registered" });
  } catch (error) {
    next(error);
  }
}
