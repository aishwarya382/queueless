import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Car,
  Bike,
  Footprints,
  TrainFront,
  Navigation,
  CheckCircle2,
} from "lucide-react";
import api from "../api/axios";
import Card from "./ui/Card";
import Button from "./ui/Button";
import Badge from "./ui/Badge";
import LeaveMap from "./LeaveMap";

const TRAVEL_MODES = [
  { id: "car", label: "Car", icon: Car },
  { id: "bike", label: "Bike", icon: Bike },
  { id: "walk", label: "Walk", icon: Footprints },
  { id: "transit", label: "Transit", icon: TrainFront },
];

function getDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatTime(isoDate) {
  if (!isoDate) return "—";
  return new Date(isoDate).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function SmartLeaveCard({
  tokenId,
  tokenStatus,
  position,
  hospitalLocation,
  leaveAlert,
  onUpdated,
}) {
  const [enabled, setEnabled] = useState(Boolean(leaveAlert?.enabled));
  const [travelMode, setTravelMode] = useState(leaveAlert?.travelMode || "car");
  const [manualAddress, setManualAddress] = useState(leaveAlert?.manualAddress || "");
  const [gpsDenied, setGpsDenied] = useState(false);
  const [saving, setSaving] = useState(false);

  const lastSentRef = useRef({ lat: null, lng: null, time: 0 });
  const watchIdRef = useRef(null);

  useEffect(() => {
    if (leaveAlert) {
      setEnabled(Boolean(leaveAlert.enabled));
      if (leaveAlert.travelMode) setTravelMode(leaveAlert.travelMode);
    }
  }, [leaveAlert?.enabled, leaveAlert?.travelMode]);

  async function sendLeaveUpdate(payload) {
    setSaving(true);
    try {
      const res = await api.patch(`/tokens/${tokenId}/leave-alert`, payload);
      if (onUpdated) onUpdated(res.data.leaveAlert);
      return res.data.leaveAlert;
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update leave alert");
      return null;
    } finally {
      setSaving(false);
    }
  }

  function stopGpsWatcher() {
    if (watchIdRef.current !== null && "geolocation" in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }

  useEffect(() => {
    const shouldWatch =
      enabled &&
      tokenStatus === "waiting" &&
      leaveAlert?.status !== "at_hospital" &&
      !gpsDenied;

    if (!shouldWatch || !("geolocation" in navigator)) {
      stopGpsWatcher();
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const now = Date.now();
        const prev = lastSentRef.current;

        const elapsedMs = now - prev.time;
        const movedKm =
          prev.lat != null ? getDistanceKm(prev.lat, prev.lng, lat, lng) : 999;

        if (prev.lat === null || movedKm >= 0.5 || elapsedMs >= 90000) {
          lastSentRef.current = { lat, lng, time: now };
          sendLeaveUpdate({ enabled: true, travelMode, lat, lng });
        }
      },
      (geoError) => {
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setGpsDenied(true);
          toast.error("Location permission denied. Enter your address below.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 60000, timeout: 10000 }
    );

    return () => stopGpsWatcher();
  }, [enabled, tokenStatus, travelMode, leaveAlert?.status, gpsDenied]);

  if (tokenStatus !== "waiting" || !hospitalLocation) {
    return null;
  }

  async function handleToggle() {
    const nextEnabled = !enabled;
    setEnabled(nextEnabled);

    if (!nextEnabled) {
      stopGpsWatcher();
      lastSentRef.current = { lat: null, lng: null, time: 0 };
      await sendLeaveUpdate({ enabled: false });
      toast.success("Leave alerts paused");
      return;
    }

    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }

    if (!("geolocation" in navigator)) {
      setGpsDenied(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setGpsDenied(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        lastSentRef.current = { lat, lng, time: Date.now() };
        await sendLeaveUpdate({ enabled: true, travelMode, lat, lng });
        toast.success("Leave alerts enabled");
      },
      () => {
        setGpsDenied(true);
        toast("Enter your starting address to calculate when to leave.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleModeChange(nextMode) {
    setTravelMode(nextMode);
    if (!enabled) return;

    const payload = { enabled: true, travelMode: nextMode };
    if (lastSentRef.current.lat != null) {
      payload.lat = lastSentRef.current.lat;
      payload.lng = lastSentRef.current.lng;
    } else if (manualAddress.trim()) {
      payload.manualAddress = manualAddress.trim();
    }
    await sendLeaveUpdate(payload);
  }

  async function handleManualAddressSubmit(e) {
    e.preventDefault();
    if (!manualAddress.trim()) return;
    await sendLeaveUpdate({
      enabled: true,
      travelMode,
      manualAddress: manualAddress.trim(),
    });
  }

  const alertStatus = leaveAlert?.status || "idle";
  const isArrived = alertStatus === "at_hospital";
  const isLeaveNow = alertStatus === "leave_now";
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${hospitalLocation.lat},${hospitalLocation.lng}`;

  return (
    <Card className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
            {enabled && leaveAlert?.distanceKm != null
              ? isArrived
                ? "You're here, check in"
                : isLeaveNow
                ? "Leave now"
                : `Leave by ${formatTime(leaveAlert.leaveAt)}`
              : "Smart leave alert"}
          </h2>
          <p className="mt-0.5 text-[14px] text-slate-500 dark:text-slate-400">
            {enabled && leaveAlert?.distanceKm != null && !isArrived
              ? `${leaveAlert.distanceKm} km away • ~${leaveAlert.travelMins} min by ${travelMode}`
              : "Arrive 5 minutes before your turn"}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={handleToggle}
          disabled={saving}
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition duration-200 ${
            enabled ? "bg-teal-700 dark:bg-teal-600" : "bg-slate-300 dark:bg-slate-700"
          }`}
        >
          <span className="sr-only">Toggle Smart Leave Alerts</span>
          <span
            className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
              enabled ? "translate-x-7" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {/* Travel mode selector */}
      <div className="grid grid-cols-4 gap-2">
        {TRAVEL_MODES.map((mode) => {
          const Icon = mode.icon;
          const active = travelMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => handleModeChange(mode.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[12px] font-medium transition duration-150 ${
                active
                  ? "bg-teal-50 text-teal-800 ring-1 ring-teal-600 dark:bg-teal-950/60 dark:text-teal-300"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              <Icon className="h-4 w-4" />
              {mode.label}
            </button>
          );
        })}
      </div>

      {/* Manual address fallback */}
      {enabled && (gpsDenied || leaveAlert?.patientLat == null) && (
        <form onSubmit={handleManualAddressSubmit} className="flex gap-2">
          <label htmlFor="manual-address" className="sr-only">
            Starting address
          </label>
          <input
            id="manual-address"
            type="text"
            value={manualAddress}
            onChange={(e) => setManualAddress(e.target.value)}
            placeholder="Enter starting address"
            className="min-h-[48px] flex-1 rounded-xl bg-slate-50 px-4 text-[14px] text-slate-900 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
          />
          <Button type="submit" variant="secondary" loading={saving}>
            Set
          </Button>
        </form>
      )}

      {enabled && leaveAlert?.distanceKm != null && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
            <div className="flex items-center gap-2 text-[14px] text-slate-700 dark:text-slate-200">
              {isArrived && <CheckCircle2 className="h-4 w-4 text-teal-600" />}
              <span>{leaveAlert.alertMessage}</span>
            </div>
            <Badge variant={isLeaveNow ? "warning" : isArrived ? "teal" : "neutral"}>
              Pos #{position}
            </Badge>
          </div>

          <LeaveMap
            patientLat={leaveAlert.patientLat}
            patientLng={leaveAlert.patientLng}
            hospitalLat={hospitalLocation.lat}
            hospitalLng={hospitalLocation.lng}
            hospitalName={hospitalLocation.name}
          />

          <a href={mapsUrl} target="_blank" rel="noreferrer" className="block">
            <Button fullWidth>
              <Navigation className="h-4 w-4" />
              Navigate to hospital
            </Button>
          </a>
        </div>
      )}
    </Card>
  );
}
