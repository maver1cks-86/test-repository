import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldCheck, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpStatement } from "@/services/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  submitted: "bg-yellow-100 text-yellow-700",
  accepted: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

interface StmtForm {
  statement_type: string;
  tranche_number: string;
  period_from: string;
  period_to: string;
  total_expenditure: string;
  submitted_date: string;
  status: string;
  remarks: string;
}

const emptyForm = (): StmtForm => ({
  statement_type: "UC", tranche_number: "", period_from: "", period_to: "",
  total_expenditure: "", submitted_date: "", status: "draft", remarks: "",
});

export default function StatementsTab({ projectId, isPI }: { projectId: number; isPI: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const isAdmin = user?.role === "admin";
  const isAccounts = user?.role === "accounts";
  const canEdit = isAdmin || isPI;

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<StmtForm>(emptyForm());
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditTarget, setAuditTarget] = useState<RpStatement | null>(null);
  const [auditNotes, setAuditNotes] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["rp-statements", projectId],
    queryFn: () => rpApi.getStatements(projectId),
    select: (r) => r.data,
  });

  const createMut = useMutation({
    mutationFn: (d: Partial<RpStatement>) => rpApi.createStatement(projectId, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-statements", projectId] }); setOpen(false); setForm(emptyForm()); toast({ title: "Statement added" }); },
    onError: () => toast({ title: "Failed to add statement", variant: "destructive" }),
  });

  const auditMut = useMutation({
    mutationFn: ({ id, validated, notes }: { id: number; validated: boolean; notes: string }) =>
      rpApi.auditStatement(projectId, id, { validated, notes }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-statements", projectId] }); setAuditOpen(false); setAuditTarget(null); setAuditNotes(""); toast({ title: "Audit saved" }); },
    onError: () => toast({ title: "Failed to save audit", variant: "destructive" }),
  });

  const handleSave = () => {
    createMut.mutate({
      ...form,
      tranche_number: form.tranche_number ? Number(form.tranche_number) : undefined,
      total_expenditure: form.total_expenditure ? Number(form.total_expenditure) : undefined,
    });
  };

  const statements = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">{statements.length} statement{statements.length !== 1 ? "s" : ""}</p>
        {canEdit && (
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm(emptyForm()); }}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-blue-700 hover:bg-blue-800"><Plus className="w-4 h-4 mr-1" /> Add Statement</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Add Statement</DialogTitle></DialogHeader>
              <div className="space-y-3 py-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Statement Type</Label>
                    <Select value={form.statement_type} onValueChange={(v) => setForm(f => ({ ...f, statement_type: v }))}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UC">UC (Utilization Certificate)</SelectItem>
                        <SelectItem value="SE">SE (Statement of Expenditure)</SelectItem>
                        <SelectItem value="Annual">Annual Report</SelectItem>
                        <SelectItem value="Final">Final Report</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>Tranche Number</Label><Input type="number" value={form.tranche_number} onChange={(e) => setForm(f => ({ ...f, tranche_number: e.target.value }))} className="mt-1" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Period From</Label><Input type="date" value={form.period_from} onChange={(e) => setForm(f => ({ ...f, period_from: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Period To</Label><Input type="date" value={form.period_to} onChange={(e) => setForm(f => ({ ...f, period_to: e.target.value }))} className="mt-1" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Total Expenditure (₹)</Label><Input type="number" value={form.total_expenditure} onChange={(e) => setForm(f => ({ ...f, total_expenditure: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Submitted Date</Label><Input type="date" value={form.submitted_date} onChange={(e) => setForm(f => ({ ...f, submitted_date: e.target.value }))} className="mt-1" /></div>
                </div>
                <div>
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm(f => ({ ...f, status: v }))}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="submitted">Submitted</SelectItem>
                      <SelectItem value="accepted">Accepted</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Remarks</Label><Textarea value={form.remarks} onChange={(e) => setForm(f => ({ ...f, remarks: e.target.value }))} rows={2} className="mt-1" /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={createMut.isPending} className="bg-blue-700 hover:bg-blue-800">Add Statement</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Audit Dialog */}
      <Dialog open={auditOpen} onOpenChange={(v) => { setAuditOpen(v); if (!v) { setAuditTarget(null); setAuditNotes(""); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Audit Statement</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            {auditTarget && <p className="text-sm text-gray-600">{auditTarget.statement_type} {auditTarget.tranche_number ? `— Tranche ${auditTarget.tranche_number}` : ""}</p>}
            <div><Label>Notes / Remarks</Label><Textarea value={auditNotes} onChange={(e) => setAuditNotes(e.target.value)} rows={3} className="mt-1" /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAuditOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={auditMut.isPending} onClick={() => auditMut.mutate({ id: auditTarget!.id, validated: false, notes: auditNotes })}>Flag</Button>
            <Button className="bg-green-600 hover:bg-green-700" disabled={auditMut.isPending} onClick={() => auditMut.mutate({ id: auditTarget!.id, validated: true, notes: auditNotes })}>Approve</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
      ) : statements.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm flex flex-col items-center gap-2"><FileText className="w-8 h-8 opacity-40" />No statements yet.</p>
      ) : (
        <div className="rounded-xl border border-gray-100 overflow-hidden bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-2 text-left">Type</th>
                <th className="px-4 py-2 text-left">Period</th>
                <th className="px-4 py-2 text-left">Expenditure</th>
                <th className="px-4 py-2 text-left">Status</th>
                <th className="px-4 py-2 w-16"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {statements.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <span className="font-medium text-gray-800">{s.statement_type}</span>
                    {s.tranche_number && <span className="text-xs text-gray-400 ml-1">T{s.tranche_number}</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    {s.period_from ? new Date(s.period_from).toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : "—"}
                    {" → "}
                    {s.period_to ? new Date(s.period_to).toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {s.total_expenditure != null ? `₹${s.total_expenditure.toLocaleString("en-IN")}` : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={`text-xs border-0 ${STATUS_COLORS[s.status ?? "draft"] ?? ""}`}>{s.status ?? "draft"}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {(isAdmin || isAccounts) && (
                      <Button variant="ghost" size="sm" className="text-blue-500 hover:text-blue-700" onClick={() => { setAuditTarget(s); setAuditOpen(true); }}>
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
