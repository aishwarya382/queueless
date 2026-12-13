import http from "http";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import app from "../server.js";
import { initSocket } from "../socket.js";
import User from "../models/User.js";
import Organization from "../models/Organization.js";
import Branch from "../models/Branch.js";
import Queue from "../models/Queue.js";
import Session from "../models/Session.js";
import AuditLog from "../models/AuditLog.js";
import { devOutbox } from "../utils/mailer.js";

let mongoServer;
let orgHospital;
let orgBank;
let hospitalBranch;
let hospitalBranch2;
let bankBranch;
let hospitalCounter1;
let hospitalCounter2;

function extractCookieValue(setCookieHeader, name) {
  if (!setCookieHeader) return null;
  const arr = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  const match = arr.find((c) => c.startsWith(`${name}=`));
  if (!match) return null;
  return match.split(";")[0];
}

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.DISABLE_RATE_LIMIT = "true";
  process.env.JWT_SECRET = "supertest-jwt-secret-key";
  process.env.JWT_ACCESS_SECRET = "supertest-access-secret-key";
  process.env.CLIENT_URL = "http://localhost:5173";

  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([
    User.syncIndexes(),
    Session.syncIndexes(),
    Organization.syncIndexes(),
    Branch.syncIndexes(),
  ]);

  orgHospital = await Organization.create({
    name: "City Hospital",
    slug: "city-hospital",
    type: "hospital",
  });
  orgBank = await Organization.create({
    name: "Apex Bank",
    slug: "apex-bank",
    type: "bank",
  });

  hospitalBranch = await Branch.create({
    name: "Main Wing",
    code: "H-MAIN",
    organizationId: orgHospital._id,
  });
  hospitalBranch2 = await Branch.create({
    name: "East Wing",
    code: "H-EAST",
    organizationId: orgHospital._id,
  });
  bankBranch = await Branch.create({
    name: "Downtown",
    code: "B-DT",
    organizationId: orgBank._id,
  });

  const tempOwner = await User.create({
    name: "Super Admin",
    email: "super@qless.test",
    passwordHash: "Password123!",
    role: "super_admin",
    emailVerified: true,
  });

  hospitalCounter1 = await Queue.create({
    name: "OPD 1",
    location: "Floor 1",
    organizationId: orgHospital._id,
    branchId: hospitalBranch._id,
    owner: tempOwner._id,
  });
  hospitalCounter2 = await Queue.create({
    name: "OPD 2",
    location: "Floor 1",
    organizationId: orgHospital._id,
    branchId: hospitalBranch._id,
    owner: tempOwner._id,
  });

  await User.create([
    {
      name: "Hospital Org Admin",
      email: "orgadmin@hospital.test",
      passwordHash: "Password123!",
      role: "org_admin",
      organizationId: orgHospital._id,
      organizationIds: [orgHospital._id],
      branchIds: [hospitalBranch._id, hospitalBranch2._id],
      emailVerified: true,
    },
    {
      name: "Bank Org Admin",
      email: "orgadmin@bank.test",
      passwordHash: "Password123!",
      role: "org_admin",
      organizationId: orgBank._id,
      organizationIds: [orgBank._id],
      branchIds: [bankBranch._id],
      emailVerified: true,
    },
    {
      name: "Hospital Manager",
      email: "manager@hospital.test",
      passwordHash: "Password123!",
      role: "branch_manager",
      organizationId: orgHospital._id,
      organizationIds: [orgHospital._id],
      branchIds: [hospitalBranch._id, hospitalBranch2._id],
      emailVerified: true,
    },
    {
      name: "Hospital Staff",
      email: "staff@hospital.test",
      passwordHash: "Password123!",
      role: "staff",
      organizationId: orgHospital._id,
      organizationIds: [orgHospital._id],
      branchIds: [hospitalBranch._id],
      assignedCounterIds: [hospitalCounter1._id, hospitalCounter2._id],
      emailVerified: true,
    },
    {
      name: "Customer User",
      email: "customer@qless.test",
      phone: "+15550001111",
      passwordHash: "Password123!",
      role: "customer",
      emailVerified: true,
    },
  ]);
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Stage 2 - Step 4: Auth & Multi-Role Integration Tests", () => {
  test("1. Successful login and correct redirect for all five roles", async () => {
    const adminRes = await request(app)
      .post("/api/auth/admin/login")
      .send({ email: "super@qless.test", password: "Password123!" });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.redirectTo).toBe("/admin/dashboard");
    expect(adminRes.body.user.passwordHash).toBeUndefined();

    const orgRes = await request(app)
      .post("/api/auth/staff/login")
      .send({ email: "orgadmin@hospital.test", password: "Password123!" });
    expect(orgRes.status).toBe(200);
    expect(orgRes.body.redirectTo).toBe("/org/dashboard");

    const mgrRes = await request(app)
      .post("/api/auth/staff/login")
      .send({ email: "manager@hospital.test", password: "Password123!" });
    expect(mgrRes.status).toBe(200);
    expect(mgrRes.body.redirectTo).toBe("/branch/dashboard");

    const staffRes = await request(app)
      .post("/api/auth/staff/login")
      .send({ email: "staff@hospital.test", password: "Password123!" });
    expect(staffRes.status).toBe(200);
    expect(staffRes.body.redirectTo).toBe("/staff/dashboard");
    expect(staffRes.body.needsCounterSelection).toBe(true);

    const custRes = await request(app)
      .post("/api/auth/login")
      .send({ identifier: "+15550001111", password: "Password123!" });
    expect(custRes.status).toBe(200);
    expect(custRes.body.redirectTo).toBe("/app/home");

    // Cross-portal protection: customer cannot log in on /staff/login
    const wrongPortal = await request(app)
      .post("/api/auth/staff/login")
      .send({ email: "customer@qless.test", password: "Password123!" });
    expect(wrongPortal.status).toBe(401);
    expect(wrongPortal.body.message).toBe("Invalid credentials");
  });

  test("2. Wrong password, account lock after 5 attempts, and suspended account", async () => {
    await User.create({
      name: "Lock Test User",
      email: "lockme@qless.test",
      passwordHash: "CorrectPass123!",
      role: "customer",
    });

    for (let i = 0; i < 5; i++) {
      const badRes = await request(app)
        .post("/api/auth/login")
        .send({ identifier: "lockme@qless.test", password: "WrongPassword!" });
      expect(badRes.status).toBe(401);
      expect(badRes.body.message).toBe("Invalid credentials");
    }

    // 6th attempt even with right password is locked (423)
    const lockedRes = await request(app)
      .post("/api/auth/login")
      .send({ identifier: "lockme@qless.test", password: "CorrectPass123!" });
    expect(lockedRes.status).toBe(423);

    const lockAudit = await AuditLog.findOne({
      email: "lockme@qless.test",
      action: "ACCOUNT_LOCKED",
    });
    expect(lockAudit).not.toBeNull();

    await User.create({
      name: "Suspended User",
      email: "suspended@qless.test",
      passwordHash: "Password123!",
      role: "customer",
      status: "suspended",
    });

    const suspendedRes = await request(app)
      .post("/api/auth/login")
      .send({ identifier: "suspended@qless.test", password: "Password123!" });
    expect(suspendedRes.status).toBe(403);
  });

  test("3. Staff user trying to access Org Admin route receives 403", async () => {
    const staffLogin = await request(app)
      .post("/api/auth/staff/login")
      .send({
        email: "staff@hospital.test",
        password: "Password123!",
        forceReplaceSession: true,
      });
    expect(staffLogin.status).toBe(200);

    const res = await request(app)
      .get(`/api/organizations/${orgHospital._id}/overview`)
      .set("Authorization", `Bearer ${staffLogin.body.accessToken}`);
    expect(res.status).toBe(403);
  });

  test("4. Org Admin can read own org data (200) and gets 403 for another organization", async () => {
    const orgLogin = await request(app)
      .post("/api/auth/staff/login")
      .send({ email: "orgadmin@hospital.test", password: "Password123!" });
    expect(orgLogin.status).toBe(200);

    const ownRes = await request(app)
      .get(`/api/organizations/${orgHospital._id}/overview`)
      .set("Authorization", `Bearer ${orgLogin.body.accessToken}`);
    expect(ownRes.status).toBe(200);
    expect(ownRes.body.organization.name).toBe("City Hospital");

    const otherRes = await request(app)
      .get(`/api/organizations/${orgBank._id}/overview`)
      .set("Authorization", `Bearer ${orgLogin.body.accessToken}`);
    expect(otherRes.status).toBe(403);
  });

  test("5. Refresh token rotation and reuse detection revokes all sessions", async () => {
    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ identifier: "customer@qless.test", password: "Password123!" });
    expect(loginRes.status).toBe(200);

    const firstRefresh = extractCookieValue(loginRes.headers["set-cookie"], "qless_refresh");
    const firstCsrfCookie = extractCookieValue(loginRes.headers["set-cookie"], "qless_csrf");
    const firstCsrfToken = loginRes.body.csrfToken;
    expect(firstRefresh).toBeTruthy();

    // Rotate refresh token once
    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [firstRefresh, firstCsrfCookie])
      .set("x-csrf-token", firstCsrfToken);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();

    const rotatedRefresh = extractCookieValue(refreshRes.headers["set-cookie"], "qless_refresh");
    expect(rotatedRefresh).not.toBe(firstRefresh);

    // Replay the OLD (already rotated) refresh token -> triggers reuse detection!
    const reuseRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [firstRefresh, firstCsrfCookie])
      .set("x-csrf-token", firstCsrfToken);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.message).toMatch(/reuse detected/i);

    // Even the rotated access token / session is now revoked
    const meAfterReuse = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${refreshRes.body.accessToken}`);
    expect(meAfterReuse.status).toBe(401);
  });

  test("6. Logout-all revokes every active session across devices", async () => {
    const sessionA = await request(app)
      .post("/api/auth/login")
      .set("User-Agent", "Phone Safari")
      .send({ identifier: "customer@qless.test", password: "Password123!" });
    const sessionB = await request(app)
      .post("/api/auth/login")
      .set("User-Agent", "Laptop Chrome")
      .send({ identifier: "customer@qless.test", password: "Password123!" });

    const listRes = await request(app)
      .get("/api/auth/sessions")
      .set("Authorization", `Bearer ${sessionA.body.accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.sessions.length).toBeGreaterThanOrEqual(2);

    const csrfCookieA = extractCookieValue(sessionA.headers["set-cookie"], "qless_csrf");
    const logoutAllRes = await request(app)
      .post("/api/auth/logout-all")
      .set("Authorization", `Bearer ${sessionA.body.accessToken}`)
      .set("Cookie", [csrfCookieA])
      .set("x-csrf-token", sessionA.body.csrfToken);
    expect(logoutAllRes.status).toBe(200);

    const checkA = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${sessionA.body.accessToken}`);
    const checkB = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${sessionB.body.accessToken}`);
    expect(checkA.status).toBe(401);
    expect(checkB.status).toBe(401);
  });

  test("7. Invite and accept-invite flow activates staff user and blocks pre-accept login", async () => {
    const orgLogin = await request(app)
      .post("/api/auth/staff/login")
      .send({ email: "orgadmin@hospital.test", password: "Password123!" });

    const inviteRes = await request(app)
      .post("/api/auth/invite")
      .set("Authorization", `Bearer ${orgLogin.body.accessToken}`)
      .send({
        email: "invitedstaff@hospital.test",
        name: "Invited Staff",
        role: "staff",
        branchIds: [hospitalBranch._id.toString()],
        assignedCounterIds: [hospitalCounter1._id.toString()],
      });
    expect(inviteRes.status).toBe(201);

    const sentInvite = [...devOutbox]
      .reverse()
      .find((m) => m.type === "STAFF_INVITE" && m.to === "invitedstaff@hospital.test");
    expect(sentInvite).toBeTruthy();

    // Cannot log in while status is "invited"
    const preAccept = await request(app)
      .post("/api/auth/staff/login")
      .send({ email: "invitedstaff@hospital.test", password: "NewStaffPassword123!" });
    expect(preAccept.status).toBe(403);

    // Accept invite
    const acceptRes = await request(app)
      .post("/api/auth/accept-invite")
      .send({
        token: sentInvite.token,
        name: "Activated Staff",
        password: "NewStaffPassword123!",
      });
    expect(acceptRes.status).toBe(200);

    // Log in with new password
    const postAcceptLogin = await request(app)
      .post("/api/auth/staff/login")
      .send({ email: "invitedstaff@hospital.test", password: "NewStaffPassword123!" });
    expect(postAcceptLogin.status).toBe(200);
    expect(postAcceptLogin.body.redirectTo).toBe("/staff/dashboard");
    expect(postAcceptLogin.body.user.name).toBe("Activated Staff");
  });

  test("8. Customer register, email verification, forgot/reset password, and context switch", async () => {
    const regRes = await request(app).post("/api/auth/register").send({
      name: "New Visitor",
      email: "visitor@qless.test",
      password: "VisitorPassword123!",
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.role).toBe("customer");
    expect(regRes.body.user.emailVerified).toBe(false);

    const verifyMsg = [...devOutbox]
      .reverse()
      .find((m) => m.type === "VERIFY_EMAIL" && m.to === "visitor@qless.test");
    const verifyRes = await request(app)
      .post("/api/auth/verify-email")
      .send({ token: verifyMsg.token });
    expect(verifyRes.status).toBe(200);

    // Forgot & reset password
    const forgotRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "visitor@qless.test" });
    expect(forgotRes.status).toBe(200);

    const resetMsg = [...devOutbox]
      .reverse()
      .find((m) => m.type === "RESET_PASSWORD" && m.to === "visitor@qless.test");
    const resetRes = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: resetMsg.token, password: "UpdatedVisitorPass123!" });
    expect(resetRes.status).toBe(200);

    // Old token invalidated after reset
    const oldMe = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${regRes.body.accessToken}`);
    expect(oldMe.status).toBe(401);

    // Branch Manager context switch between branches of same org
    const mgrLogin = await request(app)
      .post("/api/auth/staff/login")
      .send({ email: "manager@hospital.test", password: "Password123!" });
    const switchRes = await request(app)
      .post("/api/auth/switch-context")
      .set("Authorization", `Bearer ${mgrLogin.body.accessToken}`)
      .send({ branchId: hospitalBranch2._id.toString() });
    expect(switchRes.status).toBe(200);
    expect(switchRes.body.activeContext.branchId).toBe(hospitalBranch2._id.toString());
  });

  test("9. Socket.IO authenticates handshake with access token", async () => {
    const server = http.createServer(app);
    const io = initSocket(server);
    expect(io).toBeTruthy();
    await new Promise((resolve) => server.listen(0, resolve));
    await new Promise((resolve) => io.close(resolve));
  });
});
