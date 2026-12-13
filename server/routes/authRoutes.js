import express from "express";
import {
  getCsrfToken,
  register,
  customerLogin,
  staffLogin,
  adminLogin,
  refresh,
  logout,
  logoutAll,
  getMe,
} from "../controllers/authController.js";
import {
  getSessions,
  revokeSession,
  switchContext,
} from "../controllers/sessionController.js";
import {
  verifyEmail,
  forgotPassword,
  resetPassword,
  inviteUser,
  acceptInvite,
  registerFcmToken,
} from "../controllers/accountController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { scopeToTenant } from "../middleware/scopeToTenant.js";
import { validate } from "../middleware/validate.js";
import { verifyCsrf } from "../middleware/csrf.js";
import {
  loginLimiter,
  adminLoginLimiter,
  registerLimiter,
  passwordResetLimiter,
} from "../middleware/rateLimiter.js";
import {
  registerSchema,
  customerLoginSchema,
  staffLoginSchema,
  adminLoginSchema,
  switchContextSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  inviteSchema,
  acceptInviteSchema,
} from "../validators/authValidators.js";

const router = express.Router();

router.get("/csrf-token", getCsrfToken);
router.post("/register", registerLimiter, validate(registerSchema), register);
router.post("/login", loginLimiter, validate(customerLoginSchema), customerLogin);
router.post("/staff/login", loginLimiter, validate(staffLoginSchema), staffLogin);
router.post("/admin/login", adminLoginLimiter, validate(adminLoginSchema), adminLogin);

router.post("/refresh", verifyCsrf, refresh);
router.post("/logout", authenticate, verifyCsrf, logout);
router.post("/logout-all", authenticate, verifyCsrf, logoutAll);

router.get("/sessions", authenticate, getSessions);
router.delete("/sessions/:id", authenticate, verifyCsrf, revokeSession);
router.post("/switch-context", authenticate, validate(switchContextSchema), switchContext);

router.post("/verify-email", validate(verifyEmailSchema), verifyEmail);
router.post("/forgot-password", passwordResetLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post("/reset-password", passwordResetLimiter, validate(resetPasswordSchema), resetPassword);

router.post(
  "/invite",
  authenticate,
  authorize("super_admin", "org_admin", "branch_manager"),
  scopeToTenant(),
  validate(inviteSchema),
  inviteUser
);
router.post("/accept-invite", validate(acceptInviteSchema), acceptInvite);

router.post("/fcm-token", authenticate, registerFcmToken);
router.get("/me", authenticate, getMe);

export default router;
