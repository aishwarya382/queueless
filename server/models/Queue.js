import mongoose from "mongoose";

const queueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Queue name is required"],
      trim: true,
    },
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    lastIssued: {
      type: Number,
      default: 0,
    },
    nowServing: {
      type: Number,
      default: 0,
    },
    avgServiceMins: {
      type: Number,
      default: 3,
      min: 1,
    },
  },
  { timestamps: true }
);

queueSchema.index({ organizationId: 1, branchId: 1 });

const Queue = mongoose.model("Queue", queueSchema);
export default Queue;
