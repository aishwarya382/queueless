import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { GitBranch, UserPlus, SlidersHorizontal } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Loader from "../components/Loader";

export default function BranchDashboard() {
  const { activeContext } = useAuth();
  const [data, setData] = useState({ branches: [], queues: [], staffMembers: [] });
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [inviting, setInviting] = useState(false);

  async function loadBranch() {
    try {
      const res = await api.get("/branch/overview");
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not load branch");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBranch();
  }, [activeContext.branchId]);

  async function handleInviteStaff(e) {
    e.preventDefault();
    setInviting(true);
    try {
      await api.post("/auth/invite", {
        email: email.trim(),
        role: "staff",
        branchIds: activeContext.branchId ? [activeContext.branchId] : [],
      });
      toast.success("Invite sent");
      setEmail("");
      loadBranch();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send invite");
    } finally {
      setInviting(false);
    }
  }

  if (loading) return <Loader text="Loading branch overview..." />;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white dark:bg-teal-600">
          <GitBranch className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-[28px] font-bold text-slate-900 dark:text-white">
            Branch Manager
          </h1>
          <p className="text-[14px] text-slate-500 dark:text-slate-400">
            Oversee branch counters and invite staff
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="flex items-center gap-2 text-[20px] font-bold text-slate-900 dark:text-white">
            <UserPlus className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            Invite counter staff
          </h2>
          <form onSubmit={handleInviteStaff} className="mt-4 space-y-4">
            <Input
              id="branch-invite-email"
              label="Staff email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@organization.com"
            />
            <Button type="submit" fullWidth loading={inviting}>
              {inviting ? "Sending..." : "Send invite"}
            </Button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
            Branch counters ({data.queues.length})
          </h2>
          {data.queues.length === 0 ? (
            <Card className="text-center">
              <p className="text-[14px] text-slate-500 dark:text-slate-400">
                No counters found in this branch.
              </p>
            </Card>
          ) : (
            data.queues.map((q) => (
              <Card key={q._id} padding="sm" className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-[16px] font-bold text-slate-900 dark:text-white">
                    {q.name}
                  </p>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    {q.location}
                  </p>
                </div>
                <Link to={`/staff/queues/${q._id}`}>
                  <Button size="sm">
                    <SlidersHorizontal className="h-4 w-4" />
                    Control
                  </Button>
                </Link>
              </Card>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
