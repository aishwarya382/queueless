import express from "express";
import {
  getAllOrganizations,
  getOrganizationOverview,
  getBranchOverview,
} from "../controllers/orgController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { scopeToTenant } from "../middleware/scopeToTenant.js";

const router = express.Router();

router.get(
  "/admin/organizations",
  authenticate,
  authorize("super_admin"),
  scopeToTenant(),
  getAllOrganizations
);

router.get(
  "/organizations/:organizationId/overview",
  authenticate,
  authorize("super_admin", "org_admin"),
  scopeToTenant(),
  getOrganizationOverview
);

router.get(
  "/branch/overview",
  authenticate,
  authorize("super_admin", "org_admin", "branch_manager"),
  scopeToTenant({ requireBranch: false }),
  getBranchOverview
);

export default router;
