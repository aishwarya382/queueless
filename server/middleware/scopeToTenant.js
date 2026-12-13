export function scopeToTenant(options = {}) {
  const { requireBranch = false } = options;

  return (req, res, next) => {
    if (!req.auth) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const { role, organizationId, branchId } = req.auth;

    // Super Admin has platform-wide visibility
    if (role === "super_admin") {
      req.tenantFilter = {};
      return next();
    }

    // Customers are global users and are not tied to an organization
    if (role === "customer") {
      req.tenantFilter = {};
      return next();
    }

    if (!organizationId) {
      return res.status(403).json({ message: "Forbidden: organization context missing" });
    }

    // Never trust organizationId supplied in params, query, or body
    const requestedOrgId =
      req.params?.organizationId || req.query?.organizationId || req.body?.organizationId;
    if (requestedOrgId && String(requestedOrgId) !== String(organizationId)) {
      return res.status(403).json({ message: "Forbidden: cross-organization access denied" });
    }

    if (role === "org_admin") {
      req.tenantFilter = { organizationId };
      return next();
    }

    // Branch Managers and Staff are additionally scoped by branch
    if (requireBranch && !branchId) {
      return res.status(403).json({ message: "Forbidden: active branch context missing" });
    }

    const requestedBranchId =
      req.params?.branchId || req.query?.branchId || req.body?.branchId;
    if (requestedBranchId && branchId && String(requestedBranchId) !== String(branchId)) {
      return res.status(403).json({ message: "Forbidden: cross-branch access denied" });
    }

    req.tenantFilter = {
      organizationId,
      ...(branchId ? { branchId } : {}),
    };

    next();
  };
}
