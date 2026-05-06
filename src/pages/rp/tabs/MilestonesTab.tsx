import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, CheckCircle, Circle, ChevronDown, ChevronUp, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpMilestone } from "@/services/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-gray-100 text-gray-600",
  "in-progress": "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  delayed: "bg-red-100 text-red-700",
};

interface MilestoneForm {
  title: string;
  description: string;
  target_date: string;
  completed_date: string;
  status: string;
}

const emptyMForm = (): MilestoneForm => ({ title: "", description: "", target_date: "", completed_date: "", status: "pending" });

interface ProgressForm {
  update_text: string;
  update_type: string;
  milestone_id: number | "";
}

export default function MilestonesTab({ projectId, isPI }: { projectId: number; isPI: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canEdit = user?.role === "admin" || isPI;

  const [mOpen, setMOpen] = useState(false);
  const [mForm, setMForm] = useState<MilestoneForm>(emptyMForm());
  const [pOpen, setPOpen] = useState(false);
  const [pForm, setPForm] = useState<ProgressForm>({ update_text: "", update_type: "general", milestone_id: "" });
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const { data: milestones, isLoading } = useQuery({
    queryKey: ["rp-milestones", projectId],
    queryFn: () => rpApi.getMilestones(projectId),
    select: (r) => r.data,
  });

  const { data: updates } = useQuery({
    queryKey: ["rp-progress-updates", projectId],
    queryFn: () => rpApi.getProgressUpdates(projectId),
    select: (r) => r.data,
  });

  const createMilestoneMut = useMutation({
    mutationFn: (d: MilestoneForm) => rpApi.createMilestone(projectId, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-milestones", projectId] }); setMOpen(false); setMForm(emptyMForm()); toast({ title: "Milestone added" }); },
    onError: () => toast({ title: "Failed to add milestone", variant: "destructive" }),
  });

  const createProgressMut = useMutation({
    mutationFn: (d: Partial<ProgressForm>) => rpApi.createProgressUpdate(projectId, {
      update_text: d.update_text,
      update_type: d.update_type,
      milestone_id: d.milestone_id ? Number(d.milestone_id) : undefined,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-progress-updates", projectId] }); setPOpen(false); setPForm({ update_text: "", update_type: "general", milestone_id: "" }); toast({ title: "Progress update added" }); },
    onError: () => toast({ title: "Failed to add update", variant: "destructive" }),
  });

  const toggle = (id: number) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const list = milestones ?? [];
  const allUpdates = updates ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">{list.length} milestone{list.length !== 1 ? "s" : ""}</p>
        {canEdit && (
          <div className="flex gap-2">
            {/* Progress Update Dialog */}
            <Dialog open={pOpen} onOpenChange={(v) => { setPOpen(v); if (!v) setPForm({ update_text: "", update_type: "general", milestone_id: "" }); }}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline"><MessageSquarePlus className="w-4 h-4 mr-1" /> Progress Update</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Add Progress Update</DialogTitle></DialogHeader>
                <div className="space-y-3 py-2">
                  <div>
                    <Label>Update *</Label>
                    <Textarea value={pForm.update_text} onChange={(e) => setPForm(f => ({ ...f, update_text: e.target.value }))} rows={3} className="mt-1" placeholder="Describe the progress made…" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Type</Label>
                      <Select value={pForm.update_type} onValueChange={(v) => setPForm(f => ({ ...f, update_type: v }))}>
                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="general">General</SelectItem>
                          <SelectItem value="achievement">Achievement</SelectItem>
                          <SelectItem value="challenge">Challenge</SelectItem>
                          <SelectItem value="milestone">Milestone</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Link to Milestone</Label>
                      <Select value={String(pForm.milestone_id)} onValueChange={(v) => setPForm(f => ({ ...f, milestone_id: v === "" ? "" : Number(v) }))}>
                        <SelectTrigger className="mt-1"><SelectValue placeholder="None" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">None</SelectItem>
                          {list.map(m => <SelectItem key={m.id} value={String(m.id)}>{m.title}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setPOpen(false)}>Cancel</Button>
                  <Button onClick={() => createProgressMut.mutate(pForm)} disabled={!pForm.update_text || createProgressMut.isPending} className="bg-blue-700 hover:bg-blue-800">Add Update</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Add Milestone Dialog */}
            <Dialog open={mOpen} onOpenChange={(v) => { setMOpen(v); if (!v) setMForm(emptyMForm()); }}>
              <DialogTrigger asChild>
                <Button size="sm" className="bg-blue-700 hover:bg-blue-800"><Plus className="w-4 h-4 mr-1" /> Add Milestone</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Add Milestone</DialogTitle></DialogHeader>
                <div className="space-y-3 py-2">
                  <div><Label>Title *</Label><Input value={mForm.title} onChange={(e) => setMForm(f => ({ ...f, title: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Description</Label><Textarea value={mForm.description} onChange={(e) => setMForm(f => ({ ...f, description: e.target.value }))} rows={2} className="mt-1" /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Target Date</Label><Input type="date" value={mForm.target_date} onChange={(e) => setMForm(f => ({ ...f, target_date: e.target.value }))} className="mt-1" /></div>
                    <div><Label>Completed Date</Label><Input type="date" value={mForm.completed_date} onChange={(e) => setMForm(f => ({ ...f, completed_date: e.target.value }))} className="mt-1" /></div>
                  </div>
                  <div>
                    <Label>Status</Label>
                    <Select value={mForm.status} onValueChange={(v) => setMForm(f => ({ ...f, status: v }))}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="in-progress">In Progress</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="delayed">Delayed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setMOpen(false)}>Cancel</Button>
                  <Button onClick={() => createMilestoneMut.mutate(mForm)} disabled={!mForm.title || createMilestoneMut.isPending} className="bg-blue-700 hover:bg-blue-800">Add Milestone</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : list.length === 0 ? (
        <div className="text-center py-8 text-gray-400 text-sm">No milestones defined yet.</div>
      ) : (
        <div className="space-y-3">
          {list.map((m) => {
            const mUpdates = allUpdates.filter(u => u.milestone_id === m.id);
            const isExpanded = expanded.has(m.id);
            const isComplete = m.status === "completed";
            return (
              <div key={m.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="flex items-start gap-3 p-4 cursor-pointer" onClick={() => toggle(m.id)}>
                  {isComplete ? <CheckCircle className="w-5 h-5 text-green-500 mt-0.5 shrink-0" /> : <Circle className="w-5 h-5 text-gray-300 mt-0.5 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm text-gray-800">{m.title}</span>
                      <Badge className={`text-xs border-0 ${STATUS_COLORS[m.status ?? "pending"] ?? ""}`}>{m.status ?? "pending"}</Badge>
                    </div>
                    {m.description && <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{m.description}</p>}
                    <div className="flex gap-3 mt-1 text-xs text-gray-400">
                      {m.target_date && <span>Target: {new Date(m.target_date).toLocaleDateString("en-IN")}</span>}
                      {m.completed_date && <span>Done: {new Date(m.completed_date).toLocaleDateString("en-IN")}</span>}
                      {mUpdates.length > 0 && <span>{mUpdates.length} update{mUpdates.length !== 1 ? "s" : ""}</span>}
                    </div>
                  </div>
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
                </div>
                {isExpanded && mUpdates.length > 0 && (
                  <div className="border-t border-gray-50 px-4 pb-3 space-y-2">
                    {mUpdates.map(u => (
                      <div key={u.id} className="flex gap-2 pt-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                        <div>
                          <p className="text-xs text-gray-700">{u.update_text}</p>
                          <p className="text-xs text-gray-400">{u.update_type} · {u.created_at ? new Date(u.created_at).toLocaleDateString("en-IN") : ""}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Unlinked progress updates */}
      {allUpdates.filter(u => !u.milestone_id).length > 0 && (
        <div className="mt-4">
          <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">General Progress Updates</h4>
          <div className="space-y-2">
            {allUpdates.filter(u => !u.milestone_id).map(u => (
              <div key={u.id} className="flex gap-2 bg-white rounded-lg border border-gray-100 p-3">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                <div>
                  <p className="text-sm text-gray-700">{u.update_text}</p>
                  <p className="text-xs text-gray-400">{u.update_type} · {u.created_at ? new Date(u.created_at).toLocaleDateString("en-IN") : ""}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
