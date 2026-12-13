import Branch from "../models/Branch.js";
import Organization from "../models/Organization.js";
import { getStraightLineKm, getTravelEstimate } from "./maps.js";

const AT_HOSPITAL_KM = 0.2;
const BUFFER_MINS = 5;

export function formatClockTime(date) {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export async function resolveHospitalLocation(queue) {
  if (queue.branchId) {
    const branch = await Branch.findById(queue.branchId);
    if (branch?.location?.lat != null && branch?.location?.lng != null) {
      return {
        name: branch.name,
        address: branch.address || queue.location,
        lat: branch.location.lat,
        lng: branch.location.lng,
      };
    }
  }

  if (queue.organizationId) {
    const org = await Organization.findById(queue.organizationId);
    if (org?.location?.lat != null && org?.location?.lng != null) {
      return {
        name: org.name,
        address: queue.location,
        lat: org.location.lat,
        lng: org.location.lng,
      };
    }
  }

  return null;
}

export async function computeTokenLeaveAlert({
  token,
  queue,
  peopleAhead,
  hospitalLocation,
}) {
  if (!token.leaveAlert?.enabled) {
    return token.leaveAlert;
  }

  if (
    !hospitalLocation ||
    token.leaveAlert.patientLat == null ||
    token.leaveAlert.patientLng == null
  ) {
    return token.leaveAlert;
  }

  const straightKm = getStraightLineKm(
    token.leaveAlert.patientLat,
    token.leaveAlert.patientLng,
    hospitalLocation.lat,
    hospitalLocation.lng
  );

  const waitMins = peopleAhead * queue.avgServiceMins;
  const now = new Date();
  const estimatedTurnAt = new Date(now.getTime() + waitMins * 60000);

  // Within ~200m of the hospital: switch to check-in state and stop travel alerts
  if (straightKm <= AT_HOSPITAL_KM) {
    token.leaveAlert.distanceKm = Math.round(straightKm * 100) / 100;
    token.leaveAlert.travelMins = 0;
    token.leaveAlert.usedFallback = false;
    token.leaveAlert.estimatedTurnAt = estimatedTurnAt;
    token.leaveAlert.leaveAt = now;
    token.leaveAlert.status = "at_hospital";
    token.leaveAlert.alertMessage = "You're here, check in";
    token.leaveAlert.lastCalculatedAt = now;
    return token.leaveAlert;
  }

  const { distanceKm, travelMins, usedFallback } = await getTravelEstimate({
    fromLat: token.leaveAlert.patientLat,
    fromLng: token.leaveAlert.patientLng,
    toLat: hospitalLocation.lat,
    toLng: hospitalLocation.lng,
    travelMode: token.leaveAlert.travelMode || "car",
  });

  // Leave time = (now + wait time) - travel time - 5 min buffer
  const leaveAt = new Date(
    estimatedTurnAt.getTime() - (travelMins + BUFFER_MINS) * 60000
  );

  token.leaveAlert.distanceKm = distanceKm;
  token.leaveAlert.travelMins = travelMins;
  token.leaveAlert.usedFallback = usedFallback;
  token.leaveAlert.estimatedTurnAt = estimatedTurnAt;
  token.leaveAlert.leaveAt = leaveAt;
  token.leaveAlert.lastCalculatedAt = now;

  if (travelMins > waitMins) {
    token.leaveAlert.status = "leave_now";
    token.leaveAlert.alertMessage = "Leave now, your turn is close.";
  } else if (leaveAt <= now) {
    const arriveBy = new Date(now.getTime() + travelMins * 60000);
    token.leaveAlert.status = "leave_now";
    token.leaveAlert.alertMessage = `Leave now. Reach the hospital by ${formatClockTime(
      arriveBy
    )} for your ${formatClockTime(estimatedTurnAt)} turn.`;
  } else {
    token.leaveAlert.status = "waiting";
    token.leaveAlert.alertMessage = `Leave by ${formatClockTime(leaveAt)} to reach 5 min early.`;
  }

  return token.leaveAlert;
}

// Clear patient coordinates when the visit ends to protect user privacy
export function clearLeaveAlertLocation(token) {
  if (!token.leaveAlert) return;
  token.leaveAlert.enabled = false;
  token.leaveAlert.patientLat = null;
  token.leaveAlert.patientLng = null;
  token.leaveAlert.manualAddress = "";
  token.leaveAlert.status = "stopped";
}
