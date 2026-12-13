import Organization from "../models/Organization.js";
import Branch from "../models/Branch.js";
import User from "../models/User.js";
import Queue from "../models/Queue.js";
import AuditLog from "../models/AuditLog.js";

export async function getAllOrganizations(req, res, next) {
  try {
    const organizations = await Organization.find().sort({ createdAt: -1 });
    const totalUsers = await User.countDocuments();
    const totalQueues = await Queue.countDocuments();

    res.json({
      organizations,
      stats: { totalUsers, totalQueues },
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrganizationOverview(req, res, next) {
  try {
    const orgId = req.tenantFilter.organizationId || req.params.organizationId;
    const organization = await Organization.findById(orgId);

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const [branches, staffMembers, queues, recentLogs] = await Promise.all([
      Branch.find({ organizationId: orgId }),
      User.find({
        organizationId: orgId,
        role: { $in: ["org_admin", "branch_manager", "staff"] },
      }).select("name email role status branchIds"),
      Queue.find({ organizationId: orgId }),
      AuditLog.find({ organizationId: orgId }).sort({ createdAt: -1 }).limit(20),
    ]);

    res.json({ organization, branches, staffMembers, queues, recentLogs });
  } catch (error) {
    next(error);
  }
}

export async function getBranchOverview(req, res, next) {
  try {
    const branchFilter = req.tenantFilter.branchId
      ? { _id: req.tenantFilter.branchId }
      : { organizationId: req.tenantFilter.organizationId };

    const [branches, queues, staffMembers] = await Promise.all([
      Branch.find(branchFilter),
      Queue.find(req.tenantFilter),
      User.find({
        ...req.tenantFilter,
        role: { $in: ["branch_manager", "staff"] },
      }).select("name email role status branchIds assignedCounterIds"),
    ]);

    res.json({ branches, queues, staffMembers });
  } catch (error) {
    next(error);
  }
}
