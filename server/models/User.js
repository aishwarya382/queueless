import mongoose from "mongoose";
import bcrypt from "bcryptjs";

export const ROLES = [
  "super_admin",
  "org_admin",
  "branch_manager",
  "staff",
  "customer",
];

const BCRYPT_COST = 12;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, "Password is required"],
      select: false,
    },
    role: {
      type: String,
      enum: ROLES,
      default: "customer",
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
    },
    organizationIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Organization",
      },
    ],
    branchIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Branch",
      },
    ],
    assignedCounterIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Queue",
      },
    ],
    status: {
      type: String,
      enum: ["active", "invited", "suspended"],
      default: "active",
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    emailVerificationExpires: {
      type: Date,
      select: false,
      default: null,
    },
    resetPasswordTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    resetPasswordExpires: {
      type: Date,
      select: false,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    fcmTokens: {
      type: [String],
      default: [],
      select: false,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ phone: 1 }, { unique: true, sparse: true });
userSchema.index({ organizationId: 1, role: 1 });

// Ensure blank phone strings never trigger a duplicate sparse-index conflict
userSchema.pre("validate", function (next) {
  if (this.phone === "" || this.phone === null) {
    this.phone = undefined;
  }
  next();
});

userSchema.pre("save", async function (next) {
  if (!this.isModified("passwordHash")) {
    return next();
  }

  // Only hash if the caller assigned a raw password instead of an existing bcrypt hash
  if (!this.passwordHash.startsWith("$2")) {
    this.passwordHash = await bcrypt.hash(this.passwordHash, BCRYPT_COST);
  }

  if (!this.isNew) {
    // Subtract 1 second so tokens minted in the same second stay valid for the new session
    this.passwordChangedAt = new Date(Date.now() - 1000);
  }

  next();
});

userSchema.methods.matchPassword = async function (plainPassword) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.methods.isLocked = function () {
  return Boolean(this.lockUntil && this.lockUntil > new Date());
};

userSchema.methods.changedPasswordAfter = function (jwtIssuedAtSec) {
  if (!this.passwordChangedAt) return false;
  const changedAtSec = Math.floor(this.passwordChangedAt.getTime() / 1000);
  return changedAtSec > jwtIssuedAtSec;
};

function sanitizeUserOutput(doc, ret) {
  delete ret.passwordHash;
  delete ret.emailVerificationTokenHash;
  delete ret.emailVerificationExpires;
  delete ret.resetPasswordTokenHash;
  delete ret.resetPasswordExpires;
  delete ret.fcmTokens;
  delete ret.__v;
  return ret;
}

userSchema.set("toJSON", { transform: sanitizeUserOutput });
userSchema.set("toObject", { transform: sanitizeUserOutput });

const User = mongoose.model("User", userSchema);
export default User;
