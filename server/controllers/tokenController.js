import Queue from "../models/Queue.js";
import Token from "../models/Token.js";
import { getStraightLineKm, geocodeAddress } from "../utils/maps.js";
import {
  resolveHospitalLocation,
  computeTokenLeaveAlert,
  clearLeaveAlertLocation,
} from "../utils/leaveAlert.js";
import { sendLeavePush } from "../utils/push.js";

const RECALC_THROTTLE_MS = 60 * 1000;
const MOVE_THRESHOLD_KM = 0.5;

export async function getMyTokens(req, res, next) {
  try {
    const tokens = await Token.find({ user: req.user._id })
      .populate("queue", "name location isOpen nowServing avgServiceMins")
      .sort({ joinedAt: -1 });

    res.json({ tokens });
  } catch (error) {
    next(error);
  }
}

export async function getTokenStatus(req, res, next) {
  try {
    const token = await Token.findById(req.params.id).populate(
      "queue",
      "name location isOpen nowServing avgServiceMins branchId organizationId"
    );

    if (!token) {
      return res.status(404).json({ message: "Token not found" });
    }

    if (token.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only view your own token status" });
    }

    let peopleAhead = 0;
    let position = 0;
    let estimatedWait = 0;

    if (token.status === "waiting") {
      peopleAhead = await Token.countDocuments({
        queue: token.queue._id,
        status: "waiting",
        number: { $lt: token.number },
      });
      position = peopleAhead + 1;
      estimatedWait = peopleAhead * token.queue.avgServiceMins;
    }

    const hospitalLocation = await resolveHospitalLocation(token.queue);

    res.json({
      token,
      peopleAhead,
      position,
      estimatedWait,
      nowServing: token.queue.nowServing,
      status: token.status,
      hospitalLocation,
      leaveAlert: token.leaveAlert,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateLeaveAlert(req, res, next) {
  try {
    const token = await Token.findById(req.params.id).populate(
      "queue",
      "name location isOpen nowServing avgServiceMins branchId organizationId"
    );

    if (!token) {
      return res.status(404).json({ message: "Token not found" });
    }

    if (token.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only update your own leave alert" });
    }

    if (token.status !== "waiting") {
      clearLeaveAlertLocation(token);
      await token.save();
      return res.status(400).json({ message: "Leave alerts are only available while waiting" });
    }

    const { enabled, travelMode, lat, lng, manualAddress } = req.body;

    if (enabled === false) {
      clearLeaveAlertLocation(token);
      await token.save();
      return res.json({ leaveAlert: token.leaveAlert });
    }

    const hospitalLocation = await resolveHospitalLocation(token.queue);
    if (!hospitalLocation) {
      return res.status(400).json({ message: "Hospital coordinates are not configured for this queue" });
    }

    let nextLat = token.leaveAlert.patientLat;
    let nextLng = token.leaveAlert.patientLng;
    let nextAddress = token.leaveAlert.manualAddress;

    if (manualAddress && manualAddress.trim()) {
      const geo = await geocodeAddress(manualAddress);
      if (!geo) {
        return res.status(400).json({
          message: "Could not find that address. Try adding a city or nearby landmark.",
        });
      }
      nextLat = geo.lat;
      nextLng = geo.lng;
      nextAddress = geo.formattedAddress;
    } else if (lat !== undefined && lng !== undefined) {
      const parsedLat = Number(lat);
      const parsedLng = Number(lng);
      if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
        return res.status(400).json({ message: "Valid latitude and longitude are required" });
      }
      nextLat = parsedLat;
      nextLng = parsedLng;
      nextAddress = "";
    }

    const nextMode = ["car", "bike", "walk", "transit"].includes(travelMode)
      ? travelMode
      : token.leaveAlert.travelMode || "car";

    // Throttle Maps recalculations unless mode changed, >= 60s passed, or user moved >= 500m
    const wasEnabled = token.leaveAlert.enabled;
    const modeChanged = nextMode !== token.leaveAlert.travelMode;
    const addressChanged = Boolean(manualAddress && manualAddress.trim());
    const lastCalc = token.leaveAlert.lastCalculatedAt;
    const recentlyChecked = lastCalc && Date.now() - lastCalc.getTime() < RECALC_THROTTLE_MS;

    let movedEnough = true;
    if (
      token.leaveAlert.patientLat != null &&
      token.leaveAlert.patientLng != null &&
      nextLat != null &&
      nextLng != null
    ) {
      const movedKm = getStraightLineKm(
        token.leaveAlert.patientLat,
        token.leaveAlert.patientLng,
        nextLat,
        nextLng
      );
      movedEnough = movedKm >= MOVE_THRESHOLD_KM;
    }

    if (wasEnabled && !modeChanged && !addressChanged && recentlyChecked && !movedEnough) {
      return res.json({ leaveAlert: token.leaveAlert, hospitalLocation, throttled: true });
    }

    token.leaveAlert.enabled = true;
    token.leaveAlert.travelMode = nextMode;
    token.leaveAlert.patientLat = nextLat;
    token.leaveAlert.patientLng = nextLng;
    token.leaveAlert.manualAddress = nextAddress;

    const peopleAhead = await Token.countDocuments({
      queue: token.queue._id,
      status: "waiting",
      number: { $lt: token.number },
    });

    await computeTokenLeaveAlert({
      token,
      queue: token.queue,
      peopleAhead,
      hospitalLocation,
    });

    if (
      token.leaveAlert.status === "leave_now" &&
      token.leaveAlert.lastNotifiedStatus !== "leave_now"
    ) {
      await sendLeavePush({
        userId: token.user,
        tokenId: token._id,
        title: `QLess Smart Leave Alert • ${token.queue.name}`,
        body: token.leaveAlert.alertMessage,
        status: "leave_now",
      });
      token.leaveAlert.lastNotifiedAt = new Date();
      token.leaveAlert.lastNotifiedStatus = "leave_now";
    }

    await token.save();

    res.json({
      leaveAlert: token.leaveAlert,
      hospitalLocation,
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelToken(req, res, next) {
  try {
    const token = await Token.findById(req.params.id);
    if (!token) {
      return res.status(404).json({ message: "Token not found" });
    }

    if (token.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only cancel your own token" });
    }

    if (token.status !== "waiting") {
      return res.status(400).json({ message: "Only waiting tokens can be cancelled" });
    }

    token.status = "cancelled";
    token.finishedAt = new Date();
    clearLeaveAlertLocation(token);
    await token.save();

    res.json({ token, message: "Token cancelled" });
  } catch (error) {
    next(error);
  }
}

export async function skipToken(req, res, next) {
  try {
    const token = await Token.findById(req.params.id);
    if (!token) {
      return res.status(404).json({ message: "Token not found" });
    }

    const queue = await Queue.findById(token.queue);
    if (!queue) {
      return res.status(404).json({ message: "Queue not found" });
    }

    if (
      req.auth.role !== "super_admin" &&
      queue.organizationId &&
      req.auth.organizationId &&
      String(queue.organizationId) !== String(req.auth.organizationId)
    ) {
      return res.status(403).json({ message: "Forbidden: cross-organization skip denied" });
    }

    if (
      req.auth.role === "staff" &&
      String(queue.owner) !== String(req.user._id) &&
      !(req.user.assignedCounterIds || []).map(String).includes(String(queue._id))
    ) {
      return res.status(403).json({ message: "Forbidden: counter not assigned to you" });
    }

    if (!["waiting", "serving"].includes(token.status)) {
      return res.status(400).json({ message: "Only waiting or serving tokens can be skipped" });
    }

    const wasServing = token.status === "serving";
    token.status = "skipped";
    token.finishedAt = new Date();
    clearLeaveAlertLocation(token);
    await token.save();

    let nextToken = null;
    if (wasServing) {
      nextToken = await Token.findOne({
        queue: queue._id,
        status: "waiting",
      }).sort({ number: 1 });

      if (nextToken) {
        nextToken.status = "serving";
        nextToken.calledAt = new Date();
        clearLeaveAlertLocation(nextToken);
        await nextToken.save();
        queue.nowServing = nextToken.number;
      } else {
        queue.nowServing = 0;
      }
      await queue.save();
    }

    res.json({
      token,
      nextToken,
      queue,
      message: "Token marked as skipped",
    });
  } catch (error) {
    next(error);
  }
}
