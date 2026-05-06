import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldCheck, IndianRupee } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpFundReceived } from "@/services/api";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";

interface FundForm {
  amount_lakhs: string;
  received_date: string;
  tranche_number: string;
  payment_reference: string;
  notes: string;
}

const emptyForm = (): FundForm => ({
  amount_lakhs: "", received_date: "", tranche_number: "", payment_reference: "", notes: "",
});

export default function FundsTab({ projectId, isPI }: { projectId: number; isPI: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const isAdmin = user?.role === "admin";
  const isAccounts = user?.role === "accounts";
  const canEdit = isAdmin || isPI;

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FundForm>(emptyForm());
  const [validateOpen, setValidateOpen] = useState(false);
  const [validateTarget, setValidateTarget] = useState<RpFundReceived | null>(null);
  const [validationNotes, setValidationNotes] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["rp-funds", projectId],
    queryFn: () => rpApi.getFunds(projectId),
    select: (r) => r.data,
  });

  const createMut = useMutation({
    mutationFn: (d: Partial<RpFundReceived>) => rpApi.createFund(projectId, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-funds", projectId] }); setOpen(false); setForm(emptyForm()); toast({ title: "Fund entry recorded" }); },
    onError: () => toast({ title: "Failed to record fund", variant: "destructive" }),
  });

  const validateMut = useMutation({
    mutationFn: ({ id, validated, notes }: { id: number; validated: boolean; notes: string }) =>
      rpApi.validateFund(projectId, id, { validated, notes }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rp-funds", projectId] }); setValidateOpen(false); setValidateTarget(null); setValidationNotes(""); toast({ title: "Fund validated" }); },
    onError: () => toast({ title: "Failed to validate fund", variant: "destructive" }),
  });

  const handleSave = () => {
    createMut.mutate({
      amount_lakhs: form.amount_lakhs ? Number(form.amount_lakhs) : undefined,
      received_date: form.received_date,
      tranche_number: form.tranche_number ? Number(form.tranche_number) : undefined,
      payment_reference: form.payment_reference || undefined,
      notes: form.notes || undefined,
    });
  };

  const funds = data ?? [];
  const totalReceived = funds.reduce((sum, f) => sum + (f.amount_lakhs ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div>
          <p className="text-sm text-gray-500">{funds.length} tranche{funds.length !== 1 ? "s" : ""}</p>
          {totalReceived > 0 && (
            <p className="text-xs text-blue-700 font-semibold">Total received: ₹{totalReceived.toFixed(2)}L</p>
          )}
        </div>
        {canEdit && (
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm(emptyForm()); }}>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-blue-700 hover:bg-blue-800"><Plus className="w-4 h-4 mr-1" /> Record Fund</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Record Fund Received</DialogTitle></DialogHeader>
              <div className="space-y-3 py-2">
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Amount (Lakhs ₹) *</Label><Input type="number" step="0.01" value={form.amount_lakhs} onChange={(e) => setForm(f => ({ ...f, amount_lakhs: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Received Date *</Label><Input type="date" value={form.received_date} onChange={(e) => setForm(f => ({ ...f, received_date: e.target.value }))} className="mt-1" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Tranche Number</Label><Input type="number" value={form.tranche_number} onChange={(e) => setForm(f => ({ ...f, tranche_number: e.target.value }))} className="mt-1" placeholder="e.g. 1" /></div>
                  <div><Label>Payment Reference</Label><Input value={form.payment_reference} onChange={(e) => setForm(f => ({ ...f, payment_reference: e.target.value }))} className="mt-1" /></div>
                </div>
                <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} className="mt-1" /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={!form.amount_lakhs || !form.received_date || createMut.isPending} className="bg-blue-700 hover:bg-blue-800">Record</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Validate Dialog */}
      <Dialog open={validateOpen} onOpenChange={(v) => { setValidateOpen(v); if (!v) { setValidateTarget(null); setValidationNotes(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Validate Fund Receipt</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            {validateTarget && (
              <p className="text-sm text-gray-600">₹{validateTarget.amount_lakhs}L on {new Date(validateTarget.received_date).toLocaleDateString("en-IN")}</p>
            )}
            <div><Label>Validation Notes</Label><Textarea value={validationNotes} onChange={(e) => setValidationNotes(e.target.value)} rows={2} className="mt-1" /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setValidateOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={validateMut.isPending} onClick={() => validateMut.mutate({ id: validateTarget!.id, validated: false, notes: validationNotes })}>Flag</Button>
            <Button className="bg-green-600 hover:bg-green-700" disabled={validateMut.isPending} onClick={() => validateMut.mutate({ id: validateTarget!.id, validated: true, notes: validationNotes })}>Validate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
      ) : funds.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm flex flex-col items-center gap-2"><IndianRupee className="w-8 h-8 opacity-40" />No fund receipts recorded.</p>
      ) : (
        <div className="rounded-xl border border-gray-100 overflow-hidden bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-2 text-left">Tranche</th>
                <th className="px-4 py-2 text-left">Amount</th>
                <th className="px-4 py-2 text-left">Received</th>
                <th className="px-4 py-2 text-left">Status</th>
                <th className="px-4 py-2 w-16"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {funds.map((f) => (
                <tr key={f.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    {f.tranche_number ? `Tranche ${f.tranche_number}` : "—"}
                    {f.payment_reference && <p className="text-xs text-gray-400">{f.payment_reference}</p>}
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-800">
                    ₹{f.amount_lakhs?.toFixed(2) ?? "—"}L
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(f.received_date).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3">
                    {f.validated_at ? (
                      <Badge className="text-xs border-0 bg-green-100 text-green-700">Validated</Badge>
                    ) : f.audit_required ? (
                      <Badge className="text-xs border-0 bg-orange-100 text-orange-600">Pending Validation</Badge>
                    ) : (
                      <Badge className="text-xs border-0 bg-gray-100 text-gray-500">No Audit</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {(isAdmin || isAccounts) && (
                      <Button variant="ghost" size="sm" className="text-blue-500 hover:text-blue-700" onClick={() => { setValidateTarget(f); setValidateOpen(true); }}>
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
