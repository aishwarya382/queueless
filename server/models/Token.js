import mongoose from "mongoose";

const leaveAlertSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    travelMode: {
      type: String,
      enum: ["car", "bike", "walk", "transit"],
      default: "car",
    },
    patientLat: { type: Number, default: null },
    patientLng: { type: Number, default: null },
    manualAddress: { type: String, trim: true, default: "" },
    distanceKm: { type: Number, default: null },
    travelMins: { type: Number, default: null },
    usedFallback: { type: Boolean, default: false },
    estimatedTurnAt: { type: Date, default: null },
    leaveAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["idle", "waiting", "leave_now", "at_hospital", "stopped"],
      default: "idle",
    },
    alertMessage: { type: String, default: "" },
    lastCalculatedAt: { type: Date, default: null },
    lastNotifiedAt: { type: Date, default: null },
    lastNotifiedStatus: { type: String, default: null },
  },
  { _id: false }
);

const tokenSchema = new mongoose.Schema({
  queue: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Queue",
    required: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  number: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    enum: ["waiting", "serving", "done", "skipped", "cancelled"],
    default: "waiting",
  },
  joinedAt: {
    type: Date,
    default: Date.now,
  },
  calledAt: {
    type: Date,
    default: null,
  },
  finishedAt: {
    type: Date,
    default: null,
  },
  leaveAlert: {
    type: leaveAlertSchema,
    default: () => ({}),
  },
});

tokenSchema.index({ status: 1, "leaveAlert.enabled": 1 });

const Token = mongoose.model("Token", tokenSchema);
export default Token;
