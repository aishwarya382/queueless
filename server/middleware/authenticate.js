import User from "../models/User.js";
import Session from "../models/Session.js";
import { verifyAccessToken } from "../utils/tokens.js";

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = verifyAccessToken(token);

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ message: "User no longer exists" });
    }

    if (user.status === "suspended") {
      return res.status(403).json({ message: "Account is suspended" });
    }

    if (user.status !== "active") {
      return res.status(403).json({ message: "Account is not active" });
    }

    if (user.changedPasswordAfter(decoded.iat)) {
      return res.status(401).json({ message: "Password changed. Please log in again." });
    }

    const session = await Session.findById(decoded.sessionId);
    if (!session || session.revoked || session.expiresAt <= new Date()) {
      return res.status(401).json({ message: "Session expired or revoked" });
    }

    if (session.userId.toString() !== user._id.toString()) {
      return res.status(401).json({ message: "Invalid session" });
    }

    req.user = user;
    req.session = session;
    req.auth = {
      userId: user._id.toString(),
      role: decoded.role,
      organizationId: decoded.organizationId || null,
      branchId: decoded.branchId || null,
      counterId: decoded.counterId || null,
      sessionId: decoded.sessionId,
    };

    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}
