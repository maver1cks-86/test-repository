import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { iprApi, IPRRecord } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { FilterBar, FilterSearch, FilterSelect } from "@/components/ui/FilterBar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import {
  ShieldCheck, Plus, Eye, Pencil, Trash2, RotateCcw,
  TrendingUp, BookMarked, CheckCircle2, FileSearch, ChevronLeft, ChevronRight,
} from "lucide-react";

// ─── Constants ────────────────────────────────────────────────────────────────

const BRANCHES = ["CSE", "ECE", "EEE", "ME", "IT", "CE", "H&S"];
const STATUSES = ["Filed", "In Review", "Published", "Granted", "Approved"];
const ACADEMIC_YEARS = [
  "2024-25", "2023-24", "2022-23", "2021-22", "2020-21", "2019-20",
];
const PAGE_SIZE = 10;

// ─── Status Badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status?: string | null }) {
  const s = (status ?? "").toLowerCase().trim();
  let key: string;
  // Normalize compound DB status strings to canonical display values
  if (s.includes('grant') || s === 'approved') {
    key = 'granted';
  } else if (s.includes('publish') || s.includes('hearing')) {
    key = 'published';
  } else if (
    s.includes('file') || s.includes('review') || s.includes('await') ||
    s.includes('examin') || s === 'pending'
  ) {
    key = 'filed';
  } else if (s.includes('reject')) {
    key = 'rejected';
  } else {
    key = s;
  }

  const map: Record<string, { bg: string; text: string; label: string }> = {
    filed:     { bg: "#FEF3C7", text: "#D97706", label: "Filed/Review" },
    published: { bg: "#DBEAFE", text: "#2563EB", label: "Published" },
    granted:   { bg: "#DCFCE7", text: "#16A34A", label: "Granted" },
    rejected:  { bg: "#FEE2E2", text: "#DC2626", label: "Rejected" },
  };
  const style = map[key] ?? { bg: "#F3F4F6", text: "#6B7280", label: status || "—" };
  return (
    <span
      className="text-xs px-2.5 py-1 rounded-full font-semibold capitalize"
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {style.label}
    </span>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  color,
  bg,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color: string;
  bg: string;
}) {
  return (
    <div
      className="flex items-center gap-4 p-4 rounded-xl border"
      style={{ backgroundColor: bg, borderColor: `${color}33` }}
    >
      <div
        className="flex items-center justify-center rounded-lg w-11 h-11 shrink-0"
        style={{ backgroundColor: `${color}22` }}
      >
        <Icon size={20} style={{ color }} />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900 leading-tight">{value}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function IPRPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("admin");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);

  // Fetch IPR list
  const { data: listResp, isLoading } = useQuery({
    queryKey: ["ipr-list", search, branch, academicYear, status, page],
    queryFn: () =>
      iprApi.getAll({
        search: search || undefined,
        branch: branch || undefined,
        academic_year: academicYear || undefined,
        status: status || undefined,
        page,
        limit: PAGE_SIZE,
      }),
  });

  // Fetch stats
  const { data: statsResp } = useQuery({
    queryKey: ["ipr-stats"],
    queryFn: () => iprApi.getStats(),
  });

  const records: IPRRecord[] = listResp?.data ?? [];
  const pagination = listResp?.pagination;
  const totalPages = pagination?.totalPages ?? 1;
  const stats = statsResp?.data ?? { total: 0, filed: 0, published: 0, granted: 0, rejected: 0 };

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => iprApi.delete(id),
    onSuccess: (_, deletedId) => {
      // Optimistically remove the item so the list updates immediately
      queryClient.setQueriesData<any>({ queryKey: ["ipr-list"] }, (prev: any) => {
        if (!prev?.data) return prev;
        const updated = { ...prev, data: prev.data.filter((r: any) => r.id !== deletedId) };
        if (updated.pagination) updated.pagination = { ...updated.pagination, total: Math.max(0, (updated.pagination.total ?? 1) - 1) };
        return updated;
      });
      queryClient.invalidateQueries({ queryKey: ["ipr-list"] });
      queryClient.invalidateQueries({ queryKey: ["ipr-stats"] });
      toast({ title: "IPR deleted successfully" });
      setDeleteTargetId(null);
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err?.message, variant: "destructive" });
      setDeleteTargetId(null);
    },
  });

  const hasFilters = search !== "" || branch !== "" || academicYear !== "" || status !== "";

  const reset = () => {
    setSearch("");
    setBranch("");
    setAcademicYear("");
    setStatus("");
    setPage(1);
  };

  const handlePageChange = (newPage: number) => {
    setPage(Math.max(1, Math.min(newPage, totalPages)));
  };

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
            <ShieldCheck className="h-7 w-7 text-white/90" />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-wide">IPR Repository</h1>
              <p className="text-white/75 mt-0.5 text-sm">
                Manage patents, trademarks, and copyrights
              </p>
            </div>
          </div>
          {isAdmin && (
            <Button
              asChild
              size="sm"
              className="bg-white text-blue-700 hover:bg-blue-50 font-semibold gap-1.5 shrink-0"
            >
              <Link to="/ipr/add">
                <Plus className="h-4 w-4" /> Add New IPR
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={TrendingUp}    label="Total Patents"  value={stats.total}     color="#2563EB" bg="#EFF6FF" />
        <StatCard icon={CheckCircle2}  label="Granted"        value={stats.granted}   color="#16A34A" bg="#F0FDF4" />
        <StatCard icon={BookMarked}    label="Published"      value={stats.published} color="#2563EB" bg="#EFF6FF" />
        <StatCard icon={FileSearch}    label="Filed/Review"   value={stats.filed}     color="#D97706" bg="#FFFBEB" />
      </div>

      {/* Filters */}
      <FilterBar>
        <FilterSearch
          value={search}
          onChange={(v) => { setSearch(v.trim()); setPage(1); }}
          placeholder="Search title or inventors..."
        />
        <FilterSelect
          value={branch}
          onChange={(v) => { setBranch(v); setPage(1); }}
          placeholder="All Branches"
          options={BRANCHES.map((b) => ({ label: b, value: b }))}
          minWidth={150}
        />
        <FilterSelect
          value={academicYear}
          onChange={(v) => { setAcademicYear(v); setPage(1); }}
          placeholder="All Years"
          options={ACADEMIC_YEARS.map((y) => ({ label: y, value: y }))}
          minWidth={140}
        />
        <FilterSelect
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          placeholder="All Status"
          options={STATUSES.map((s) => ({ label: s, value: s }))}
          minWidth={130}
        />
        {hasFilters && (
          <Button variant="outline" size="sm" className="h-9 gap-1.5 self-center" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </FilterBar>

      {/* Records */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b bg-muted/30 flex items-center justify-between">
          <span className="text-sm font-semibold">IPR Records ({pagination?.total ?? 0})</span>
        </div>

        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 p-5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-52 rounded-2xl animate-pulse bg-muted/40" />
            ))}
          </div>
        )}

        {!isLoading && records.length === 0 && (
          <div className="py-16 text-center text-muted-foreground text-sm flex flex-col items-center gap-2">
            <ShieldCheck className="h-10 w-10 text-muted-foreground/30" />
            No IPR records found
          </div>
        )}

        {!isLoading && records.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 p-5">
            {records.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-3 shadow-sm transition-shadow hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                role="button"
                tabIndex={0}
                aria-label={`Open IPR record ${r.title_of_invention || r.id}`}
                onClick={() => navigate(`/ipr/${r.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/ipr/${r.id}`);
                  }
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-sm line-clamp-2 leading-snug flex-1 text-foreground">
                    {r.title_of_invention || "—"}
                  </h3>
                  <StatusBadge status={r.status} />
                </div>

                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <p><span className="font-medium text-foreground">Branch:</span> {r.branch || "—"}</p>
                  <p><span className="font-medium text-foreground">Inventors:</span> {r.inventors || "—"}</p>
                  <p><span className="font-medium text-foreground">Filing Date:</span> {r.filing_date || "—"}</p>
                  <p><span className="font-medium text-foreground">IPR File No:</span> {r.ipr_file_number || "—"}</p>
                  {isAdmin && (
                    <p><span className="font-medium text-foreground">Academic Year:</span> {r.academic_year || "—"}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/60">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={(e) => { e.stopPropagation(); navigate(`/ipr/${r.id}`); }}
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
                        onClick={(e) => { e.stopPropagation(); navigate(`/ipr/${r.id}/edit`); }}
                        className="h-7 gap-1 text-xs"
                      >
                        <Pencil size={12} /> Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={(e) => { e.stopPropagation(); setDeleteTargetId(r.id); }}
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
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            disabled={page <= 1}
            onClick={() => handlePageChange(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
            .reduce<(number | "...")[]>((acc, p, idx, arr) => {
              if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("...");
              acc.push(p);
              return acc;
            }, [])
            .map((p, idx) =>
              p === "..." ? (
                <span key={`ellipsis-${idx}`} className="text-xs text-muted-foreground px-1">
                  …
                </span>
              ) : (
                <Button
                  key={p}
                  variant={p === page ? "default" : "outline"}
                  size="sm"
                  className="h-8 w-8 p-0 text-xs"
                  onClick={() => handlePageChange(p as number)}
                >
                  {p}
                </Button>
              )
            )}

          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            disabled={page >= totalPages}
            onClick={() => handlePageChange(page + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Delete Confirm Dialog */}
      {deleteTargetId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-red-100">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Delete IPR Record</h3>
                <p className="text-sm text-gray-500">This action cannot be undone.</p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteTargetId(null)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => deleteMutation.mutate(deleteTargetId)}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
}
