import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Shield, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { rpApi } from "@/services/api";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ENTITY_COLORS: Record<string, string> = {
  fund: "bg-green-100 text-green-700",
  purchase_order: "bg-blue-100 text-blue-700",
  statement: "bg-purple-100 text-purple-700",
  review: "bg-indigo-100 text-indigo-700",
  other: "bg-gray-100 text-gray-600",
};

const ACTION_COLORS: Record<string, string> = {
  approved: "bg-green-50 text-green-600",
  rejected: "bg-red-50 text-red-600",
  flagged: "bg-orange-50 text-orange-600",
  validated: "bg-teal-50 text-teal-600",
};

export default function AuditLogTab({ projectId }: { projectId: number }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isAccounts = user?.role === "accounts";

  const [entityType, setEntityType] = useState("all");
  const [page, setPage] = useState(1);
  const limit = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["rp-audit", projectId, entityType, page],
    queryFn: () => rpApi.getAuditLog(projectId, {
      page,
      limit,
      ...(entityType !== "all" ? { entity_type: entityType } : {}),
    }),
    enabled: isAdmin || isAccounts,
  });

  const { data: summary } = useQuery({
    queryKey: ["rp-audit-summary", projectId],
    queryFn: () => rpApi.getAuditSummary(projectId),
    enabled: isAdmin || isAccounts,
  });

  if (!isAdmin && !isAccounts) {
    return (
      <div className="text-center py-12">
        <Shield className="w-10 h-10 mx-auto mb-3 text-gray-300" />
        <p className="text-gray-400 text-sm">Audit log is only visible to admins and accounts team.</p>
      </div>
    );
  }

  const entries = data?.data ?? [];
  const meta = data?.meta ?? { total: 0, page: 1, limit };
  const totalPages = Math.ceil(meta.total / meta.limit);
  const sum = summary?.data;

  return (
    <div className="space-y-4">
      {/* Summary chips */}
      {sum && (
        <div className="flex flex-wrap gap-3">
          {sum.pending_funds > 0 && (
            <div className="text-xs bg-orange-50 text-orange-700 border border-orange-200 rounded-lg px-3 py-1.5">
              {sum.pending_funds} fund{sum.pending_funds !== 1 ? "s" : ""} pending validation
            </div>
          )}
          {sum.flagged_purchase_orders > 0 && (
            <div className="text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg px-3 py-1.5">
              {sum.flagged_purchase_orders} PO{sum.flagged_purchase_orders !== 1 ? "s" : ""} flagged
            </div>
          )}
          {sum.flagged_statements > 0 && (
            <div className="text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg px-3 py-1.5">
              {sum.flagged_statements} statement{sum.flagged_statements !== 1 ? "s" : ""} flagged
            </div>
          )}
          {!sum.pending_funds && !sum.flagged_purchase_orders && !sum.flagged_statements && (
            <div className="text-xs bg-green-50 text-green-700 border border-green-200 rounded-lg px-3 py-1.5">
              All clear — no pending audit items
            </div>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3">
        <Select value={entityType} onValueChange={(v) => { setEntityType(v); setPage(1); }}>
          <SelectTrigger className="w-40 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Entities</SelectItem>
            <SelectItem value="fund">Funds</SelectItem>
            <SelectItem value="purchase_order">Purchase Orders</SelectItem>
            <SelectItem value="statement">Statements</SelectItem>
            <SelectItem value="review">Reviews</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-xs text-gray-400">{meta.total} entr{meta.total !== 1 ? "ies" : "y"}</span>
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
      ) : entries.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm flex flex-col items-center gap-2"><Shield className="w-8 h-8 opacity-40" />No audit entries yet.</p>
      ) : (
        <>
          <div className="rounded-xl border border-gray-100 overflow-hidden bg-white">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-2 text-left">Entity</th>
                  <th className="px-4 py-2 text-left">Action</th>
                  <th className="px-4 py-2 text-left">Notes</th>
                  <th className="px-4 py-2 text-left">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {entries.map((e) => (
                  <tr key={e.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Badge className={`text-xs border-0 ${ENTITY_COLORS[e.entity_type] ?? ENTITY_COLORS.other}`}>
                        {e.entity_type.replace(/_/g, " ")}
                      </Badge>
                      <span className="text-xs text-gray-400 ml-1">#{e.entity_id}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs border-0 ${ACTION_COLORS[e.action] ?? "bg-gray-50 text-gray-600"}`}>
                        {e.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 max-w-xs truncate">{e.notes}</td>
                    <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">
                      {e.created_at ? new Date(e.created_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-xs text-gray-500">Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
