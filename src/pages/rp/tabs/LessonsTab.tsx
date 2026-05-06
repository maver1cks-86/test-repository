import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpLesson } from "@/services/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CATEGORY_COLORS: Record<string, string> = {
  technical: "bg-blue-100 text-blue-700",
  management: "bg-purple-100 text-purple-700",
  financial: "bg-amber-100 text-amber-700",
  communication: "bg-green-100 text-green-700",
  process: "bg-indigo-100 text-indigo-700",
  other: "bg-gray-100 text-gray-600",
};

const SEVERITY_COLORS: Record<string, string> = {
  low: "bg-green-50 text-green-600",
  medium: "bg-yellow-50 text-yellow-600",
  high: "bg-red-50 text-red-600",
};

const CATEGORIES = ["technical", "management", "financial", "communication", "process", "other"];

interface LessonForm {
  category: string;
  title: string;
  description: string;
  recommendation: string;
  severity: string;
}

const emptyForm = (): LessonForm => ({ category: "technical", title: "", description: "", recommendation: "", severity: "medium" });

export default function LessonsTab({ projectId, isPI }: { projectId: number; isPI: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canEdit = user?.role === "admin" || isPI;

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RpLesson | null>(null);
  const [form, setForm] = useState<LessonForm>(emptyForm());
  const [filterCat, setFilterCat] = useState("all");

  const { data, isLoading } = useQuery({
    queryKey: ["rp-lessons", projectId],
    queryFn: () => rpApi.getLessons(projectId),
    select: (r) => r.data,
  });

  const createMut = useMutation({
    mutationFn: (d: Partial<RpLesson>) => rpApi.createLesson(projectId, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-lessons", projectId] }); setOpen(false); setForm(emptyForm()); toast({ title: "Lesson added" }); },
    onError: () => toast({ title: "Failed to add lesson", variant: "destructive" }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, d }: { id: number; d: Partial<RpLesson> }) => rpApi.updateLesson(projectId, id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-lessons", projectId] }); setOpen(false); setEditing(null); setForm(emptyForm()); toast({ title: "Lesson updated" }); },
    onError: () => toast({ title: "Failed to update lesson", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => rpApi.deleteLesson(projectId, id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-lessons", projectId] }); toast({ title: "Lesson deleted" }); },
    onError: () => toast({ title: "Failed to delete lesson", variant: "destructive" }),
  });

  const openEdit = (l: RpLesson) => {
    setEditing(l);
    setForm({ category: l.category, title: l.title, description: l.description, recommendation: l.recommendation ?? "", severity: l.severity ?? "medium" });
    setOpen(true);
  };

  const handleSave = () => {
    if (editing) updateMut.mutate({ id: editing.id, d: form });
    else createMut.mutate(form);
  };

  const lessons = data ?? [];
  const filtered = filterCat === "all" ? lessons : lessons.filter(l => l.category === filterCat);
  const grouped = filtered.reduce<Record<string, RpLesson[]>>((acc, l) => {
    (acc[l.category] = acc[l.category] ?? []).push(l);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <p className="text-sm text-gray-500">{lessons.length} lesson{lessons.length !== 1 ? "s" : ""}</p>
          <Select value={filterCat} onValueChange={setFilterCat}>
            <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {canEdit && (
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); setForm(emptyForm()); } }}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-blue-700 hover:bg-blue-800"><Plus className="w-4 h-4 mr-1" /> Add Lesson</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? "Edit Lesson" : "Add Lesson Learned"}</DialogTitle></DialogHeader>
              <div className="space-y-3 py-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Category</Label>
                    <Select value={form.category} onValueChange={(v) => setForm(f => ({ ...f, category: v }))}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Severity</Label>
                    <Select value={form.severity} onValueChange={(v) => setForm(f => ({ ...f, severity: v }))}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} className="mt-1" /></div>
                <div><Label>Description *</Label><Textarea value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} rows={3} className="mt-1" /></div>
                <div><Label>Recommendation</Label><Textarea value={form.recommendation} onChange={(e) => setForm(f => ({ ...f, recommendation: e.target.value }))} rows={2} className="mt-1" /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={!form.title || !form.description || createMut.isPending || updateMut.isPending} className="bg-blue-700 hover:bg-blue-800">
                  {editing ? "Save Changes" : "Add Lesson"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : lessons.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm flex flex-col items-center gap-2"><Lightbulb className="w-8 h-8 opacity-40" />No lessons captured yet.</p>
      ) : Object.entries(grouped).length === 0 ? (
        <p className="text-center text-gray-400 py-6 text-sm">No lessons in this category.</p>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category}>
              <h4 className="text-xs font-semibold text-gray-500 uppercase mb-3">
                {category.charAt(0).toUpperCase() + category.slice(1)} ({items.length})
              </h4>
              <div className="space-y-3">
                {items.map((l) => (
                  <div key={l.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                    <div className="flex items-start gap-2 justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-medium text-sm text-gray-800">{l.title}</span>
                          <Badge className={`text-xs border-0 ${CATEGORY_COLORS[l.category] ?? CATEGORY_COLORS.other}`}>{l.category}</Badge>
                          {l.severity && <Badge className={`text-xs border-0 ${SEVERITY_COLORS[l.severity] ?? ""}`}>{l.severity}</Badge>}
                        </div>
                        <p className="text-sm text-gray-600 mb-2">{l.description}</p>
                        {l.recommendation && (
                          <div className="flex gap-1 items-start">
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                            <p className="text-xs text-amber-700 italic">{l.recommendation}</p>
                          </div>
                        )}
                      </div>
                      {canEdit && (
                        <div className="flex gap-1 shrink-0">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(l)}><Pencil className="w-3.5 h-3.5" /></Button>
                          <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-600" onClick={() => deleteMut.mutate(l.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
