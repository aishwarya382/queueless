import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    refreshTokenHash: {
      type: String,
      required: true,
      index: true,
    },
    // Track rotated hashes on this session so reuse of an old token revokes all user sessions
    usedTokenHashes: {
      type: [String],
      default: [],
      select: false,
    },
    userAgent: {
      type: String,
      default: "Unknown device",
    },
    ip: {
      type: String,
      default: "",
    },
    isCounterSession: {
      type: Boolean,
      default: false,
    },
    activeOrganizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
    },
    activeBranchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
    },
    activeCounterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Queue",
      default: null,
    },
    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    revoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedReason: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

sessionSchema.index({ userId: 1, revoked: 1 });

const Session = mongoose.model("Session", sessionSchema);
export default Session;
