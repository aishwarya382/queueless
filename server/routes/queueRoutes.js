import express from "express";
import {
  getQueues,
  getManagedQueues,
  getQueueById,
  createQueue,
  updateQueue,
  joinQueue,
  callNext,
  getQueueTokens,
  getQueueStats,
} from "../controllers/queueController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { scopeToTenant } from "../middleware/scopeToTenant.js";

const router = express.Router();

router.get("/", getQueues);
router.get(
  "/managed",
  authenticate,
  authorize("super_admin", "org_admin", "branch_manager", "staff"),
  scopeToTenant(),
  getManagedQueues
);
router.get("/:id", getQueueById);
router.post(
  "/",
  authenticate,
  authorize("super_admin", "org_admin", "branch_manager", "staff"),
  scopeToTenant(),
  createQueue
);
router.patch(
  "/:id",
  authenticate,
  authorize("super_admin", "org_admin", "branch_manager", "staff"),
  scopeToTenant(),
  updateQueue
);
router.post("/:id/join", authenticate, authorize("customer"), joinQueue);
router.post(
  "/:id/next",
  authenticate,
  authorize("super_admin", "org_admin", "branch_manager", "staff"),
  scopeToTenant(),
  callNext
);
router.get(
  "/:id/tokens",
  authenticate,
  authorize("super_admin", "org_admin", "branch_manager", "staff"),
  scopeToTenant(),
  getQueueTokens
);
router.get(
  "/:id/stats",
  authenticate,
  authorize("super_admin", "org_admin", "branch_manager", "staff"),
  scopeToTenant(),
  getQueueStats
);

export default router;
