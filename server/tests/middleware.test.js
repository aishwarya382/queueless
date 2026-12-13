import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { z } from "zod";
import User from "../models/User.js";
import Session from "../models/Session.js";
import Organization from "../models/Organization.js";
import Branch from "../models/Branch.js";
import { signAccessToken } from "../utils/tokens.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { scopeToTenant } from "../middleware/scopeToTenant.js";
import { validate } from "../middleware/validate.js";
import { issueCsrfCookie, verifyCsrf } from "../middleware/csrf.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";

let mongoServer;
let app;
let org1;
let org2;
let branch1;
let branch2;

beforeAll(async () => {
  process.env.JWT_SECRET = "test-secret-key-for-middleware";
  process.env.CLIENT_URL = "http://localhost:5173";

  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());

  org1 = await Organization.create({ name: "Org One", slug: "org-one" });
  org2 = await Organization.create({ name: "Org Two", slug: "org-two" });
  branch1 = await Branch.create({ name: "B1", code: "B1", organizationId: org1._id });
  branch2 = await Branch.create({ name: "B2", code: "B2", organizationId: org1._id });

  app = express();
  app.use(express.json());
  app.use(cookieParser());

  app.get("/protected", authenticate, (req, res) => {
    res.json({ auth: req.auth });
  });

  app.get("/org-only", authenticate, authorize("org_admin"), scopeToTenant(), (req, res) => {
    res.json({ tenantFilter: req.tenantFilter });
  });

  app.get(
    "/branch-only",
    authenticate,
    authorize("branch_manager", "staff"),
    scopeToTenant({ requireBranch: true }),
    (req, res) => {
      res.json({ tenantFilter: req.tenantFilter });
    }
  );

  app.get("/super-only", authenticate, authorize("super_admin"), scopeToTenant(), (req, res) => {
    res.json({ tenantFilter: req.tenantFilter });
  });

  const sampleSchema = z.object({
    email: z.string().email(),
  });
  app.post("/validate-test", validate(sampleSchema), (req, res) => {
    res.json({ body: req.body });
  });

  app.get("/csrf-init", (req, res) => {
    const token = issueCsrfCookie(res);
    res.json({ csrfToken: token });
  });
  app.post("/csrf-check", verifyCsrf, (req, res) => {
    res.json({ ok: true });
  });

  const strictLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 2,
    message: "Rate limited",
  });
  app.get("/limited", strictLimiter, (req, res) => {
    res.json({ ok: true });
  });
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Stage 2 - Step 2: Security Middleware", () => {
  test("authenticate rejects missing token, suspended user, revoked session, and pre-password-change tokens", async () => {
    const noAuth = await request(app).get("/protected");
    expect(noAuth.status).toBe(401);

    const user = await User.create({
      name: "Staff Member",
      email: "staff-mw@org1.com",
      passwordHash: "Password123!",
      role: "staff",
      organizationId: org1._id,
      branchIds: [branch1._id],
    });

    const session = await Session.create({
      userId: user._id,
      refreshTokenHash: "hash1",
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });

    const token = signAccessToken({
      userId: user._id,
      role: user.role,
      organizationId: org1._id,
      branchId: branch1._id,
      sessionId: session._id,
    });

    const validRes = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);
    expect(validRes.status).toBe(200);
    expect(validRes.body.auth.organizationId).toBe(org1._id.toString());

    // Simulate password change after token was issued
    user.passwordChangedAt = new Date(Date.now() + 5000);
    await user.save();
    const afterPwdRes = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);
    expect(afterPwdRes.status).toBe(401);

    // Reset passwordChangedAt and test revoked session
    user.passwordChangedAt = null;
    await user.save();
    session.revoked = true;
    await session.save();
    const revokedRes = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);
    expect(revokedRes.status).toBe(401);

    // Suspended user returns 403
    session.revoked = false;
    await session.save();
    user.status = "suspended";
    await user.save();
    const suspendedRes = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);
    expect(suspendedRes.status).toBe(403);
  });

  test("authorize and scopeToTenant enforce role and multi-tenant isolation", async () => {
    const orgAdmin = await User.create({
      name: "Admin Org1",
      email: "admin-mw@org1.com",
      passwordHash: "Password123!",
      role: "org_admin",
      organizationId: org1._id,
    });
    const adminSession = await Session.create({
      userId: orgAdmin._id,
      refreshTokenHash: "hash-admin",
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });
    const adminToken = signAccessToken({
      userId: orgAdmin._id,
      role: "org_admin",
      organizationId: org1._id,
      sessionId: adminSession._id,
    });

    const okOrg = await request(app)
      .get("/org-only")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(okOrg.status).toBe(200);
    expect(okOrg.body.tenantFilter).toEqual({ organizationId: org1._id.toString() });

    const crossOrg = await request(app)
      .get(`/org-only?organizationId=${org2._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(crossOrg.status).toBe(403);

    const deniedSuper = await request(app)
      .get("/super-only")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deniedSuper.status).toBe(403);

    const mgr = await User.create({
      name: "Branch Mgr",
      email: "mgr-mw@org1.com",
      passwordHash: "Password123!",
      role: "branch_manager",
      organizationId: org1._id,
      branchIds: [branch1._id],
    });
    const mgrSession = await Session.create({
      userId: mgr._id,
      refreshTokenHash: "hash-mgr",
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });
    const mgrToken = signAccessToken({
      userId: mgr._id,
      role: "branch_manager",
      organizationId: org1._id,
      branchId: branch1._id,
      sessionId: mgrSession._id,
    });

    const crossBranch = await request(app)
      .get(`/branch-only?branchId=${branch2._id}`)
      .set("Authorization", `Bearer ${mgrToken}`);
    expect(crossBranch.status).toBe(403);

    const okBranch = await request(app)
      .get("/branch-only")
      .set("Authorization", `Bearer ${mgrToken}`);
    expect(okBranch.status).toBe(200);
    expect(okBranch.body.tenantFilter).toEqual({
      organizationId: org1._id.toString(),
      branchId: branch1._id.toString(),
    });
  });

  test("validate, csrf, and rateLimiter enforce security rules", async () => {
    const badVal = await request(app).post("/validate-test").send({ email: "not-an-email" });
    expect(badVal.status).toBe(400);

    const goodVal = await request(app)
      .post("/validate-test")
      .send({ email: "valid@example.com", extraField: "ignored" });
    expect(goodVal.status).toBe(200);
    expect(goodVal.body.body).toEqual({ email: "valid@example.com" });

    const noCsrf = await request(app).post("/csrf-check");
    expect(noCsrf.status).toBe(403);

    const initRes = await request(app).get("/csrf-init");
    const cookies = initRes.headers["set-cookie"];
    const okCsrf = await request(app)
      .post("/csrf-check")
      .set("Cookie", cookies)
      .set("x-csrf-token", initRes.body.csrfToken);
    expect(okCsrf.status).toBe(200);

    await request(app).get("/limited");
    await request(app).get("/limited");
    const third = await request(app).get("/limited");
    expect(third.status).toBe(429);
  });
});
