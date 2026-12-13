import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Building2, Shield, UserPlus } from "lucide-react";
import api from "../api/axios";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Input from "../components/ui/Input";
import Loader from "../components/Loader";

export default function AdminDashboard() {
  const [orgs, setOrgs] = useState([]);
  const [stats, setStats] = useState({ totalUsers: 0, totalQueues: 0 });
  const [loading, setLoading] = useState(true);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("org_admin");
  const [inviteOrgId, setInviteOrgId] = useState("");
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    async function loadAdminData() {
      try {
        const res = await api.get("/admin/organizations");
        setOrgs(res.data.organizations);
        setStats(res.data.stats);
        if (res.data.organizations.length > 0) {
          setInviteOrgId(res.data.organizations[0]._id);
        }
      } catch (err) {
        toast.error(err.response?.data?.message || "Could not load platform overview");
      } finally {
        setLoading(false);
      }
    }

    loadAdminData();
  }, []);

  async function handleInvite(e) {
    e.preventDefault();
    setInviting(true);
    try {
      await api.post("/auth/invite", {
        email: inviteEmail.trim(),
        role: inviteRole,
        organizationId: inviteOrgId,
      });
      toast.success("Invite sent");
      setInviteEmail("");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send invite");
    } finally {
      setInviting(false);
    }
  }

  if (loading) return <Loader text="Loading admin console..." />;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white dark:bg-teal-600">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-[28px] font-bold text-slate-900 dark:text-white">
            Super Admin
          </h1>
          <p className="text-[14px] text-slate-500 dark:text-slate-400">
            Platform organizations and administrator invites
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card padding="sm">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Organizations</p>
          <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
            {orgs.length}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Total users</p>
          <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
            {stats.totalUsers}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Total counters</p>
          <p className="mt-1 text-[20px] font-bold text-slate-900 dark:text-white">
            {stats.totalQueues}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="flex items-center gap-2 text-[20px] font-bold text-slate-900 dark:text-white">
            <UserPlus className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            Invite admin
          </h2>
          <form onSubmit={handleInvite} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-invite-org" className="block text-[14px] font-medium text-slate-700 dark:text-slate-200">
                Organization
              </label>
              <select
                id="admin-invite-org"
                required
                value={inviteOrgId}
                onChange={(e) => setInviteOrgId(e.target.value)}
                className="min-h-[48px] w-full rounded-xl bg-slate-50 px-3.5 text-[14px] text-slate-900 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
              >
                {orgs.map((o) => (
                  <option key={o._id} value={o._id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="admin-invite-role" className="block text-[14px] font-medium text-slate-700 dark:text-slate-200">
                Role
              </label>
              <select
                id="admin-invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="min-h-[48px] w-full rounded-xl bg-slate-50 px-3.5 text-[14px] text-slate-900 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-white dark:ring-slate-700"
              >
                <option value="org_admin">Org Admin</option>
                <option value="branch_manager">Branch Manager</option>
                <option value="staff">Counter Staff</option>
              </select>
            </div>
            <Input
              id="admin-invite-email"
              label="Email"
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="admin@organization.com"
            />
            <Button type="submit" fullWidth loading={inviting}>
              {inviting ? "Sending..." : "Send invite"}
            </Button>
          </form>
        </Card>

        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
            Organizations
          </h2>
          {orgs.map((org) => (
            <Card key={org._id} padding="sm" className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[16px] font-bold text-slate-900 dark:text-white">
                    {org.name}
                  </p>
                  <p className="text-[12px] capitalize text-slate-500 dark:text-slate-400">
                    {org.type} • {org.slug}
                  </p>
                </div>
              </div>
              <Badge variant={org.isActive ? "teal" : "neutral"}>
                {org.isActive ? "Active" : "Inactive"}
              </Badge>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
