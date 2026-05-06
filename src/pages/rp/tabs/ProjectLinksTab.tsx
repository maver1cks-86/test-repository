import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpProjectLink } from "@/services/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ROUTES } from "@/lib/routeConstants";
import { Link } from "react-router-dom";

const RELATIONSHIP_COLORS: Record<string, string> = {
  follow_on: "bg-blue-100 text-blue-700",
  predecessor: "bg-indigo-100 text-indigo-700",
  parallel: "bg-purple-100 text-purple-700",
  collaborative: "bg-green-100 text-green-700",
  other: "bg-gray-100 text-gray-600",
};

interface LinkForm {
  linked_project_id: string;
  relationship: string;
  notes: string;
}

export default function ProjectLinksTab({ projectId, isPI }: { projectId: number; isPI: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canEdit = user?.role === "admin" || isPI;

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<LinkForm>({ linked_project_id: "", relationship: "parallel", notes: "" });

  const { data, isLoading } = useQuery({
    queryKey: ["rp-links", projectId],
    queryFn: () => rpApi.getLinks(projectId),
    select: (r) => r.data,
  });

  // All projects for linking
  const { data: allProjects } = useQuery({
    queryKey: ["rp-list-all"],
    queryFn: () => rpApi.getAll({ limit: 200 }),
    select: (r) => r.data.filter((p) => p.id !== projectId),
  });

  const createMut = useMutation({
    mutationFn: (d: { linked_project_id: number; relationship?: string; notes?: string }) => rpApi.createLink(projectId, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-links", projectId] }); setOpen(false); setForm({ linked_project_id: "", relationship: "parallel", notes: "" }); toast({ title: "Link added" }); },
    onError: () => toast({ title: "Failed to add link", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => rpApi.deleteLink(projectId, id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-links", projectId] }); toast({ title: "Link removed" }); },
    onError: () => toast({ title: "Failed to remove link", variant: "destructive" }),
  });

  const links: RpProjectLink[] = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">{links.length} link{links.length !== 1 ? "s" : ""}</p>
        {canEdit && (
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm({ linked_project_id: "", relationship: "parallel", notes: "" }); }}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-blue-700 hover:bg-blue-800"><Plus className="w-4 h-4 mr-1" /> Add Link</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Link to Another Project</DialogTitle></DialogHeader>
              <div className="space-y-3 py-2">
                <div>
                  <Label>Project *</Label>
                  <Select value={form.linked_project_id} onValueChange={(v) => setForm(f => ({ ...f, linked_project_id: v }))}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Select project…" /></SelectTrigger>
                    <SelectContent>
                      {(allProjects ?? []).map(p => (
                        <SelectItem key={p.id} value={String(p.id)}>{p.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Relationship</Label>
                  <Select value={form.relationship} onValueChange={(v) => setForm(f => ({ ...f, relationship: v }))}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="follow_on">Follow-on</SelectItem>
                      <SelectItem value="predecessor">Predecessor</SelectItem>
                      <SelectItem value="parallel">Parallel</SelectItem>
                      <SelectItem value="collaborative">Collaborative</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} className="mt-1" /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button
                  onClick={() => createMut.mutate({ linked_project_id: Number(form.linked_project_id), relationship: form.relationship, notes: form.notes || undefined })}
                  disabled={!form.linked_project_id || createMut.isPending}
                  className="bg-blue-700 hover:bg-blue-800"
                >
                  Add Link
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : links.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm flex flex-col items-center gap-2"><Link2 className="w-8 h-8 opacity-40" />No linked projects.</p>
      ) : (
        <div className="space-y-3">
          {links.map((l) => {
            const linked = l.linked_project;
            const relColor = RELATIONSHIP_COLORS[l.relationship ?? "other"] ?? RELATIONSHIP_COLORS.other;
            return (
              <div key={l.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-start gap-3">
                <Link2 className="w-5 h-5 text-gray-300 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {linked ? (
                      <Link to={`${ROUTES.FUNDED_PROJECTS}/${linked.id}`} className="font-medium text-sm text-blue-700 hover:underline truncate">
                        {linked.title}
                      </Link>
                    ) : (
                      <span className="font-medium text-sm text-gray-700">Project #{l.linked_project_id}</span>
                    )}
                    <Badge className={`text-xs border-0 ${relColor}`}>{l.relationship ?? "linked"}</Badge>
                    {linked?.status && <Badge variant="outline" className="text-xs text-gray-400">{linked.status}</Badge>}
                  </div>
                  {linked?.department && <p className="text-xs text-gray-400">{linked.department}</p>}
                  {l.notes && <p className="text-xs text-gray-500 mt-1">{l.notes}</p>}
                </div>
                {canEdit && (
                  <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-600 shrink-0" onClick={() => deleteMut.mutate(l.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
