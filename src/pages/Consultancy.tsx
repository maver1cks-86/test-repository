import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { consultancyApi, ConsultancyRecord } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FilterBar, FilterSearch, FilterSelect } from "@/components/ui/FilterBar";
import { PageWrapper } from "@/components/ui/PageWrapper";
import {
  Banknote, FolderKanban, Activity, Building2, User,
  Plus, Pencil, Trash2, ChevronLeft, ChevronRight, Eye,
} from "lucide-react";

// ─── Status Badge ─────────────────────────────────────────────────────────────



function StatusBadge({ status }: { status?: string | null }) {
  const key = (status || "").toLowerCase();
  const styles: Record<string, string> = {
    active:    "bg-emerald-100 text-emerald-700 border-emerald-200",
    completed: "bg-blue-100 text-blue-700 border-blue-200",
    pending:   "bg-amber-100 text-amber-700 border-amber-200",
  };
  return (
    <Badge variant="outline" className={`capitalize font-semibold ${styles[key] || "bg-gray-100 text-gray-700 border-gray-200"}`}>
      {status || "—"}
    </Badge>
  );
}

// ─── Horizontal Bar Metric ────────────────────────────────────────────────────

function HBar({
  label,
  value,
  maxValue,
  color,
  suffix = "",
}: {
  label: string;
  value: number;
  maxValue: number;
  color: string;
  suffix?: string;
}) {
  const pct = maxValue > 0 ? Math.min(100, (value / maxValue) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm w-44 shrink-0" style={{ color: "#6B7280" }}>
        {label}
      </span>
      <div className="flex-1 h-4 rounded-full overflow-hidden" style={{ backgroundColor: "#F3F4F6" }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-sm font-semibold w-16 text-right" style={{ color: "#111827" }}>
        {suffix ? `₹${value.toFixed(1)}L` : value}
      </span>
    </div>
  );
}

// ─── Metrics Section ──────────────────────────────────────────────────────────

function MetricsSection() {
  const { data: metricsResp, isLoading } = useQuery({
    queryKey: ["consultancy-metrics"],
    queryFn: () => consultancyApi.getMetrics(),
  });

  const m = metricsResp?.data;

  const kpis = [
    { label: "Total Projects",    value: m?.totalProjects ?? 0,    icon: FolderKanban, color: "#2563EB", bg: "#DBEAFE", isAmount: false },
    { label: "Estimated (Lakhs)", value: m?.totalEstimated ?? 0,   icon: Banknote,     color: "#7C3AED", bg: "#EDE9FE", isAmount: true },
    { label: "Received (Lakhs)",  value: m?.totalReceived ?? 0,    icon: Banknote,     color: "#10B981", bg: "#D1FAE5", isAmount: true },
    { label: "Active Projects",   value: m?.activeProjects ?? 0,   icon: Activity,     color: "#16A34A", bg: "#DCFCE7", isAmount: false },
  ];

  const maxVal = Math.max(
    m?.totalProjects ?? 0,
    m?.totalEstimated ?? 0,
    m?.totalReceived ?? 0,
    m?.activeProjects ?? 0,
    1
  );

  return (
    <div
      className="rounded-2xl p-6"
      style={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}
    >
      <h2 className="font-bold text-base mb-5" style={{ color: "#111827" }}>
        Consultancy Metrics
      </h2>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="flex items-center gap-3 rounded-xl p-4"
            style={{ backgroundColor: k.bg }}
          >
            <k.icon size={22} style={{ color: k.color }} />
            <div>
              <p className="text-xl font-bold leading-tight" style={{ color: "#111827" }}>
                {k.isAmount ? `₹${Number(k.value).toFixed(1)}L` : k.value}
              </p>
              <p className="text-xs" style={{ color: "#6B7280" }}>{k.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Horizontal bars */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-4 rounded-full animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <HBar label="Total Projects"       value={m?.totalProjects ?? 0}   maxValue={maxVal} color="#3B82F6" />
          <HBar label="Estimated (Lakhs)"    value={m?.totalEstimated ?? 0}  maxValue={maxVal} color="#8B5CF6" suffix="L" />
          <HBar label="Received (Lakhs)"     value={m?.totalReceived ?? 0}   maxValue={maxVal} color="#10B981" suffix="L" />
          <HBar label="Active Projects"      value={m?.activeProjects ?? 0}  maxValue={maxVal} color="#16A34A" />
          <HBar label="Completed Projects"   value={m?.completedProjects ?? 0} maxValue={maxVal} color="#2563EB" />
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;

export default function Consultancy() {
  const qc = useQueryClient();
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const isAdmin = hasRole("admin");

  const [search, setSearch]     = useState("");
  const [deptFilter, setDept]   = useState("");
  const [statusFilter, setStat] = useState("");
  const [page, setPage]         = useState(1);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: listResp, isLoading } = useQuery({
    queryKey: ["consultancy-list", search, deptFilter, statusFilter, page],
    queryFn: () =>
      consultancyApi.getAll({ search, department: deptFilter, status: statusFilter, page, limit: PAGE_SIZE }),
  });

  const records = listResp?.data ?? [];
  const total   = listResp?.pagination.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Derive unique departments from loaded data for the filter dropdown
  const { data: allResp } = useQuery({
    queryKey: ["consultancy-all"],
    queryFn: () => consultancyApi.getAll({ limit: 500 }),
  });
  const departments = useMemo(() => {
    const s = new Set<string>();
    (allResp?.data ?? []).forEach((r) => { if (r.department) s.add(r.department); });
    return [...s].sort();
  }, [allResp]);

  const invalidate = useCallback(() => {
    qc.invalidateQueries({ queryKey: ["consultancy-list"] });
    qc.invalidateQueries({ queryKey: ["consultancy-metrics"] });
    qc.invalidateQueries({ queryKey: ["consultancy-all"] });
  }, [qc]);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => consultancyApi.delete(id),
    onSuccess: (_, deletedId) => {
      // Optimistically remove the item so the list updates immediately
      qc.setQueriesData<any>({ queryKey: ["consultancy-list"] }, (prev: any) => {
        if (!prev?.data) return prev;
        return { ...prev, data: prev.data.filter((r: any) => r.id !== deletedId) };
      });
      invalidate();
      setDeleteId(null);
    },
  });

  return (
    <PageWrapper>
      {/* Header */}
      <div
        className="rounded-xl px-6 py-5 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 60%, #3B82F6 100%)" }}
      >
        <div
          className="absolute -right-8 -top-8 rounded-full opacity-10"
          style={{ width: 160, height: 160, backgroundColor: "white" }}
        />
        <div className="relative flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Building2 className="h-7 w-7 text-white/90" />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-wide">Consultancy Works</h1>
              <p className="text-white/75 mt-0.5 text-sm">
                Ongoing and Completed Consultancy Projects
              </p>
            </div>
          </div>
          {isAdmin && (
            <Button
              asChild
              size="sm"
              className="bg-white text-blue-700 hover:bg-blue-50 font-semibold gap-1.5 shrink-0"
            >
              <Link to="/consultancy-project/add">
                <Plus className="h-4 w-4" /> Add New Consultancy
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Metrics */}
      <MetricsSection />

      {/* Filters */}
      <FilterBar>
        <FilterSearch
          value={search}
          onChange={(v) => { setSearch(v.trim()); setPage(1); }}
          placeholder="Search by title, PI or department…"
        />
        <FilterSelect
          value={deptFilter}
          onChange={(v) => { setDept(v); setPage(1); }}
          placeholder="All Departments"
          options={departments.map((d) => ({ label: d, value: d }))}
          minWidth={150}
        />
        <FilterSelect
          value={statusFilter}
          onChange={(v) => { setStat(v); setPage(1); }}
          placeholder="All Status"
          options={[
            { label: "Active", value: "active" },
            { label: "Completed", value: "completed" },
            { label: "Pending", value: "pending" },
          ]}
          minWidth={120}
        />
      </FilterBar>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {isLoading &&
          [...Array(6)].map((_, i) => (
            <div
              key={i}
              className="rounded-2xl h-52 animate-pulse"
              style={{ backgroundColor: "#E5E7EB" }}
            />
          ))}
        {!isLoading && records.length === 0 && (
          <div className="col-span-full text-center py-16" style={{ color: "#6B7280" }}>
            No consultancy records found.
          </div>
        )}
        {!isLoading &&
          records.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-3 shadow-sm transition-shadow hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/consultancy-project/${r.id}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigate(`/consultancy-project/${r.id}`);
                }
              }}
            >
              {/* Title + Status */}
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-sm line-clamp-2 leading-snug flex-1 text-foreground">
                  {r.project_title}
                </h3>
                <StatusBadge status={r.status} />
              </div>

              {/* Details */}
              <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
                {r.principal_investigator && (
                  <p><span className="font-medium text-foreground">PI:</span> {r.principal_investigator}</p>
                )}
                {r.department && (
                  <p><span className="font-medium text-foreground">Branch:</span> {r.department}</p>
                )}
                {r.estimated_amount_lakhs != null && (
                  <p>
                    <span className="font-medium text-foreground">Estimated:</span> ₹{Number(r.estimated_amount_lakhs).toFixed(2)} L
                  </p>
                )}
                {r.received_amount_lakhs != null && (
                  <p>
                    <span className="font-medium text-foreground">Received:</span> ₹{Number(r.received_amount_lakhs).toFixed(2)} L
                  </p>
                )}
                {r.remarks && (
                  <p className="line-clamp-2 italic">{r.remarks}</p>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/60">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={(e) => { e.stopPropagation(); navigate(`/consultancy-project/${r.id}`); }}
                  className="h-7 gap-1 text-xs"
                >
                  <Eye size={12} /> View Details
                </Button>
                {isAdmin && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={(e) => { e.stopPropagation(); navigate(`/consultancy-project/${r.id}/edit`); }}
                      className="h-7 gap-1 text-xs"
                    >
                      <Pencil size={12} /> Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={(e) => { e.stopPropagation(); setDeleteId(r.id); }}
                      className="h-7 gap-1 text-xs"
                    >
                      <Trash2 size={12} /> Delete
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <span className="text-sm" style={{ color: "#6B7280" }}>
          {total} record{total !== 1 ? "s" : ""}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="p-2 rounded-lg border disabled:opacity-40"
            style={{ border: "1px solid #E5E7EB" }}
          >
            <ChevronLeft size={14} />
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((p) => Math.abs(p - page) <= 2)
            .map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className="w-8 h-8 rounded-lg text-sm font-medium"
                style={{
                  backgroundColor: page === p ? "#2563EB" : "#FFFFFF",
                  color: page === p ? "#FFFFFF" : "#374151",
                  border: "1px solid #E5E7EB",
                }}
              >
                {p}
              </button>
            ))}
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="p-2 rounded-lg border disabled:opacity-40"
            style={{ border: "1px solid #E5E7EB" }}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Delete Confirm */}
      {isAdmin && deleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgba(0,0,0,0.4)" }}>
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="rounded-full p-2" style={{ backgroundColor: "#FEE2E2" }}>
                <Trash2 size={20} style={{ color: "#EF4444" }} />
              </div>
              <div>
                <p className="font-semibold" style={{ color: "#111827" }}>Delete Record</p>
                <p className="text-sm" style={{ color: "#6B7280" }}>This action cannot be undone.</p>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeleteId(null)}
                className="px-4 py-2 rounded-lg text-sm border"
                style={{ border: "1px solid #E5E7EB", color: "#374151" }}
              >
                Cancel
              </button>
              <button
                onClick={() => deleteMutation.mutate(deleteId)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white"
                style={{ backgroundColor: "#EF4444" }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
}
