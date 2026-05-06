import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import axiosInstance from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  GraduationCap,
  Users,
  BookOpen,
  RotateCcw,
  Eye,
  Pencil,
  Trash2,
  Plus,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MinusCircle,
} from "lucide-react";
import { FilterBar, FilterSearch, FilterSelect } from "@/components/ui/FilterBar";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { useToast } from "@/components/ui/use-toast";

interface Student {
  id: number;
  rollNo: string | null;
  studentName: string | null;
  section: string | null;
}

interface AcademicProject {
  id: number;
  batchKey: string;
  academicYear: string | null;
  branch: string | null;
  batchNo: number | null;
  projectTitle: string | null;
  guideName: string | null;
  projectDomain: string | null;
  btech: string | null;
  project_type: string | null;
  tech_stack: string[] | null;
  validation_status: string | null;
  students: Student[];
}

interface Stats {
  totalProjects: number;
  totalStudents: number;
  totalGuides: number;
  avgStudentsPerProject: number;
}

const VALIDATION_BADGE: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  "Runnable":           { icon: CheckCircle2, color: "#16A34A", bg: "#F0FDF4" },
  "Partially Runnable": { icon: AlertCircle,  color: "#D97706", bg: "#FFFBEB" },
  "Not Runnable":       { icon: XCircle,      color: "#DC2626", bg: "#FEF2F2" },
  "Not Attempted":      { icon: MinusCircle,  color: "#6B7280", bg: "#F9FAFB" },
};

function ValidationBadge({ status }: { status: string | null }) {
  const s = status ?? "Not Attempted";
  const b = VALIDATION_BADGE[s] ?? VALIDATION_BADGE["Not Attempted"];
  const Icon = b.icon;
  return (
    <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ backgroundColor: b.bg, color: b.color }}>
      <Icon size={10} /> {s}
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="rounded-xl border bg-card shadow-sm p-5 flex items-center gap-4">
      <div
        className="flex items-center justify-center rounded-lg shrink-0"
        style={{ width: 44, height: 44, backgroundColor: color + "20" }}
      >
        <Icon size={20} style={{ color }} />
      </div>
      <div>
        <p className="text-2xl font-bold" style={{ color: "#111827" }}>
          {value}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
      </div>
    </div>
  );
}

export default function AcademicProjects() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("admin");
  const isStudent = hasRole("student");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [year, setYear] = useState("");
  const [branch, setBranch] = useState("");
  const [domain, setDomain] = useState("");
  const [guide, setGuide] = useState("");
  const [validationStatus, setValidationStatus] = useState("");
  const [projectType, setProjectType] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AcademicProject | null>(null);

  const { data: statsData } = useQuery({
    queryKey: ["academic-projects-stats"],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: Stats }>(
        "/v1/academic-projects/stats"
      ),
    retry: false,
  });

  const { data: projectsData, isLoading } = useQuery({
    queryKey: ["academic-projects"],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: AcademicProject[] }>(
        "/v1/academic-projects"
      ),
    retry: false,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      axiosInstance.delete(`/v1/academic-projects/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic-projects"] });
      queryClient.invalidateQueries({ queryKey: ["academic-projects-stats"] });
      toast({ title: "Project deleted successfully" });
      setDeleteTarget(null);
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err?.message, variant: "destructive" });
      setDeleteTarget(null);
    },
  });

  const allProjects = useMemo<AcademicProject[]>(
    () => projectsData?.data ?? [],
    [projectsData]
  );
  const stats: Stats = statsData?.data ?? {
    totalProjects: 0,
    totalStudents: 0,
    totalGuides: 0,
    avgStudentsPerProject: 0,
  };

  const years = useMemo(
    () =>
      [...new Set(allProjects.map((p) => p.academicYear).filter((y): y is string => !!y))].sort(
        (a, b) => b.localeCompare(a)
      ),
    [allProjects]
  );

  const branches = useMemo(
    () =>
      [...new Set(allProjects.map((p) => p.branch).filter((b): b is string => !!b))].sort(),
    [allProjects]
  );

  const domains = useMemo(
    () =>
      [...new Set(allProjects.map((p) => p.projectDomain).filter((d): d is string => !!d))].sort(),
    [allProjects]
  );

  const filtered = useMemo(() => {
    let result = allProjects;
    if (year) result = result.filter((p) => p.academicYear === year);
    if (branch) result = result.filter((p) => p.branch === branch);
    if (domain) result = result.filter((p) => p.projectDomain === domain);
    if (validationStatus) result = result.filter((p) => (p.validation_status ?? "Not Attempted") === validationStatus);
    if (projectType) result = result.filter((p) => p.project_type === projectType);
    if (guide.trim()) {
      const g = guide.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.guideName?.toLowerCase().includes(g) ||
          p.projectTitle?.toLowerCase().includes(g) ||
          p.projectDomain?.toLowerCase().includes(g) ||
          p.tech_stack?.some((t) => t.toLowerCase().includes(g))
      );
    }
    return result;
  }, [allProjects, year, branch, domain, guide, validationStatus, projectType]);

  const reset = () => {
    setYear("");
    setBranch("");
    setDomain("");
    setGuide("");
    setValidationStatus("");
    setProjectType("");
  };

  const hasFilters = year !== "" || branch !== "" || domain !== "" || guide.trim() !== "" || validationStatus !== "" || projectType !== "";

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
            <GraduationCap className="h-7 w-7 text-white/90" />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-wide">Academic Projects</h1>
              <p className="text-white/75 mt-0.5 text-sm">
                B.Tech Major Project Management
              </p>
            </div>
          </div>
          {(isAdmin || isStudent) && (
            <Button
              asChild
              size="sm"
              className="bg-white text-blue-700 hover:bg-blue-50 font-semibold gap-1.5 shrink-0"
            >
              <Link to="/academic-projects/add">
                <Plus className="h-4 w-4" /> Add Project
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard
          icon={BookOpen}
          label="Total Projects"
          value={stats.totalProjects}
          color="#2563EB"
        />
        <StatCard
          icon={Users}
          label="Total Students"
          value={stats.totalStudents}
          color="#16A34A"
        />
        <StatCard
          icon={GraduationCap}
          label="Total Guides"
          value={stats.totalGuides}
          color="#9333EA"
        />
      </div>

      {/* Filter Bar */}
      <FilterBar>
        <FilterSearch
          value={guide}
          onChange={setGuide}
          placeholder="Search by title, domain, guide or tech…"
        />
        <FilterSelect
          value={year}
          onChange={setYear}
          placeholder="All Years"
          options={years.map((y) => ({ label: y, value: y }))}
          minWidth={130}
        />
        <FilterSelect
          value={branch}
          onChange={setBranch}
          placeholder="All Branches"
          options={branches.map((b) => ({ label: b, value: b }))}
          minWidth={130}
        />
        <FilterSelect
          value={domain}
          onChange={setDomain}
          placeholder="All Domains"
          options={domains.map((d) => ({ label: d, value: d }))}
          minWidth={140}
        />
        <FilterSelect
          value={validationStatus}
          onChange={setValidationStatus}
          placeholder="All Statuses"
          options={["Not Attempted", "Runnable", "Partially Runnable", "Not Runnable"].map((s) => ({ label: s, value: s }))}
          minWidth={150}
        />
        <FilterSelect
          value={projectType}
          onChange={setProjectType}
          placeholder="All Types"
          options={["Research", "Application", "Prototype"].map((t) => ({ label: t, value: t }))}
          minWidth={130}
        />
        {hasFilters && (
          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 self-center"
            onClick={reset}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </FilterBar>

      {/* Projects */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b bg-muted/30">
          <span className="text-sm font-semibold">
            Projects ({filtered.length})
          </span>
        </div>

        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 p-5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-52 rounded-2xl animate-pulse bg-muted/40" />
            ))}
          </div>
        )}

        {!isLoading && filtered.length === 0 && (
          <div className="py-16 text-center text-muted-foreground text-sm">
            No projects found
          </div>
        )}

        {!isLoading && filtered.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 p-5">
            {filtered.map((project) => (
              <div
                key={project.batchKey}
                className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-3 shadow-sm transition-shadow hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                role="button"
                tabIndex={0}
                aria-label={`Open academic project ${project.projectTitle ?? project.batchKey}`}
                onClick={() => navigate(`/academic-project/${project.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/academic-project/${project.id}`);
                  }
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-sm line-clamp-2 leading-snug text-foreground">
                    {project.projectTitle ?? "—"}
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-foreground font-medium border border-border shrink-0">
                    Batch {project.batchNo ?? "—"}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <p><span className="font-medium text-foreground">Academic Year:</span> {project.academicYear ?? "—"}</p>
                  <p><span className="font-medium text-foreground">Branch:</span> {project.branch ?? "—"}</p>
                  <p><span className="font-medium text-foreground">Domain:</span> {project.projectDomain ?? "—"}</p>
                  <p><span className="font-medium text-foreground">Guide:</span> {project.guideName ?? "—"}</p>
                  <p><span className="font-medium text-foreground">Students:</span> {project.students.length}</p>
                  {project.project_type && (
                    <p><span className="font-medium text-foreground">Type:</span> {project.project_type}</p>
                  )}
                  {project.tech_stack && project.tech_stack.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {project.tech_stack.slice(0, 3).map((t) => (
                        <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">{t}</span>
                      ))}
                      {project.tech_stack.length > 3 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">+{project.tech_stack.length - 3}</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-1">
                  <ValidationBadge status={project.validation_status} />
                </div>

                <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/60">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={(e) => { e.stopPropagation(); navigate(`/academic-project/${project.id}`); }}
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
                        onClick={(e) => { e.stopPropagation(); navigate(`/academic-project/${project.id}/edit`); }}
                        className="h-7 gap-1 text-xs"
                      >
                        <Pencil size={12} /> Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={(e) => { e.stopPropagation(); setDeleteTarget(project); }}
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

      {/* Delete Confirm Dialog */}
      {deleteTarget !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-red-100">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Delete Academic Project</h3>
                <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">
                  "{deleteTarget.projectTitle}"
                </p>
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              This will permanently delete the project and all associated student records. This action cannot be undone.
            </p>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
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
