import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance, { projectsApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Plus, FolderKanban, ChevronLeft, ChevronRight, TrendingUp, Activity, CheckCircle, DollarSign, Pencil, Trash2, Building2, Eye } from "lucide-react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { FilterBar, FilterSearch, FilterSelect } from "@/components/ui/FilterBar";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";

interface Project {
  id: number;
  title: string;
  department?: string;
  fundingAgency?: string;
  amountLakhs?: number;
  sanctionDate?: string;
  startDate?: string;
  duration?: string;
  principalInvestigator?: string;
  status?: string;
}

interface ApiResponse {
  success: boolean;
  data: Project[];
  meta: { page: number; limit: number; total: number };
}

const DEPARTMENTS = ["CSE", "ECE", "EEE", "ME", "IT", "CE", "H&S"];
const STATUSES = ["ongoing", "completed", "upcoming"];
const FUNDING_AGENCIES = ["AICTE", "DST", "DRDO", "UGC", "SERB", "MSME"];
const YEARS = Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - i));
const BUDGETS = [
  { label: "> 10 Lakhs", value: "10" },
  { label: "> 50 Lakhs", value: "50" },
  { label: "> 1 Crore (100L)", value: "100" },
];

function StatsRow() {
  const { data: statsResp, isLoading } = useQuery({
    queryKey: ["project-stats"],
    queryFn: () => projectsApi.getProjectStats(),
    staleTime: 60_000,
  });

  const stats = statsResp?.data;

  const chips = [
    { label: "Total Projects",   value: stats?.total ?? 0,      icon: TrendingUp,   color: "#2563EB", bg: "#EFF6FF" },
    { label: "Active Projects",  value: stats?.ongoing ?? 0,    icon: Activity,     color: "#16A34A", bg: "#F0FDF4" },
    { label: "Completed",        value: stats?.completed ?? 0,  icon: CheckCircle,  color: "#7C3AED", bg: "#F5F3FF" },
    { label: "Total Funding (L)", value: stats?.totalFunding != null ? `₹${Number(stats.totalFunding).toLocaleString()} L` : "—", icon: DollarSign, color: "#EA580C", bg: "#FFF7ED" },
    { label: "Total Departments", value: stats?.totalDepartments ?? 0, icon: Building2, color: "#0891B2", bg: "#ECFEFF" },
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
        <div
          key={c.label}
          className="flex items-center gap-3 rounded-xl p-4"
          style={{ backgroundColor: c.bg }}
        >
          <div
            className="flex items-center justify-center rounded-lg w-10 h-10 shrink-0"
            style={{ backgroundColor: `${c.color}22` }}
          >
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

function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, { bg: string; text: string; label: string }> = {
    ONGOING: { bg: "#DCFCE7", text: "#16A34A", label: "Ongoing" },
    ongoing: { bg: "#DCFCE7", text: "#16A34A", label: "Ongoing" },
    COMPLETED: { bg: "#F3F4F6", text: "#6B7280", label: "Completed" },
    completed: { bg: "#F3F4F6", text: "#6B7280", label: "Completed" },
    upcoming: { bg: "#FEF3C7", text: "#F59E0B", label: "Upcoming" },
  };
  const style = map[status ?? ""] ?? { bg: "#F3F4F6", text: "#6B7280", label: status ?? "Unknown" };
  return (
    <span
      className="text-xs px-2.5 py-1 rounded-full font-medium"
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {style.label}
    </span>
  );
}

function ProjectCard({ project, isAdmin, onDelete }: { project: Project; isAdmin?: boolean; onDelete?: (p: Project) => void }) {
  const navigate = useNavigate();
  return (
    <div
      className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-3 shadow-sm transition-shadow hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      onClick={() => navigate(`/research-project/${project.id}`)}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-sm line-clamp-2 leading-snug text-foreground">
          {project.title}
        </h3>
        <StatusBadge status={project.status} />
      </div>
      <div className="space-y-1.5 text-xs text-muted-foreground">
        {project.department && (
          <p><span className="font-medium text-foreground">Branch:</span> {project.department}</p>
        )}
        {project.fundingAgency && (
          <p><span className="font-medium text-foreground">Agency:</span> {project.fundingAgency}</p>
        )}
        {project.amountLakhs != null && (
          <p><span className="font-medium text-foreground">Budget:</span> ₹{Number(project.amountLakhs).toLocaleString()} L</p>
        )}
        {(project.sanctionDate || project.startDate) && (
          <p>
            <span className="font-medium text-foreground">Sanctioned:</span>{" "}
            {new Date((project.sanctionDate || project.startDate) as string).getFullYear()}
          </p>
        )}
        {project.principalInvestigator && (
          <p><span className="font-medium text-foreground">PI:</span> {project.principalInvestigator}</p>
        )}
      </div>
      <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/60">
        <Button
          asChild
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <Link to={`/research-project/${project.id}`}>
            <Eye size={12} /> View Details
          </Link>
        </Button>
        {isAdmin && (
          <>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-7 gap-1 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <Link to={`/research-project/${project.id}/edit`}>
                <Pencil size={12} /> Edit
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              className="h-7 gap-1 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                onDelete?.(project);
              }}
            >
              <Trash2 size={12} /> Delete
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.04, duration: 0.3 } }),
};

export default function Projects() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [department, setDepartment] = useState(searchParams.get("department") ?? "");
  const [status, setStatus] = useState(searchParams.get("status") ?? "");
  const [funding, setFunding] = useState(searchParams.get("funding") ?? "");
  const [year, setYear] = useState(searchParams.get("year") ?? "");
  const [minBudget, setMinBudget] = useState(searchParams.get("minBudget") ?? "");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const LIMIT = 12;
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  const handleSearchChange = (value: string) => {
    const trimmed = value.trim();
    setSearch(trimmed);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => setDebouncedSearch(trimmed), 500);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (trimmed) next.set("q", trimmed); else next.delete("q");
    setSearchParams(next, { replace: true });
  };

  const handleFilter = (key: string, value: string) => {
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next, { replace: true });

    if (key === "department") setDepartment(value);
    else if (key === "status") setStatus(value);
    else if (key === "funding") setFunding(value);
    else if (key === "year") setYear(value);
    else if (key === "minBudget") setMinBudget(value);
  };

  const params = new URLSearchParams({
    page: String(page),
    limit: String(LIMIT),
    sortBy: "createdAt",
    sortOrder: "desc",
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(department && { department }),
    ...(status && { status }),
    ...(funding && { agency: funding }),
    ...(year && { year }),
    ...(minBudget && { minBudget }),
  });

  const { data, isLoading } = useQuery<ApiResponse>({
    queryKey: ["projects", params.toString()],
    queryFn: () => axiosInstance.get(`/v1/projects?${params.toString()}`),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => projectsApi.deleteProject(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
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
  const totalPages = data?.meta ? Math.ceil(data.meta.total / LIMIT) : 0;

    return (
    <>
    <PageWrapper className="space-y-6">
      <div
        className="rounded-xl px-6 py-5 text-white relative overflow-hidden mb-6"
        style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 60%, #3B82F6 100%)" }}
      >
        <div
          className="absolute -right-8 -top-8 rounded-full opacity-10"
          style={{ width: 160, height: 160, backgroundColor: "white" }}
        />
        <div className="relative flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <FolderKanban className="h-7 w-7 text-white/90" />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-wide">Research Projects</h1>
              <p className="text-white/75 mt-0.5 text-sm">
                {total} project{total !== 1 ? "s" : ""} found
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

      {/* Summary Stats */}
      <StatsRow />

      {/* Filter Bar */}
      <FilterBar>
        <FilterSearch
          value={search}
          onChange={handleSearchChange}
          placeholder="Search projects..."
        />
        <FilterSelect
          value={status}
          onChange={(v) => handleFilter("status", v)}
          placeholder="All Status"
          options={STATUSES.map((s) => ({ label: s.charAt(0).toUpperCase() + s.slice(1), value: s }))}
          minWidth={130}
        />
        <FilterSelect
          value={department}
          onChange={(v) => handleFilter("department", v)}
          placeholder="All Depts"
          options={DEPARTMENTS.map((d) => ({ label: d, value: d }))}
          minWidth={130}
        />
        <FilterSelect
          value={funding}
          onChange={(v) => handleFilter("funding", v)}
          placeholder="All Funding"
          options={FUNDING_AGENCIES.map((f) => ({ label: f, value: f }))}
          minWidth={130}
        />
        <FilterSelect
          value={year}
          onChange={(v) => handleFilter("year", v)}
          placeholder="All Years"
          options={YEARS.map((y) => ({ label: y, value: y }))}
          minWidth={110}
        />
        <FilterSelect
          value={minBudget}
          onChange={(v) => handleFilter("minBudget", v)}
          placeholder="Any Budget"
          options={BUDGETS.map((b) => ({ label: b.label, value: b.value }))}
          minWidth={140}
        />
      </FilterBar>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="rounded-xl h-48 animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-16">
          <FolderKanban size={48} className="mx-auto mb-4" style={{ color: "#E5E7EB" }} />
          <p className="font-medium" style={{ color: "#6B7280" }}>No projects found</p>
          <p className="text-sm mt-1" style={{ color: "#9CA3AF" }}>Try adjusting your filters</p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={params.toString()}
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

      {/* Pagination */}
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
            const pageWindow = 2;
            const start = Math.max(1, Math.min(page - pageWindow, totalPages - pageWindow * 2));
            const end = Math.min(totalPages, start + pageWindow * 2);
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
                <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">"{deleteTarget.title}"</p>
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
