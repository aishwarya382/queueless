import admin from "firebase-admin";
import User from "../models/User.js";
import { getIO } from "../socket.js";

let firebaseReady = false;
let initAttempted = false;

function initFirebase() {
  if (initAttempted) return firebaseReady;
  initAttempted = true;

  try {
    if (admin.apps.length > 0) {
      firebaseReady = true;
      return true;
    }

    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      const creds = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      admin.initializeApp({ credential: admin.credential.cert(creds) });
      firebaseReady = true;
    } else if (
      process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
    ) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
        }),
      });
      firebaseReady = true;
    }
  } catch (error) {
    if (process.env.NODE_ENV !== "test") {
      console.error("Firebase init skipped:", error.message);
    }
  }

  return firebaseReady;
}

export async function sendLeavePush({ userId, tokenId, title, body, status }) {
  // Emit real-time Socket.IO event if user is connected in browser
  const io = getIO();
  if (io) {
    io.to(`user:${userId}`).emit("leave:alert", {
      tokenId: String(tokenId),
      title,
      body,
      status,
      sentAt: new Date().toISOString(),
    });
  }

  const user = await User.findById(userId).select("+fcmTokens");
  const tokens = user?.fcmTokens || [];

  if (!initFirebase() || tokens.length === 0) {
    if (process.env.NODE_ENV === "development") {
      console.log(`[QLess Push] ${title} -> ${body}`);
    }
    return { deliveredVia: "socket_or_log", fcmSent: 0 };
  }

  try {
    const response = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: {
        tokenId: String(tokenId),
        status: String(status),
      },
    });

    // Clean up expired or unregistered FCM device tokens
    const invalidTokens = [];
    response.responses.forEach((item, index) => {
      if (!item.success) {
        const code = item.error?.code;
        if (
          code === "messaging/registration-token-not-registered" ||
          code === "messaging/invalid-registration-token"
        ) {
          invalidTokens.push(tokens[index]);
        }
      }
    });

    if (invalidTokens.length > 0) {
      await User.findByIdAndUpdate(userId, {
        $pull: { fcmTokens: { $in: invalidTokens } },
      });
    }

    return { deliveredVia: "fcm", fcmSent: response.successCount };
  } catch (error) {
    return { deliveredVia: "socket_or_log", fcmSent: 0 };
  }
}
