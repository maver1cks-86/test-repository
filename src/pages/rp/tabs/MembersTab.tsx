import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, UserCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpMember } from "@/services/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ROLE_COLORS: Record<string, string> = {
  PI: "bg-blue-100 text-blue-700",
  "Co-PI": "bg-indigo-100 text-indigo-700",
  "Research Scholar": "bg-green-100 text-green-700",
  Consultant: "bg-purple-100 text-purple-700",
  Other: "bg-gray-100 text-gray-700",
};

const ROLES = ["PI", "Co-PI", "Research Scholar", "Consultant", "Other"];

interface MemberFormState {
  name: string;
  designation: string;
  email: string;
  phone: string;
  role: string;
  is_current: boolean;
  from_date: string;
  to_date: string;
}

const emptyForm = (): MemberFormState => ({
  name: "", designation: "", email: "", phone: "", role: "Co-PI", is_current: true, from_date: "", to_date: "",
});

export default function MembersTab({ projectId, isPI }: { projectId: number; isPI: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const canEdit = user?.role === "admin" || isPI;

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RpMember | null>(null);
  const [form, setForm] = useState<MemberFormState>(emptyForm());

  const { data, isLoading } = useQuery({
    queryKey: ["rp-members", projectId],
    queryFn: () => rpApi.getMembers(projectId),
    select: (r) => r.data,
  });

  const addMut = useMutation({
    mutationFn: (d: Partial<RpMember>) => rpApi.addMember(projectId, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-members", projectId] }); setOpen(false); setForm(emptyForm()); toast({ title: "Member added" }); },
    onError: () => toast({ title: "Failed to add member", variant: "destructive" }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, d }: { id: number; d: Partial<RpMember> }) => rpApi.updateMember(projectId, id, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-members", projectId] }); setOpen(false); setEditing(null); setForm(emptyForm()); toast({ title: "Member updated" }); },
    onError: () => toast({ title: "Failed to update member", variant: "destructive" }),
  });

  const removeMut = useMutation({
    mutationFn: (id: number) => rpApi.removeMember(projectId, id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-members", projectId] }); toast({ title: "Member removed" }); },
    onError: () => toast({ title: "Failed to remove member", variant: "destructive" }),
  });

  const openEdit = (m: RpMember) => {
    setEditing(m);
    setForm({ name: m.name, designation: m.designation ?? "", email: m.email ?? "", phone: m.phone ?? "", role: m.role, is_current: m.is_current, from_date: m.from_date ? m.from_date.split("T")[0] : "", to_date: m.to_date ? m.to_date.split("T")[0] : "" });
    setOpen(true);
  };

  const handleSave = () => {
    if (editing) updateMut.mutate({ id: editing.id, d: form });
    else addMut.mutate(form);
  };

  const members = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">{members.length} member{members.length !== 1 ? "s" : ""}</p>
        {canEdit && (
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); setForm(emptyForm()); } }}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-blue-700 hover:bg-blue-800"><Plus className="w-4 h-4 mr-1" /> Add Member</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editing ? "Edit Member" : "Add Member"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 py-2">
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Designation</Label><Input value={form.designation} onChange={(e) => setForm(f => ({ ...f, designation: e.target.value }))} className="mt-1" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm(f => ({ ...f, phone: e.target.value }))} className="mt-1" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Role</Label>
                    <Select value={form.role} onValueChange={(v) => setForm(f => ({ ...f, role: v }))}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-2 pt-6">
                    <input type="checkbox" checked={form.is_current} onChange={(e) => setForm(f => ({ ...f, is_current: e.target.checked }))} className="w-4 h-4" />
                    <Label>Currently Active</Label>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>From Date</Label><Input type="date" value={form.from_date} onChange={(e) => setForm(f => ({ ...f, from_date: e.target.value }))} className="mt-1" /></div>
                  <div><Label>To Date</Label><Input type="date" value={form.to_date} onChange={(e) => setForm(f => ({ ...f, to_date: e.target.value }))} className="mt-1" /></div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={!form.name || addMut.isPending || updateMut.isPending} className="bg-blue-700 hover:bg-blue-800">
                  {editing ? "Save Changes" : "Add Member"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}</div>
      ) : members.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm">No members added yet.</p>
      ) : (
        <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 bg-white overflow-hidden">
          {members.map((m) => (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3">
              <UserCircle className="w-8 h-8 text-gray-300 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-gray-800">{m.name}</span>
                  <Badge className={`text-xs ${ROLE_COLORS[m.role] ?? ROLE_COLORS.Other} border-0`}>{m.role}</Badge>
                  {!m.is_current && <Badge variant="outline" className="text-xs text-gray-400">Inactive</Badge>}
                </div>
                {m.designation && <p className="text-xs text-gray-500">{m.designation}</p>}
                {m.email && <p className="text-xs text-gray-400">{m.email}</p>}
              </div>
              {canEdit && (
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(m)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-600" onClick={() => removeMut.mutate(m.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
