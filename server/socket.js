import { Server } from "socket.io";
import User from "./models/User.js";
import Session from "./models/Session.js";
import { verifyAccessToken } from "./utils/tokens.js";

let ioInstance = null;

export function initSocket(httpServer) {
  const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim());

  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const rawToken =
        socket.handshake.auth?.token ||
        (authHeader && authHeader.startsWith("Bearer ")
          ? authHeader.split(" ")[1]
          : null);

      if (!rawToken) {
        return next(new Error("Authentication required"));
      }

      const decoded = verifyAccessToken(rawToken);
      const user = await User.findById(decoded.userId);
      if (!user || user.status !== "active" || user.changedPasswordAfter(decoded.iat)) {
        return next(new Error("Unauthorized"));
      }

      const session = await Session.findById(decoded.sessionId);
      if (!session || session.revoked || session.expiresAt <= new Date()) {
        return next(new Error("Session expired or revoked"));
      }

      socket.auth = {
        userId: user._id.toString(),
        role: decoded.role,
        organizationId: decoded.organizationId || null,
        branchId: decoded.branchId || null,
        counterId: decoded.counterId || null,
        sessionId: decoded.sessionId,
      };

      next();
    } catch (error) {
      next(new Error("Invalid token"));
    }
  });

  ioInstance.on("connection", (socket) => {
    const { userId, organizationId, branchId, counterId } = socket.auth;

    socket.join(`user:${userId}`);
    if (organizationId) {
      socket.join(`org:${organizationId}`);
    }
    if (branchId) {
      socket.join(`branch:${branchId}`);
    }
    if (counterId) {
      socket.join(`counter:${counterId}`);
    }
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}
