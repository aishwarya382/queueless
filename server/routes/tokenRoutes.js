import express from "express";
import {
  getMyTokens,
  getTokenStatus,
  updateLeaveAlert,
  cancelToken,
  skipToken,
} from "../controllers/tokenController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { scopeToTenant } from "../middleware/scopeToTenant.js";

const router = express.Router();

router.get("/my", authenticate, authorize("customer"), getMyTokens);
router.get("/:id/status", authenticate, authorize("customer"), getTokenStatus);
router.patch("/:id/leave-alert", authenticate, authorize("customer"), updateLeaveAlert);
router.patch("/:id/cancel", authenticate, authorize("customer"), cancelToken);
router.patch(
  "/:id/skip",
  authenticate,
  authorize("super_admin", "org_admin", "branch_manager", "staff"),
  scopeToTenant(),
  skipToken
);

export default router;
