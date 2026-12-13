import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Plus, Monitor, SlidersHorizontal, MapPin, Users, Power, Pencil, X } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Badge from "../components/ui/Badge";
import Input from "../components/ui/Input";
import Loader from "../components/Loader";

export default function StaffDashboard() {
  const { activeContext, availableContexts, switchContext } = useAuth();

  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [avgServiceMins, setAvgServiceMins] = useState(3);
  const [creating, setCreating] = useState(false);

  const [editingQueue, setEditingQueue] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  async function fetchQueues() {
    try {
      const res = await api.get("/queues/managed");
      setQueues(res.data.queues);
    } catch (error) {
      toast.error("Could not load counters");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchQueues();
  }, [activeContext.organizationId, activeContext.branchId]);

  async function handleCreate(e) {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post("/queues", {
        name,
        location,
        description,
        avgServiceMins: Number(avgServiceMins),
      });
      toast.success("Counter created");
      setName("");
      setLocation("");
      setDescription("");
      setAvgServiceMins(3);
      setShowCreate(false);
      fetchQueues();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not create counter");
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleOpen(queue) {
    try {
      await api.patch(`/queues/${queue._id}`, { isOpen: !queue.isOpen });
      toast.success(queue.isOpen ? `${queue.name} closed` : `${queue.name} opened`);
      fetchQueues();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update counter");
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingQueue) return;

    setSavingEdit(true);
    try {
      await api.patch(`/queues/${editingQueue._id}`, {
        name: editingQueue.name,
        location: editingQueue.location,
        description: editingQueue.description,
        avgServiceMins: Number(editingQueue.avgServiceMins),
      });
      toast.success("Counter updated");
      setEditingQueue(null);
      fetchQueues();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update counter");
    } finally {
      setSavingEdit(false);
    }
  }

  if (loading) return <Loader text="Loading workspace..." />;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-slate-900 dark:text-white">
            Doctor & Staff Workspace
          </h1>
          <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
            Manage your assigned counters and call waiting patients.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Badge variant="teal" liveDot>
            Live
          </Badge>
          <Button variant="secondary" onClick={() => setShowCreate(!showCreate)}>
            <Plus className="h-4 w-4" />
            New counter
          </Button>
        </div>
      </div>

      {/* Multi-counter selection */}
      {(availableContexts?.counters?.length || 0) > 1 && (
        <Card padding="sm">
          <p className="text-[12px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active counter
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {availableContexts.counters.map((counter) => {
              const selected = String(activeContext.counterId) === String(counter._id);
              return (
                <Button
                  key={counter._id}
                  size="sm"
                  variant={selected ? "primary" : "secondary"}
                  onClick={async () => {
                    await switchContext({ counterId: counter._id });
                    toast.success(`Switched to ${counter.name}`);
                  }}
                >
                  {counter.name}
                </Button>
              );
            })}
          </div>
        </Card>
      )}

      {showCreate && (
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
              Create counter
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-2">
            <Input
              id="queue-name"
              label="Counter name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. OPD Room 3"
            />
            <Input
              id="queue-location"
              label="Location"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Ground Floor, Wing B"
            />
            <Input
              id="queue-desc"
              label="Notes"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
            />
            <Input
              id="queue-mins"
              label="Avg. minutes per patient"
              type="number"
              min={1}
              required
              value={avgServiceMins}
              onChange={(e) => setAvgServiceMins(e.target.value)}
            />
            <div className="sm:col-span-2">
              <Button type="submit" loading={creating}>
                {creating ? "Creating..." : "Create counter"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="space-y-4">
        {queues.length === 0 ? (
          <Card className="text-center">
            <p className="text-[14px] text-slate-500 dark:text-slate-400">
              No counters assigned yet. Click New counter to add one.
            </p>
          </Card>
        ) : (
          queues.map((queue) => (
            <Card key={queue._id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
                      {queue.name}
                    </h2>
                    <Badge variant={queue.isOpen ? "teal" : "neutral"} liveDot={queue.isOpen}>
                      {queue.isOpen ? "Open" : "Closed"}
                    </Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-[14px] text-slate-500 dark:text-slate-400">
                    <MapPin className="h-4 w-4" />
                    {queue.location}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditingQueue({ ...queue })}
                  >
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleToggleOpen(queue)}
                  >
                    <Power className="h-4 w-4" />
                    {queue.isOpen ? "Close" : "Open"}
                  </Button>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-6 text-[14px] text-slate-600 dark:text-slate-300">
                  <span>
                    Now serving:{" "}
                    <strong className="text-teal-700 dark:text-teal-400">
                      {queue.nowServing > 0 ? `#${queue.nowServing}` : "—"}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-slate-400" />
                    <strong>{queue.waitingCount}</strong> waiting
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link to={`/display/${queue._id}`} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="secondary">
                      <Monitor className="h-4 w-4" />
                      TV Display
                    </Button>
                  </Link>
                  <Link to={`/staff/queues/${queue._id}`}>
                    <Button size="sm">
                      <SlidersHorizontal className="h-4 w-4" />
                      Open counter
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Edit Modal */}
      {editingQueue && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4">
          <Card className="w-full max-w-md">
            <div className="flex items-center justify-between">
              <h3 className="text-[20px] font-bold text-slate-900 dark:text-white">
                Edit counter
              </h3>
              <button
                type="button"
                onClick={() => setEditingQueue(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <Input
                id="edit-name"
                label="Counter name"
                required
                value={editingQueue.name}
                onChange={(e) =>
                  setEditingQueue({ ...editingQueue, name: e.target.value })
                }
              />
              <Input
                id="edit-loc"
                label="Location"
                required
                value={editingQueue.location}
                onChange={(e) =>
                  setEditingQueue({ ...editingQueue, location: e.target.value })
                }
              />
              <Input
                id="edit-mins"
                label="Avg. minutes per patient"
                type="number"
                min={1}
                required
                value={editingQueue.avgServiceMins}
                onChange={(e) =>
                  setEditingQueue({
                    ...editingQueue,
                    avgServiceMins: e.target.value,
                  })
                }
              />
              <div className="flex gap-3 pt-2">
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => setEditingQueue(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" fullWidth loading={savingEdit}>
                  {savingEdit ? "Saving..." : "Save"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </main>
  );
}
