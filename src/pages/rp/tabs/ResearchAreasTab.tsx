import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, FlaskConical, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpResearchArea } from "@/services/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";

const TRL_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: "Basic Principles", color: "bg-gray-100 text-gray-600" },
  2: { label: "Tech Concept", color: "bg-blue-50 text-blue-600" },
  3: { label: "Proof of Concept", color: "bg-blue-100 text-blue-700" },
  4: { label: "Lab Validation", color: "bg-indigo-100 text-indigo-700" },
  5: { label: "Relevant ENV", color: "bg-purple-100 text-purple-700" },
  6: { label: "Demo in ENV", color: "bg-violet-100 text-violet-700" },
  7: { label: "Prototype Demo", color: "bg-amber-100 text-amber-700" },
  8: { label: "System Complete", color: "bg-orange-100 text-orange-700" },
  9: { label: "Proven System", color: "bg-green-100 text-green-700" },
};

interface AreaForm {
  title: string;
  description: string;
  trl_level: string;
  trl_note: string;
  is_critical: boolean;
}

const emptyForm = (): AreaForm => ({ title: "", description: "", trl_level: "", trl_note: "", is_critical: false });

export default function ResearchAreasTab({ projectId, isPI }: { projectId: number; isPI: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canEdit = user?.role === "admin" || isPI;

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<AreaForm>(emptyForm());

  const { data, isLoading } = useQuery({
    queryKey: ["rp-research-areas", projectId],
    queryFn: () => rpApi.getResearchAreas(projectId),
    select: (r) => r.data,
  });

  const createMut = useMutation({
    mutationFn: (d: Partial<RpResearchArea>) => rpApi.createResearchArea(projectId, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-research-areas", projectId] }); setOpen(false); setForm(emptyForm()); toast({ title: "Research area added" }); },
    onError: () => toast({ title: "Failed to add area", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => rpApi.deleteResearchArea(projectId, id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-research-areas", projectId] }); toast({ title: "Research area removed" }); },
    onError: () => toast({ title: "Failed to remove area", variant: "destructive" }),
  });

  const handleSave = () => {
    createMut.mutate({
      ...form,
      trl_level: form.trl_level ? Number(form.trl_level) : undefined,
    });
  };

  const areas = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">{areas.length} research area{areas.length !== 1 ? "s" : ""}</p>
        {canEdit && (
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm(emptyForm()); }}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-blue-700 hover:bg-blue-800"><Plus className="w-4 h-4 mr-1" /> Add Area</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Research Area</DialogTitle></DialogHeader>
              <div className="space-y-3 py-2">
                <div><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} className="mt-1" /></div>
                <div><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} rows={2} className="mt-1" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>TRL Level (1–9)</Label>
                    <Input type="number" min="1" max="9" value={form.trl_level} onChange={(e) => setForm(f => ({ ...f, trl_level: e.target.value }))} className="mt-1" />
                  </div>
                  <div className="flex items-center gap-2 pt-6">
                    <input type="checkbox" checked={form.is_critical} onChange={(e) => setForm(f => ({ ...f, is_critical: e.target.checked }))} className="w-4 h-4" />
                    <Label>Critical Area</Label>
                  </div>
                </div>
                <div><Label>TRL Note</Label><Input value={form.trl_note} onChange={(e) => setForm(f => ({ ...f, trl_note: e.target.value }))} className="mt-1" placeholder="TRL justification…" /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={!form.title || createMut.isPending} className="bg-blue-700 hover:bg-blue-800">Add Area</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
      ) : areas.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm flex flex-col items-center gap-2"><FlaskConical className="w-8 h-8 opacity-40" />No research areas defined.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {areas.map((a) => {
            const trlInfo = a.trl_level != null ? TRL_LABELS[a.trl_level] : undefined;
            return (
              <div key={a.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 relative">
                <div className="flex items-start gap-2 justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      {a.is_critical && <span title="Critical Area"><Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" /></span>}
                      <span className="font-semibold text-sm text-gray-800">{a.title}</span>
                    </div>
                    {a.description && <p className="text-xs text-gray-500 mb-2 line-clamp-2">{a.description}</p>}
                    {a.trl_level != null && (
                      <div className="flex items-center gap-2">
                        <Badge className={`text-xs border-0 font-bold ${trlInfo?.color ?? "bg-gray-100 text-gray-600"}`}>
                          TRL {a.trl_level}
                        </Badge>
                        {trlInfo && <span className="text-xs text-gray-500">{trlInfo.label}</span>}
                      </div>
                    )}
                    {a.trl_note && <p className="text-xs text-gray-400 mt-1 italic">{a.trl_note}</p>}
                  </div>
                  {canEdit && (
                    <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-600 shrink-0" onClick={() => deleteMut.mutate(a.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
