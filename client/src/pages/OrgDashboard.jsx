import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Building2, UserPlus } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Input from "../components/ui/Input";
import Loader from "../components/Loader";

export default function OrgDashboard() {
  const { activeContext } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("branch_manager");
  const [branchId, setBranchId] = useState("");
  const [inviting, setInviting] = useState(false);

  async function loadOverview() {
    if (!activeContext.organizationId) {
      setLoading(false);
      return;
    }

    try {
      const res = await api.get(`/organizations/${activeContext.organizationId}/overview`);
      setOverview(res.data);
      if (res.data.branches?.length > 0 && !branchId) {
        setBranchId(res.data.branches[0]._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not load organization");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, [activeContext.organizationId]);

  async function handleInvite(e) {
    e.preventDefault();
    setInviting(true);
    try {
      await api.post("/auth/invite", {
        email: email.trim(),
        role,
        branchIds: branchId ? [branchId] : [],
      });
      toast.success("Invite sent");
      setEmail("");
      loadOverview();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send invite");
    } finally {
      setInviting(false);
    }
  }

  if (loading) return <Loader text="Loading organization..." />;

  if (!overview) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <Card>
          <p className="text-[14px] text-slate-600 dark:text-slate-300">
            No organization context found on your session.
          </p>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white dark:bg-teal-600">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[28px] font-bold text-slate-900 dark:text-white">
              {overview.organization.name}
            </h1>
            <p className="text-[14px] text-slate-500 dark:text-slate-400">
              Organization administration
            </p>
          </div>
        </div>
        <Badge variant="teal" liveDot>
          Live
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card padding="sm">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Branches</p>
          <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
            {overview.branches.length}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Team members</p>
          <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
            {overview.staffMembers.length}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Counters</p>
          <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
            {overview.queues.length}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="flex items-center gap-2 text-[20px] font-bold text-slate-900 dark:text-white">
            <UserPlus className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            Invite team member
          </h2>
          <form onSubmit={handleInvite} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="org-invite-role" className="block text-[14px] font-medium text-slate-700 dark:text-slate-200">
                Role
              </label>
              <select
                id="org-invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="min-h-[48px] w-full rounded-xl bg-slate-50 px-3.5 text-[14px] text-slate-900 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
              >
                <option value="branch_manager">Branch Manager</option>
                <option value="staff">Counter Staff</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="org-invite-branch" className="block text-[14px] font-medium text-slate-700 dark:text-slate-200">
                Branch
              </label>
              <select
                id="org-invite-branch"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="min-h-[48px] w-full rounded-xl bg-slate-50 px-3.5 text-[14px] text-slate-900 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
              >
                {overview.branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>

            <Input
              id="org-invite-email"
              label="Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@organization.com"
            />

            <Button type="submit" fullWidth loading={inviting}>
              {inviting ? "Sending..." : "Send invite"}
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
            Team directory
          </h2>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {overview.staffMembers.map((member) => (
              <div key={member._id} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <p className="text-[14px] font-medium text-slate-900 dark:text-white">
                    {member.name}
                  </p>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    {member.email}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge>{member.role.replace("_", " ")}</Badge>
                  <Badge variant={member.status === "active" ? "teal" : "warning"}>
                    {member.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </main>
  );
}
