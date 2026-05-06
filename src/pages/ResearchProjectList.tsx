import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, FolderOpen, ChevronLeft, ChevronRight,
  TrendingUp, Activity, CheckCircle, DollarSign,
  Pencil, Trash2, GitBranch, Shield, Eye
} from "lucide-react";
import { researchProjectApi, ResearchProjectRecord } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { FilterBar, FilterSearch, FilterSelect } from "@/components/ui/FilterBar";
import { useToast } from "@/components/ui/use-toast";

const STATUSES = ["ongoing", "completed", "upcoming"];
const ACADEMIC_YEARS = ["2024-25", "2023-24", "2022-23", "2021-22", "2020-21", "2019-20"];

const PAGE_SIZE = 12;

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.04, duration: 0.3 } }),
};

function formatLakhs(value?: number | null) {
  const lakhs = Number(value ?? 0);
  if (!Number.isFinite(lakhs)) return "₹0 Lakhs";
  return `₹${Number(lakhs.toFixed(2)).toLocaleString()} Lakhs`;
}

function StatusBadge({ status }: { status?: string | null }) {
  const s = status?.toLowerCase() || "unknown";
  const styles: Record<string, string> = {
    ongoing: "bg-emerald-100 text-emerald-700 border-emerald-200",
    completed: "bg-blue-100 text-blue-700 border-blue-200",
    upcoming: "bg-amber-100 text-amber-700 border-amber-200",
  };
  return (
    <Badge variant="outline" className={`capitalize font-semibold ${styles[s] || "bg-gray-100 text-gray-700 border-gray-200"}`}>
      {s}
    </Badge>
  );
}

function StatsRow() {
  const { data: resp, isLoading } = useQuery({
    queryKey: ["research-project-stats"],
    queryFn: () => researchProjectApi.getStats(),
    staleTime: 60_000,
  });
  const stats = resp?.data;
  const chips = [
    { label: "Total Projects",   value: stats?.total ?? 0,      icon: TrendingUp,  color: "#2563EB", bg: "#EFF6FF" },
    { label: "Active",           value: stats?.ongoing ?? 0,    icon: Activity,    color: "#16A34A", bg: "#F0FDF4" },
    { label: "Completed",        value: stats?.completed ?? 0,  icon: CheckCircle, color: "#7C3AED", bg: "#F5F3FF" },
    { label: "Total Funding", value: stats?.totalFunding != null ? formatLakhs(stats.totalFunding) : "—", icon: DollarSign, color: "#EA580C", bg: "#FFF7ED" },
    { label: "Branches",         value: stats?.uniqueBranches ?? 0, icon: GitBranch, color: "#0891B2", bg: "#ECFEFF" },
  ];
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-20 rounded-xl animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
      {chips.map((c) => (
        <div key={c.label} className="flex items-center gap-3 rounded-xl p-4" style={{ backgroundColor: c.bg }}>
          <div className="flex items-center justify-center rounded-lg w-10 h-10 shrink-0" style={{ backgroundColor: `${c.color}22` }}>
            <c.icon size={18} style={{ color: c.color }} />
          </div>
          <div>
            <p className="text-lg font-bold text-gray-900 leading-tight">{c.value}</p>
            <p className="text-xs text-gray-500">{c.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function ProjectCard({
  project,
  isAdmin,
  onDelete,
}: {
  project: ResearchProjectRecord;
  isAdmin?: boolean;
  onDelete?: (p: ResearchProjectRecord) => void;
}) {
  const navigate = useNavigate();
  return (
    <div
      className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-3 shadow-sm transition-shadow hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/research-project/${project.id}`)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigate(`/research-project/${project.id}`);
        }
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-sm line-clamp-2 leading-snug flex-1 text-foreground">
          {project.project_title}
        </h3>
        <StatusBadge status={project.status} />
      </div>
      <div className="space-y-1.5 text-xs text-muted-foreground">
        {project.branch && (
          <p><span className="font-medium text-foreground">Branch:</span> {project.branch}</p>
        )}
        {project.funding_agency && (
          <p><span className="font-medium text-foreground">Agency:</span> {project.funding_agency}</p>
        )}
        {project.sanctioned_amount_lakhs != null && (
          <p>
            <span className="font-medium text-foreground">Budget:</span> ₹{Number(project.sanctioned_amount_lakhs).toLocaleString()} L
          </p>
        )}
        {project.academic_year && (
          <p><span className="font-medium text-foreground">Year:</span> {project.academic_year}</p>
        )}
        {project.principal_investigator && (
          <p><span className="font-medium text-foreground">PI:</span> {project.principal_investigator}</p>
        )}
      </div>
                <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/60">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={(e) => { e.stopPropagation(); navigate(`/research-project/${project.id}`); }}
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
                        onClick={(e) => { e.stopPropagation(); navigate(`/research-project/${project.id}/edit`); }}
                        className="h-7 gap-1 text-xs"
                      >
                        <Pencil size={12} /> Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={(e) => { e.stopPropagation(); onDelete?.(project); }}
                        className="h-7 gap-1 text-xs"
                      >
                        <Trash2 size={12} /> Delete
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          }

export default function ResearchProjectList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [branch, setBranch] = useState(searchParams.get("branch") ?? "");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [academicYear, setAcademicYear] = useState(searchParams.get("academic_year") ?? "");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<ResearchProjectRecord | null>(null);

  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Load distinct non-empty branches from the database
  const { data: branchesResp } = useQuery({
    queryKey: ["research-project-branches"],
    queryFn: () => researchProjectApi.getBranches(),
    staleTime: 5 * 60_000,
  });
  const branchOptions = branchesResp?.data ?? [];

  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => { if (debounceTimer.current) clearTimeout(debounceTimer.current); };
  }, []);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    const trimmed = value.trim();
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set("q", trimmed); else next.delete("q");
      setSearchParams(next, { replace: true });
    }, 500);
  };

  const handleFilter = (key: string, value: string) => {
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next, { replace: true });
    if (key === "branch") setBranch(value);
    else if (key === "status") setStatus(value);
    else if (key === "academic_year") setAcademicYear(value);
  };

  const { data, isLoading } = useQuery({
    queryKey: ["research-projects", page, debouncedSearch, branch, status, academicYear],
    queryFn: () =>
      researchProjectApi.getAll({
        page,
        limit: PAGE_SIZE,
        ...(debouncedSearch && { search: debouncedSearch }),
        ...(branch && { branch }),
        ...(status && { status }),
        ...(academicYear && { academic_year: academicYear }),
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => researchProjectApi.delete(id),
    onSuccess: (_, id) => {
      queryClient.setQueryData<typeof data>(
        ["research-projects", page, debouncedSearch, branch, status, academicYear],
        (prev) =>
          prev
            ? { ...prev, data: prev.data.filter((p) => p.id !== id), meta: { ...prev.meta, total: prev.meta.total - 1 } }
            : prev
      );
      queryClient.invalidateQueries({ queryKey: ["research-projects"] });
      queryClient.invalidateQueries({ queryKey: ["research-project-stats"] });
      toast({ title: "Project deleted successfully" });
      setDeleteTarget(null);
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err?.message, variant: "destructive" });
      setDeleteTarget(null);
    },
  });

  const projects = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const totalPages = data?.meta ? Math.ceil(data.meta.total / PAGE_SIZE) : 0;

  return (
    <>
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
              <FolderOpen className="h-7 w-7 text-white/90" />
              <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-wide">Research Projects</h1>
                <p className="text-white/75 mt-0.5 text-sm">
                  Funded, Ongoing and Completed Research Works
                </p>
              </div>
            </div>
            {hasRole("admin") && (
              <Button
                asChild
                size="sm"
                className="bg-white text-blue-700 hover:bg-blue-50 font-semibold gap-1.5 shrink-0"
              >
                <Link to="/research-project/add">
                  <Plus className="h-4 w-4" /> Add Project
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Admin Module */}
        {hasRole("admin") && (
          <div
            className="rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: "#F0F9FF", border: "1px solid #BAE6FD" }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: "#DBEAFE" }}
              >
                <Shield size={15} style={{ color: "#2563EB" }} />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: "#1E40AF" }}>Admin Panel</p>
                <p className="text-xs" style={{ color: "#60A5FA" }}>
                  Full CRUD access — create, edit, and delete projects
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/research-project/add"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white no-underline transition-opacity hover:opacity-90"
                style={{ backgroundColor: "#2563EB" }}
              >
                <Plus size={13} /> Add New Project
              </Link>
            </div>
          </div>
        )}

        <StatsRow />

        <FilterBar>
          <FilterSearch
            value={search}
            onChange={handleSearchChange}
            placeholder="Search title, PI, co-PI, agency, status, branch..."
          />
          <FilterSelect
            value={status}
            onChange={(v) => handleFilter("status", v)}
            placeholder="All Status"
            options={STATUSES.map((s) => ({ label: s.charAt(0).toUpperCase() + s.slice(1), value: s }))}
            minWidth={130}
          />
          <FilterSelect
            value={branch}
            onChange={(v) => handleFilter("branch", v)}
            placeholder="All Branches"
            options={branchOptions.map((b) => ({ label: b, value: b }))}
            minWidth={130}
          />
          <FilterSelect
            value={academicYear}
            onChange={(v) => handleFilter("academic_year", v)}
            placeholder="All Years"
            options={ACADEMIC_YEARS.map((y) => ({ label: y, value: y }))}
            minWidth={120}
          />
        </FilterBar>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="rounded-xl h-48 animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-16">
            <FolderOpen size={48} className="mx-auto mb-4" style={{ color: "#E5E7EB" }} />
            <p className="font-medium" style={{ color: "#6B7280" }}>No projects found</p>
            <p className="text-sm mt-1" style={{ color: "#9CA3AF" }}>Try adjusting your filters</p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${page}-${debouncedSearch}-${branch}-${status}-${academicYear}`}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {projects.map((p, i) => (
                <motion.div key={p.id} custom={i} variants={cardVariants} initial="hidden" animate="visible">
                  <ProjectCard project={p} isAdmin={hasRole("admin")} onDelete={setDeleteTarget} />
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-2 rounded-lg border disabled:opacity-40"
              style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF" }}
            >
              <ChevronLeft size={16} />
            </button>
            {(() => {
              const pw = 2;
              const start = Math.max(1, Math.min(page - pw, totalPages - pw * 2));
              const end = Math.min(totalPages, start + pw * 2);
              return Array.from({ length: end - start + 1 }, (_, i) => start + i).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className="w-9 h-9 rounded-lg text-sm font-medium"
                  style={{
                    backgroundColor: page === p ? "#2563EB" : "#FFFFFF",
                    color: page === p ? "#FFFFFF" : "#374151",
                    border: "1px solid #E5E7EB",
                  }}
                >
                  {p}
                </button>
              ));
            })()}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-2 rounded-lg border disabled:opacity-40"
              style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF" }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </PageWrapper>

      {deleteTarget !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setDeleteTarget(null)} />
          <div className="relative bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Delete Project</h3>
                <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">"{deleteTarget.project_title}"</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-5">
              This will permanently delete the project. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                className="px-4 py-2 text-sm rounded-lg border hover:bg-gray-50 transition font-medium"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition font-medium"
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
