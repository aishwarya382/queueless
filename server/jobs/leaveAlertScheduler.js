import Token from "../models/Token.js";
import Queue from "../models/Queue.js";
import {
  resolveHospitalLocation,
  computeTokenLeaveAlert,
  clearLeaveAlertLocation,
} from "../utils/leaveAlert.js";
import { sendLeavePush } from "../utils/push.js";

const SCHEDULER_INTERVAL_MS = 60 * 1000;
let schedulerTimer = null;

export async function runLeaveAlertCheck() {
  const activeTokens = await Token.find({
    status: "waiting",
    "leaveAlert.enabled": true,
    "leaveAlert.status": { $nin: ["at_hospital", "stopped"] },
  });

  for (const token of activeTokens) {
    try {
      const queue = await Queue.findById(token.queue);
      if (!queue || !queue.isOpen) continue;

      const hospitalLocation = await resolveHospitalLocation(queue);
      if (!hospitalLocation) continue;

      const peopleAhead = await Token.countDocuments({
        queue: queue._id,
        status: "waiting",
        number: { $lt: token.number },
      });

      const prevNotifiedAt = token.leaveAlert.lastNotifiedAt;
      const prevNotifiedStatus = token.leaveAlert.lastNotifiedStatus;

      await computeTokenLeaveAlert({
        token,
        queue,
        peopleAhead,
        hospitalLocation,
      });

      const shouldNotifyNow =
        token.leaveAlert.status === "leave_now" &&
        (!prevNotifiedAt ||
          prevNotifiedStatus !== "leave_now" ||
          Date.now() - prevNotifiedAt.getTime() >= 5 * 60 * 1000);

      if (shouldNotifyNow) {
        await sendLeavePush({
          userId: token.user,
          tokenId: token._id,
          title: `QLess Smart Leave Alert • ${queue.name}`,
          body: token.leaveAlert.alertMessage,
          status: token.leaveAlert.status,
        });
        token.leaveAlert.lastNotifiedAt = new Date();
        token.leaveAlert.lastNotifiedStatus = token.leaveAlert.status;
      } else if (
        token.leaveAlert.status === "at_hospital" &&
        prevNotifiedStatus !== "at_hospital"
      ) {
        await sendLeavePush({
          userId: token.user,
          tokenId: token._id,
          title: `Arrived at ${queue.name}`,
          body: "You're here, check in",
          status: "at_hospital",
        });
        token.leaveAlert.lastNotifiedAt = new Date();
        token.leaveAlert.lastNotifiedStatus = "at_hospital";
      }

      await token.save();
    } catch (error) {
      if (process.env.NODE_ENV !== "test") {
        console.error("Leave alert check error:", error.message);
      }
    }
  }

  // Privacy cleanup: wipe any leftover coordinates on finished/cancelled/skipped tokens
  const staleTokens = await Token.find({
    status: { $ne: "waiting" },
    $or: [
      { "leaveAlert.patientLat": { $ne: null } },
      { "leaveAlert.enabled": true },
    ],
  });

  for (const stale of staleTokens) {
    clearLeaveAlertLocation(stale);
    await stale.save();
  }
}

export function startLeaveAlertScheduler() {
  if (schedulerTimer || process.env.NODE_ENV === "test") return;

  schedulerTimer = setInterval(() => {
    runLeaveAlertCheck();
  }, SCHEDULER_INTERVAL_MS);
}

export function stopLeaveAlertScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
