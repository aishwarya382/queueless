import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import User, { ROLES } from "../models/User.js";
import Session from "../models/Session.js";
import Invite from "../models/Invite.js";
import AuditLog from "../models/AuditLog.js";
import Organization from "../models/Organization.js";
import Branch from "../models/Branch.js";
import Queue from "../models/Queue.js";

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([
    User.syncIndexes(),
    Session.syncIndexes(),
    Invite.syncIndexes(),
    Organization.syncIndexes(),
    Branch.syncIndexes(),
  ]);
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe("Stage 2 - Step 1: Database Models", () => {
  test("User hashes password with bcrypt cost 12 and never exposes passwordHash", async () => {
    const user = await User.create({
      name: "Alice Customer",
      email: "ALICE@Example.com",
      passwordHash: "StrongPass123!",
      role: "customer",
    });

    expect(user.email).toBe("alice@example.com");
    expect(ROLES).toEqual([
      "super_admin",
      "org_admin",
      "branch_manager",
      "staff",
      "customer",
    ]);

    const json = user.toJSON();
    expect(json.passwordHash).toBeUndefined();
    expect(json.emailVerificationTokenHash).toBeUndefined();
    expect(json.resetPasswordTokenHash).toBeUndefined();

    const withSecret = await User.findById(user._id).select("+passwordHash");
    expect(withSecret.passwordHash.startsWith("$2a$12$") || withSecret.passwordHash.startsWith("$2b$12$")).toBe(true);
    expect(await withSecret.matchPassword("StrongPass123!")).toBe(true);
    expect(await withSecret.matchPassword("WrongPass")).toBe(false);
  });

  test("User allows multiple accounts without phone while enforcing unique sparse phone & email", async () => {
    await User.create({
      name: "No Phone One",
      email: "nophone1@example.com",
      passwordHash: "Password123!",
    });
    await User.create({
      name: "No Phone Two",
      email: "nophone2@example.com",
      passwordHash: "Password123!",
      phone: "",
    });

    await expect(
      User.create({
        name: "Dup Email",
        email: "nophone1@example.com",
        passwordHash: "Password123!",
      })
    ).rejects.toThrow();
  });

  test("User passwordChangedAfter detects tokens issued before password change", async () => {
    const user = await User.create({
      name: "Bob Staff",
      email: "bob@example.com",
      passwordHash: "InitialPass123!",
      role: "staff",
    });

    const issuedBefore = Math.floor(Date.now() / 1000) - 60;
    user.passwordHash = "UpdatedPass456!";
    await user.save();

    expect(user.changedPasswordAfter(issuedBefore)).toBe(true);
    const issuedAfter = Math.floor(Date.now() / 1000) + 5;
    expect(user.changedPasswordAfter(issuedAfter)).toBe(false);
  });

  test("Organization, Branch, Queue, Session, Invite, and AuditLog models validate and save", async () => {
    const org = await Organization.create({
      name: "City General Hospital",
      slug: "city-hospital",
      type: "hospital",
    });

    const branch = await Branch.create({
      name: "Main Wing",
      code: "main-01",
      organizationId: org._id,
    });
    expect(branch.code).toBe("MAIN-01");

    const admin = await User.create({
      name: "Org Admin",
      email: "orgadmin@hospital.com",
      passwordHash: "AdminPass123!",
      role: "org_admin",
      organizationId: org._id,
      branchIds: [branch._id],
    });

    const queue = await Queue.create({
      name: "OPD Desk",
      location: "Ground Floor",
      organizationId: org._id,
      branchId: branch._id,
      owner: admin._id,
    });
    expect(queue.organizationId.toString()).toBe(org._id.toString());

    const session = await Session.create({
      userId: admin._id,
      refreshTokenHash: "sha256-hash-sample",
      userAgent: "Chrome/Win11",
      ip: "127.0.0.1",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    expect(session.revoked).toBe(false);

    const invite = await Invite.create({
      email: "newstaff@hospital.com",
      role: "staff",
      organizationId: org._id,
      branchIds: [branch._id],
      assignedCounterIds: [queue._id],
      tokenHash: "invite-hash-123",
      invitedBy: admin._id,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    expect(invite.status).toBe("pending");

    const audit = await AuditLog.create({
      userId: admin._id,
      email: admin.email,
      action: "INVITE_CREATED",
      role: admin.role,
      organizationId: org._id,
      branchId: branch._id,
      success: true,
    });
    expect(audit.action).toBe("INVITE_CREATED");
  });
});
