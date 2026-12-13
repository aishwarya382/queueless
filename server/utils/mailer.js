// In-memory outbox for automated tests; in development we log links to console (no paid email API)
export const devOutbox = [];

function recordMessage(entry) {
  devOutbox.push({ ...entry, sentAt: new Date() });
  if (devOutbox.length > 50) {
    devOutbox.shift();
  }
  if (process.env.NODE_ENV === "development") {
    console.log(`[QLess Mailer] ${entry.type} -> ${entry.to}: ${entry.linkOrCode}`);
  }
}

export function sendVerificationEmail(email, rawToken) {
  const baseUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const link = `${baseUrl}/verify-email?token=${rawToken}`;
  recordMessage({ type: "VERIFY_EMAIL", to: email, token: rawToken, linkOrCode: link });
}

export function sendPasswordResetEmail(email, rawToken) {
  const baseUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const link = `${baseUrl}/reset-password?token=${rawToken}`;
  recordMessage({ type: "RESET_PASSWORD", to: email, token: rawToken, linkOrCode: link });
}

export function sendInviteEmail(email, rawToken, role) {
  const baseUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const link = `${baseUrl}/accept-invite?token=${rawToken}`;
  recordMessage({ type: "STAFF_INVITE", to: email, role, token: rawToken, linkOrCode: link });
}
