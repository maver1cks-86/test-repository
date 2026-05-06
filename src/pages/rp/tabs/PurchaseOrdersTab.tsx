import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldCheck, Trash2, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpPurchaseOrder } from "@/services/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  received: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const AUDIT_COLORS: Record<string, string> = {
  pending: "bg-orange-100 text-orange-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

interface POForm {
  vendor_name: string;
  item_description: string;
  quantity: string;
  amount: string;
  budget_head: string;
  order_date: string;
  received_date: string;
  status: string;
  notes: string;
}

const emptyForm = (): POForm => ({
  vendor_name: "", item_description: "", quantity: "", amount: "", budget_head: "", order_date: "", received_date: "", status: "pending", notes: "",
});

export default function PurchaseOrdersTab({ projectId, isPI }: { projectId: number; isPI: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const isAdmin = user?.role === "admin";
  const isAccounts = user?.role === "accounts";
  const canEdit = isAdmin || isPI;

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<POForm>(emptyForm());
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditTarget, setAuditTarget] = useState<RpPurchaseOrder | null>(null);
  const [auditNotes, setAuditNotes] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["rp-pos", projectId],
    queryFn: () => rpApi.getPOs(projectId),
    select: (r) => r.data,
  });

  const createMut = useMutation({
    mutationFn: (d: Partial<RpPurchaseOrder>) => rpApi.createPO(projectId, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-pos", projectId] }); setOpen(false); setForm(emptyForm()); toast({ title: "Purchase order added" }); },
    onError: () => toast({ title: "Failed to add PO", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => rpApi.deletePO(projectId, id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-pos", projectId] }); toast({ title: "PO deleted" }); },
    onError: () => toast({ title: "Failed to delete PO", variant: "destructive" }),
  });

  const auditMut = useMutation({
    mutationFn: ({ id, validated, notes }: { id: number; validated: boolean; notes: string }) =>
      rpApi.auditPO(projectId, id, { validated, notes }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-pos", projectId] }); setAuditOpen(false); setAuditTarget(null); setAuditNotes(""); toast({ title: "Audit entry saved" }); },
    onError: () => toast({ title: "Failed to save audit", variant: "destructive" }),
  });

  const handleSave = () => {
    createMut.mutate({
      ...form,
      amount: form.amount ? Number(form.amount) : undefined,
    });
  };

  const pos = data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">{pos.length} purchase order{pos.length !== 1 ? "s" : ""}</p>
        {canEdit && (
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm(emptyForm()); }}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-blue-700 hover:bg-blue-800"><Plus className="w-4 h-4 mr-1" /> Add PO</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Add Purchase Order</DialogTitle></DialogHeader>
              <div className="space-y-3 py-2">
                <div><Label>Item Description *</Label><Textarea value={form.item_description} onChange={(e) => setForm(f => ({ ...f, item_description: e.target.value }))} rows={2} className="mt-1" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Vendor Name</Label><Input value={form.vendor_name} onChange={(e) => setForm(f => ({ ...f, vendor_name: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Budget Head</Label><Input value={form.budget_head} onChange={(e) => setForm(f => ({ ...f, budget_head: e.target.value }))} className="mt-1" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Amount (₹)</Label><Input type="number" value={form.amount} onChange={(e) => setForm(f => ({ ...f, amount: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Quantity</Label><Input value={form.quantity} onChange={(e) => setForm(f => ({ ...f, quantity: e.target.value }))} className="mt-1" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Order Date</Label><Input type="date" value={form.order_date} onChange={(e) => setForm(f => ({ ...f, order_date: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Received Date</Label><Input type="date" value={form.received_date} onChange={(e) => setForm(f => ({ ...f, received_date: e.target.value }))} className="mt-1" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Status</Label>
                    <Select value={form.status} onValueChange={(v) => setForm(f => ({ ...f, status: v }))}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="received">Received</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} className="mt-1" /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={!form.item_description || createMut.isPending} className="bg-blue-700 hover:bg-blue-800">Add PO</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Audit Dialog */}
      <Dialog open={auditOpen} onOpenChange={(v) => { setAuditOpen(v); if (!v) { setAuditTarget(null); setAuditNotes(""); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Audit Purchase Order</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            {auditTarget && <p className="text-sm text-gray-600">{auditTarget.item_description}</p>}
            <div><Label>Notes / Remarks</Label><Textarea value={auditNotes} onChange={(e) => setAuditNotes(e.target.value)} rows={3} className="mt-1" /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAuditOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={auditMut.isPending} onClick={() => auditMut.mutate({ id: auditTarget!.id, validated: false, notes: auditNotes })}>Flag / Reject</Button>
            <Button className="bg-green-600 hover:bg-green-700" disabled={auditMut.isPending} onClick={() => auditMut.mutate({ id: auditTarget!.id, validated: true, notes: auditNotes })}>Approve</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}</div>
      ) : pos.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm flex flex-col items-center gap-2"><ReceiptText className="w-8 h-8 opacity-40" />No purchase orders yet.</p>
      ) : (
        <div className="rounded-xl border border-gray-100 overflow-hidden bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-2 text-left">Item / Vendor</th>
                <th className="px-4 py-2 text-left">Amount</th>
                <th className="px-4 py-2 text-left">Status</th>
                <th className="px-4 py-2 text-left">Audit</th>
                <th className="px-4 py-2 w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pos.map((po) => (
                <tr key={po.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800 line-clamp-1">{po.item_description}</p>
                    {po.vendor_name && <p className="text-xs text-gray-400">{po.vendor_name}</p>}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {po.amount != null ? `₹${po.amount.toLocaleString("en-IN")}` : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={`text-xs border-0 ${STATUS_COLORS[po.status ?? "pending"] ?? ""}`}>{po.status ?? "pending"}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {po.audit_status ? (
                      <Badge className={`text-xs border-0 ${AUDIT_COLORS[po.audit_status] ?? ""}`}>{po.audit_status}</Badge>
                    ) : po.audit_required ? (
                      <Badge className="text-xs border-0 bg-orange-100 text-orange-600">Required</Badge>
                    ) : (
                      <span className="text-gray-300 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      {(isAdmin || isAccounts) && (
                        <Button variant="ghost" size="sm" className="text-blue-500 hover:text-blue-700" onClick={() => { setAuditTarget(po); setAuditOpen(true); }}>
                          <ShieldCheck className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      {canEdit && (
                        <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-600" onClick={() => deleteMut.mutate(po.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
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
