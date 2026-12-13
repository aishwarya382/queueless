import crypto from "crypto";
import jwt from "jsonwebtoken";

function getAccessSecret() {
  return process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
}

export function signAccessToken({
  userId,
  role,
  organizationId = null,
  branchId = null,
  counterId = null,
  sessionId,
}) {
  return jwt.sign(
    {
      userId: String(userId),
      role,
      organizationId: organizationId ? String(organizationId) : null,
      branchId: branchId ? String(branchId) : null,
      counterId: counterId ? String(counterId) : null,
      sessionId: String(sessionId),
    },
    getAccessSecret(),
    { expiresIn: "15m" }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getAccessSecret());
}

export function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateOpaqueToken() {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
}

export function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}
