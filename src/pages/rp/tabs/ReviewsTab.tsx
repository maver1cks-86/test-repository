import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, CalendarCheck, X, CheckSquare, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpReview, RpActionItem } from "@/services/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const STATUS_COLORS: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-700",
  completed: "bg-green-100 text-green-700",
  pending: "bg-yellow-100 text-yellow-700",
  cancelled: "bg-red-100 text-red-700",
  overdue: "bg-orange-100 text-orange-700",
};

const ACTION_STATUS_COLORS: Record<string, string> = {
  open: "bg-yellow-100 text-yellow-700",
  "in-progress": "bg-blue-100 text-blue-700",
  closed: "bg-green-100 text-green-700",
};

interface ReviewEditForm {
  scheduled_date: string;
  actual_date: string;
  agenda: string;
  progress_summary: string;
  challenges: string;
  next_steps: string;
  meeting_minutes: string;
  attendees: string;
  reviewed_by: string;
  status: string;
}

interface ActionForm {
  description: string;
  assigned_to: string;
  due_date: string;
  status: string;
}

export default function ReviewsTab({ projectId, isPI }: { projectId: number; isPI: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const isAdmin = user?.role === "admin";
  const canEdit = isAdmin || isPI;

  const [editOpen, setEditOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<RpReview | null>(null);
  const [editForm, setEditForm] = useState<ReviewEditForm>({
    scheduled_date: "", actual_date: "", agenda: "", progress_summary: "",
    challenges: "", next_steps: "", meeting_minutes: "", attendees: "", reviewed_by: "", status: "pending",
  });

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<RpReview | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const [generateOpen, setGenerateOpen] = useState(false);
  const [generateYear, setGenerateYear] = useState(String(new Date().getFullYear()));

  const [actionOpen, setActionOpen] = useState(false);
  const [actionReview, setActionReview] = useState<RpReview | null>(null);
  const [actionForm, setActionForm] = useState<ActionForm>({ description: "", assigned_to: "", due_date: "", status: "open" });
  const [expandedReview, setExpandedReview] = useState<number | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["rp-reviews", projectId],
    queryFn: () => rpApi.getReviews(projectId),
    select: (r) => r.data,
  });

  const updateMut = useMutation({
    mutationFn: ({ id, d }: { id: number; d: Partial<RpReview> }) => rpApi.updateReview(projectId, id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-reviews", projectId] }); setEditOpen(false); toast({ title: "Review updated" }); },
    onError: () => toast({ title: "Failed to update review", variant: "destructive" }),
  });

  const cancelMut = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => rpApi.cancelReview(projectId, id, { reason }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-reviews", projectId] }); setCancelOpen(false); toast({ title: "Review cancelled" }); },
    onError: () => toast({ title: "Failed to cancel review", variant: "destructive" }),
  });

  const generateMut = useMutation({
    mutationFn: (year: number) => rpApi.generateYearSlots(projectId, year),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-reviews", projectId] }); setGenerateOpen(false); toast({ title: "Review slots generated" }); },
    onError: () => toast({ title: "Failed to generate review slots", variant: "destructive" }),
  });

  const createActionMut = useMutation({
    mutationFn: ({ reviewId, d }: { reviewId: number; d: Partial<RpActionItem> }) => rpApi.createActionItem(projectId, reviewId, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-reviews", projectId] }); setActionOpen(false); setActionForm({ description: "", assigned_to: "", due_date: "", status: "open" }); toast({ title: "Action item added" }); },
    onError: () => toast({ title: "Failed to add action item", variant: "destructive" }),
  });

  const openEdit = (r: RpReview) => {
    setEditTarget(r);
    setEditForm({
      scheduled_date: r.scheduled_date ? r.scheduled_date.split("T")[0] : "",
      actual_date: r.actual_date ? r.actual_date.split("T")[0] : "",
      agenda: r.agenda ?? "",
      progress_summary: r.progress_summary ?? "",
      challenges: r.challenges ?? "",
      next_steps: r.next_steps ?? "",
      meeting_minutes: r.meeting_minutes ?? "",
      attendees: r.attendees ?? "",
      reviewed_by: r.reviewed_by ?? "",
      status: r.status ?? "pending",
    });
    setEditOpen(true);
  };

  const reviews = data ?? [];
  const byYear = reviews.reduce<Record<number, RpReview[]>>((acc, r) => {
    (acc[r.review_year] = acc[r.review_year] ?? []).push(r);
    return acc;
  }, {});
  const years = Object.keys(byYear).map(Number).sort((a, b) => b - a);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <p className="text-sm text-gray-500">{reviews.length} review{reviews.length !== 1 ? "s" : ""}</p>
        {canEdit && (
          <Button size="sm" variant="outline" onClick={() => setGenerateOpen(true)}>
            <CalendarCheck className="w-4 h-4 mr-1" /> Generate Year Slots
          </Button>
        )}
      </div>

      {/* Generate Slots Dialog */}
      <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Generate Q1–Q4 Review Slots</DialogTitle></DialogHeader>
          <div className="py-2"><Label>Year</Label><Input type="number" min="2020" max="2040" value={generateYear} onChange={(e) => setGenerateYear(e.target.value)} className="mt-1" /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenerateOpen(false)}>Cancel</Button>
            <Button onClick={() => generateMut.mutate(Number(generateYear))} disabled={generateMut.isPending} className="bg-blue-700 hover:bg-blue-800">Generate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Review Dialog */}
      <Dialog open={editOpen} onOpenChange={(v) => { setEditOpen(v); if (!v) setEditTarget(null); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Edit Review — {editTarget?.review_quarter} {editTarget?.review_year}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Status</Label>
                <Select value={editForm.status} onValueChange={(v) => setEditForm(f => ({ ...f, status: v }))}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Scheduled Date</Label><Input type="date" value={editForm.scheduled_date} onChange={(e) => setEditForm(f => ({ ...f, scheduled_date: e.target.value }))} className="mt-1" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Actual Date</Label><Input type="date" value={editForm.actual_date} onChange={(e) => setEditForm(f => ({ ...f, actual_date: e.target.value }))} className="mt-1" /></div>
              <div><Label>Reviewed By</Label><Input value={editForm.reviewed_by} onChange={(e) => setEditForm(f => ({ ...f, reviewed_by: e.target.value }))} className="mt-1" /></div>
            </div>
            <div><Label>Agenda</Label><Textarea value={editForm.agenda} onChange={(e) => setEditForm(f => ({ ...f, agenda: e.target.value }))} rows={2} className="mt-1" /></div>
            <div><Label>Progress Summary</Label><Textarea value={editForm.progress_summary} onChange={(e) => setEditForm(f => ({ ...f, progress_summary: e.target.value }))} rows={2} className="mt-1" /></div>
            <div><Label>Challenges</Label><Textarea value={editForm.challenges} onChange={(e) => setEditForm(f => ({ ...f, challenges: e.target.value }))} rows={2} className="mt-1" /></div>
            <div><Label>Next Steps</Label><Textarea value={editForm.next_steps} onChange={(e) => setEditForm(f => ({ ...f, next_steps: e.target.value }))} rows={2} className="mt-1" /></div>
            <div><Label>Attendees</Label><Input value={editForm.attendees} onChange={(e) => setEditForm(f => ({ ...f, attendees: e.target.value }))} className="mt-1" /></div>
            <div><Label>Meeting Minutes</Label><Textarea value={editForm.meeting_minutes} onChange={(e) => setEditForm(f => ({ ...f, meeting_minutes: e.target.value }))} rows={3} className="mt-1" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => updateMut.mutate({ id: editTarget!.id, d: editForm })} disabled={updateMut.isPending} className="bg-blue-700 hover:bg-blue-800">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Dialog */}
      <Dialog open={cancelOpen} onOpenChange={(v) => { setCancelOpen(v); if (!v) { setCancelTarget(null); setCancelReason(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Cancel Review</DialogTitle></DialogHeader>
          <div className="py-2"><Label>Reason</Label><Textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} rows={3} className="mt-1" /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>Back</Button>
            <Button variant="destructive" onClick={() => cancelMut.mutate({ id: cancelTarget!.id, reason: cancelReason })} disabled={!cancelReason || cancelMut.isPending}>Cancel Review</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Action Item Dialog */}
      <Dialog open={actionOpen} onOpenChange={(v) => { setActionOpen(v); if (!v) { setActionReview(null); setActionForm({ description: "", assigned_to: "", due_date: "", status: "open" }); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Action Item — {actionReview?.review_quarter} {actionReview?.review_year}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div><Label>Description *</Label><Textarea value={actionForm.description} onChange={(e) => setActionForm(f => ({ ...f, description: e.target.value }))} rows={2} className="mt-1" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Assigned To</Label><Input value={actionForm.assigned_to} onChange={(e) => setActionForm(f => ({ ...f, assigned_to: e.target.value }))} className="mt-1" /></div>
              <div><Label>Due Date</Label><Input type="date" value={actionForm.due_date} onChange={(e) => setActionForm(f => ({ ...f, due_date: e.target.value }))} className="mt-1" /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionOpen(false)}>Cancel</Button>
            <Button onClick={() => createActionMut.mutate({ reviewId: actionReview!.id, d: actionForm })} disabled={!actionForm.description || createActionMut.isPending} className="bg-blue-700 hover:bg-blue-800">Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : reviews.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm flex flex-col items-center gap-2"><CalendarCheck className="w-8 h-8 opacity-40" />No reviews yet. Generate slots to get started.</p>
      ) : (
        years.map(year => (
          <div key={year}>
            <h4 className="text-sm font-semibold text-gray-600 mb-3">{year}</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(byYear[year] ?? []).map(r => {
                const actions = r.action_items ?? [];
                const isExpanded = expandedReview === r.id;
                return (
                  <div key={r.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-gray-800">{r.review_quarter}</span>
                          <Badge className={`text-xs border-0 ${STATUS_COLORS[r.status ?? "pending"] ?? ""}`}>{r.status ?? "pending"}</Badge>
                        </div>
                        {r.due_date && <p className="text-xs text-gray-400 mt-0.5">Due: {new Date(r.due_date).toLocaleDateString("en-IN")}</p>}
                        {r.scheduled_date && <p className="text-xs text-gray-400">Scheduled: {new Date(r.scheduled_date).toLocaleDateString("en-IN")}</p>}
                      </div>
                      {canEdit && r.status !== "cancelled" && (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(r)}><Pencil className="w-3.5 h-3.5" /></Button>
                          <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-600" onClick={() => { setCancelTarget(r); setCancelOpen(true); }}><X className="w-3.5 h-3.5" /></Button>
                        </div>
                      )}
                    </div>

                    {r.status === "cancelled" && r.cancellation_reason && (
                      <p className="text-xs text-red-400 italic mb-2">Cancelled: {r.cancellation_reason}</p>
                    )}

                    {actions.length > 0 && (
                      <button className="text-xs text-blue-600 hover:underline mb-1" onClick={() => setExpandedReview(isExpanded ? null : r.id)}>
                        {actions.length} action item{actions.length !== 1 ? "s" : ""} {isExpanded ? "▲" : "▼"}
                      </button>
                    )}

                    {isExpanded && (
                      <div className="space-y-1 mb-2">
                        {actions.map(a => (
                          <div key={a.id} className="flex items-start gap-2 text-xs">
                            <CheckSquare className="w-3.5 h-3.5 text-gray-300 mt-0.5 shrink-0" />
                            <div>
                              <span className="text-gray-700">{a.description}</span>
                              {a.assigned_to && <span className="text-gray-400"> → {a.assigned_to}</span>}
                              <Badge className={`ml-1 text-xs border-0 ${ACTION_STATUS_COLORS[a.status ?? "open"] ?? ""}`}>{a.status ?? "open"}</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {canEdit && r.status !== "cancelled" && (
                      <Button variant="ghost" size="sm" className="text-xs text-gray-500 hover:text-blue-700 -ml-2 mt-1" onClick={() => { setActionReview(r); setActionOpen(true); }}>
                        <Plus className="w-3 h-3 mr-1" /> Add Action
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
