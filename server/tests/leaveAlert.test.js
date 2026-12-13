import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import app from "../server.js";
import User from "../models/User.js";
import Organization from "../models/Organization.js";
import Branch from "../models/Branch.js";
import Queue from "../models/Queue.js";
import Token from "../models/Token.js";
import { getStraightLineKm, clearRouteCache } from "../utils/maps.js";
import { runLeaveAlertCheck } from "../jobs/leaveAlertScheduler.js";

let mongoServer;
let hospitalOrg;
let hospitalBranch;
let opdQueue;
let staffToken;
let customer1;
let customer1Jwt;
let customer2Jwt;
let customer3Jwt;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.DISABLE_RATE_LIMIT = "true";
  process.env.JWT_SECRET = "leave-alert-test-secret";
  process.env.CLIENT_URL = "http://localhost:5173";
  delete process.env.GOOGLE_MAPS_API_KEY;

  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());

  hospitalOrg = await Organization.create({
    name: "City Hospital",
    slug: "city-hospital-leave",
    type: "hospital",
    location: { lat: 12.9716, lng: 77.5946 },
  });

  hospitalBranch = await Branch.create({
    name: "Main Wing",
    code: "H-MAIN-L",
    organizationId: hospitalOrg._id,
    address: "100 Health Ave",
    location: { lat: 12.9716, lng: 77.5946 },
  });

  const staff = await User.create({
    name: "OPD Staff",
    email: "opdstaff@leave.test",
    passwordHash: "Password123!",
    role: "staff",
    organizationId: hospitalOrg._id,
    organizationIds: [hospitalOrg._id],
    branchIds: [hospitalBranch._id],
    emailVerified: true,
  });

  opdQueue = await Queue.create({
    name: "OPD Consultation",
    location: "Room 1",
    organizationId: hospitalOrg._id,
    branchId: hospitalBranch._id,
    owner: staff._id,
    avgServiceMins: 10,
  });

  await User.create([
    {
      name: "Patient One",
      email: "p1@leave.test",
      passwordHash: "Password123!",
      role: "customer",
      emailVerified: true,
    },
    {
      name: "Patient Two",
      email: "p2@leave.test",
      passwordHash: "Password123!",
      role: "customer",
      emailVerified: true,
    },
    {
      name: "Patient Three",
      email: "p3@leave.test",
      passwordHash: "Password123!",
      role: "customer",
      emailVerified: true,
    },
  ]);

  customer1 = await User.findOne({ email: "p1@leave.test" });

  const sLogin = await request(app)
    .post("/api/auth/staff/login")
    .send({ email: "opdstaff@leave.test", password: "Password123!" });
  staffToken = sLogin.body.accessToken;

  const c1Login = await request(app)
    .post("/api/auth/login")
    .send({ identifier: "p1@leave.test", password: "Password123!" });
  customer1Jwt = c1Login.body.accessToken;

  const c2Login = await request(app)
    .post("/api/auth/login")
    .send({ identifier: "p2@leave.test", password: "Password123!" });
  customer2Jwt = c2Login.body.accessToken;

  const c3Login = await request(app)
    .post("/api/auth/login")
    .send({ identifier: "p3@leave.test", password: "Password123!" });
  customer3Jwt = c3Login.body.accessToken;
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(() => {
  clearRouteCache();
});

describe("Smart Leave Alert Feature", () => {
  test("Calculates leave time with fallback distance, throttles <500m updates, and detects arrival within 200m", async () => {
    // Join 3 patients so patient 3 has 2 people ahead (2 * 10 = 20 mins wait)
    await request(app)
      .post(`/api/queues/${opdQueue._id}/join`)
      .set("Authorization", `Bearer ${customer1Jwt}`);
    await request(app)
      .post(`/api/queues/${opdQueue._id}/join`)
      .set("Authorization", `Bearer ${customer2Jwt}`);
    const join3 = await request(app)
      .post(`/api/queues/${opdQueue._id}/join`)
      .set("Authorization", `Bearer ${customer3Jwt}`);

    const token3Id = join3.body.token._id;

    // Patient 3 is ~5km away (20 min wait vs ~13 min drive + 5 min buffer -> waiting)
    const alertRes = await request(app)
      .patch(`/api/tokens/${token3Id}/leave-alert`)
      .set("Authorization", `Bearer ${customer3Jwt}`)
      .send({
        enabled: true,
        travelMode: "car",
        lat: 12.935,
        lng: 77.624,
      });

    expect(alertRes.status).toBe(200);
    expect(alertRes.body.leaveAlert.enabled).toBe(true);
    expect(alertRes.body.leaveAlert.usedFallback).toBe(true);
    expect(alertRes.body.leaveAlert.distanceKm).toBeGreaterThan(3);
    expect(alertRes.body.leaveAlert.travelMins).toBeGreaterThan(0);
    expect(alertRes.body.leaveAlert.leaveAt).toBeTruthy();

    // Small move (<500m) within 60s should be throttled
    const throttledRes = await request(app)
      .patch(`/api/tokens/${token3Id}/leave-alert`)
      .set("Authorization", `Bearer ${customer3Jwt}`)
      .send({
        enabled: true,
        travelMode: "car",
        lat: 12.9355,
        lng: 77.6245,
      });
    expect(throttledRes.status).toBe(200);
    expect(throttledRes.body.throttled).toBe(true);

    // Switching travel mode to walk (slower than 20 min wait) triggers immediate "leave_now"
    const lateRes = await request(app)
      .patch(`/api/tokens/${token3Id}/leave-alert`)
      .set("Authorization", `Bearer ${customer3Jwt}`)
      .send({
        enabled: true,
        travelMode: "walk",
        lat: 12.9355,
        lng: 77.6245,
      });
    expect(lateRes.status).toBe(200);
    expect(lateRes.body.leaveAlert.status).toBe("leave_now");
    expect(lateRes.body.leaveAlert.alertMessage).toBe("Leave now, your turn is close.");

    // Moving within 200m of hospital triggers "You're here, check in"
    const arrivedRes = await request(app)
      .patch(`/api/tokens/${token3Id}/leave-alert`)
      .set("Authorization", `Bearer ${customer3Jwt}`)
      .send({
        enabled: true,
        travelMode: "walk",
        lat: 12.9717,
        lng: 77.5947,
      });
    expect(arrivedRes.status).toBe(200);
    expect(arrivedRes.body.leaveAlert.status).toBe("at_hospital");
    expect(arrivedRes.body.leaveAlert.alertMessage).toBe("You're here, check in");
  });

  test("Scheduler recomputes active tokens and privacy cleanup wipes location when visit ends", async () => {
    const fcmRes = await request(app)
      .post("/api/auth/fcm-token")
      .set("Authorization", `Bearer ${customer1Jwt}`)
      .send({ fcmToken: "demo-fcm-token-123" });
    expect(fcmRes.status).toBe(200);

    const updatedUser = await User.findById(customer1._id).select("+fcmTokens");
    expect(updatedUser.fcmTokens).toContain("demo-fcm-token-123");

    const t1 = await Token.findOne({ user: customer1._id, status: "waiting" });
    expect(t1).toBeTruthy();

    // Put customer 1 ~10km away while next in line (peopleAhead = 0 -> wait = 0 -> leave_now)
    const setRes = await request(app)
      .patch(`/api/tokens/${t1._id}/leave-alert`)
      .set("Authorization", `Bearer ${customer1Jwt}`)
      .send({
        enabled: true,
        travelMode: "car",
        lat: 13.06,
        lng: 77.5946,
      });
    expect(setRes.status).toBe(200);
    expect(setRes.body.leaveAlert.status).toBe("leave_now");
    expect(getStraightLineKm(12.9716, 77.5946, 13.06, 77.5946)).toBeGreaterThan(8);

    // Run scheduler directly
    await runLeaveAlertCheck();

    // Staff calls next (t1 becomes serving) -> privacy cleanup clears patient coordinates
    const callRes = await request(app)
      .post(`/api/queues/${opdQueue._id}/next`)
      .set("Authorization", `Bearer ${staffToken}`);
    expect(callRes.status).toBe(200);

    const t1After = await Token.findById(t1._id);
    expect(t1After.status).toBe("serving");
    expect(t1After.leaveAlert.enabled).toBe(false);
    expect(t1After.leaveAlert.patientLat).toBeNull();
    expect(t1After.leaveAlert.patientLng).toBeNull();
    expect(t1After.leaveAlert.status).toBe("stopped");
  });
});
