import { useState } from "react";
import toast from "react-hot-toast";
import { ArrowLeftRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function AccountSwitcher() {
  const { role, activeContext, availableContexts, switchContext } = useAuth();
  const [switching, setSwitching] = useState(false);

  if (!role || role === "customer") {
    return null;
  }

  const orgs = availableContexts?.organizations || [];
  const branches = availableContexts?.branches || [];
  const counters = availableContexts?.counters || [];

  const filteredBranches = activeContext.organizationId
    ? branches.filter((b) => String(b.organizationId) === String(activeContext.organizationId))
    : branches;

  if (orgs.length <= 1 && filteredBranches.length <= 1 && counters.length <= 1) {
    return null;
  }

  async function handleChange(payload) {
    setSwitching(true);
    try {
      await switchContext(payload);
      toast.success("Workspace context updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not switch context");
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ArrowLeftRight className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />

      {orgs.length > 1 && (
        <label className="sr-only" htmlFor="org-switcher">
          Organization
        </label>
      )}
      {orgs.length > 1 && (
        <select
          id="org-switcher"
          disabled={switching}
          value={activeContext.organizationId || ""}
          onChange={(e) =>
            handleChange({
              organizationId: e.target.value || null,
              branchId: null,
              counterId: null,
            })
          }
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
        >
          {orgs.map((org) => (
            <option key={org._id} value={org._id}>
              {org.name}
            </option>
          ))}
        </select>
      )}

      {filteredBranches.length > 1 && (
        <>
          <label className="sr-only" htmlFor="branch-switcher">
            Branch
          </label>
          <select
            id="branch-switcher"
            disabled={switching}
            value={activeContext.branchId || ""}
            onChange={(e) =>
              handleChange({
                branchId: e.target.value || null,
                counterId: null,
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
          >
            {filteredBranches.map((branch) => (
              <option key={branch._id} value={branch._id}>
                {branch.name}
              </option>
            ))}
          </select>
        </>
      )}

      {counters.length > 1 && (
        <>
          <label className="sr-only" htmlFor="counter-switcher">
            Counter
          </label>
          <select
            id="counter-switcher"
            disabled={switching}
            value={activeContext.counterId || ""}
            onChange={(e) =>
              handleChange({
                counterId: e.target.value || null,
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="">Select counter</option>
            {counters.map((counter) => (
              <option key={counter._id} value={counter._id}>
                {counter.name}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}
