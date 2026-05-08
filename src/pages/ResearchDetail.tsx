/* import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/services/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import {
  ArrowLeft,
  ExternalLink,
  BookOpen,
  FolderKanban,
  DollarSign,
  Info,
  Pencil,
  Trash2,
  Clock,
  CalendarDays,
} from "lucide-react";
import { useState } from "react";
import { shouldShowField } from "@/lib/fieldVisibility";

// ─── Status Badge ─────────────────────────────────────────────────────────────
const statusStyle: Record<string, { bg: string; text: string }> = {
  ongoing: { bg: "#DCFCE7", text: "#16A34A" },
  completed: { bg: "#F3F4F6", text: "#6B7280" },
  upcoming: { bg: "#FEF3C7", text: "#F59E0B" },
};

function StatusBadge({ status }: { status?: string }) {
  const s = statusStyle[status ?? ""] ?? { bg: "#F3F4F6", text: "#6B7280" };
  return (
    <span
      className="px-3 py-1 rounded-full text-sm font-medium capitalize"
      style={{ backgroundColor: s.bg, color: s.text }}
    >
      {status ?? "Unknown"}
    </span>
  );
}

// ─── Metadata Card ────────────────────────────────────────────────────────────
function MetaCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Icon size={16} style={{ color: "#2563EB" }} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">{children}</CardContent>
    </Card>
  );
}

function MetaRow({
  label,
  value,
  showWhenEmpty = false,
}: {
  label: string;
  value?: string | number | null;
  showWhenEmpty?: boolean;
}) {
  if (!shouldShowField(value, showWhenEmpty)) return null;
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 border-b last:border-0" style={{ borderColor: "#F3F4F6" }}>
      <span className="text-xs shrink-0" style={{ color: "#9CA3AF" }}>{label}</span>
      <span className="text-sm font-medium text-right" style={{ color: "#111827" }}>{value}</span>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function computeEndDate(startDate: string | null, duration: string | null): Date | null {
  if (!startDate || !duration) return null;
  const start = new Date(startDate);
  if (isNaN(start.getTime())) return null;
  let totalMonths = 0;
  const yearsMatch = duration.match(/(\d+)\s*year/i);
  const monthsMatch = duration.match(/(\d+)\s*month/i);
  if (yearsMatch) totalMonths += parseInt(yearsMatch[1], 10) * 12;
  if (monthsMatch) totalMonths += parseInt(monthsMatch[1], 10);
  if (totalMonths === 0) {
    const numMatch = duration.match(/^(\d+)/);
    if (numMatch) totalMonths = parseInt(numMatch[1], 10);
  }
  if (totalMonths === 0) return null;
  const end = new Date(start);
  end.setMonth(end.getMonth() + totalMonths);
  return end;
}

function formatDateIN(dateOrStr: Date | string | null | undefined): string | null {
  if (!dateOrStr) return null;
  const d = typeof dateOrStr === "string" ? new Date(dateOrStr) : dateOrStr;
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
}

// ─── Publication Detail ───────────────────────────────────────────────────────
function PublicationDetailView({ id }: { id: string }) {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const isAdmin = hasRole("admin");
  const { data: resp, isLoading } = useQuery({
    queryKey: ["research-pub", id],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: any }>(`/v1/research/${id}`),
    enabled: !!id,
  });

  if (isLoading) return <LoadingState />;
  const pub = resp?.data;
  if (!pub) return <NotFoundState type="publication" />;

  const indexingList: string[] = Array.isArray(pub.indexing)
    ? pub.indexing
    : pub.indexing
    ? [pub.indexing]
    : [];
  const pubTypeMap: Record<string, string> = {
    journal: 'Journal',
    conference: 'Conference',
    bookchapter: 'Book Chapter',
  };
  const typeLabel = pubTypeMap[pub.publicationType] ?? pub.publicationType ?? 'Publication';

  return (
    <div className="space-y-6 max-w-4xl">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1 text-sm cursor-pointer border-0 bg-transparent p-0 hover:opacity-70 transition-opacity"
        style={{ color: "#6B7280" }}
      >
        <ArrowLeft size={15} /> Back
      </button>

      {/* Hero */}
      <div
        className="rounded-xl p-6"
        style={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
      >
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <BookOpen size={18} style={{ color: "#2563EB" }} />
          <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ backgroundColor: "#DBEAFE", color: "#2563EB" }}>
            {typeLabel}
          </span>
          {pub.year && <Badge variant="outline">{pub.year}</Badge>}
          {pub.scope && (
            <Badge variant="secondary" className="capitalize">{pub.scope}</Badge>
          )}
        </div>
        <h1 className="text-2xl font-bold leading-tight" style={{ color: "#111827" }}>
          {pub.title}
        </h1>
        {indexingList.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {indexingList.map((tag: string) => (
              <Badge key={tag} variant="secondary">{tag}</Badge>
            ))}
          </div>
        )}
      </div>

      {/* Metadata Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Basic Info */}
        {(isAdmin || pub.facultyName || pub.authors || pub.year || pub.scope) && (
          <MetaCard title="Basic Information" icon={Info}>
            <MetaRow label="Faculty" value={pub.facultyName} showWhenEmpty={isAdmin} />
            <MetaRow label="Authors" value={pub.authors} showWhenEmpty={isAdmin} />
            <MetaRow label="Year" value={pub.year} showWhenEmpty={isAdmin} />
            <MetaRow label="Type" value={typeLabel} showWhenEmpty={isAdmin} />
            <MetaRow label="Scope" value={pub.scope} showWhenEmpty={isAdmin} />
          </MetaCard>
        )}

        {/* Indexing Info */}
        {(isAdmin || pub.journal || pub.publisher || indexingList.length > 0 || pub.doi) && (
          <MetaCard title="Indexing & Publication" icon={BookOpen}>
            <MetaRow label="Journal / Conference" value={pub.journal} showWhenEmpty={isAdmin} />
            <MetaRow label="Publisher" value={pub.publisher} showWhenEmpty={isAdmin} />
            <MetaRow label="Indexing" value={indexingList.join(', ') || null} showWhenEmpty={isAdmin} />
            {pub.doi && (
              <div className="flex items-start justify-between gap-4 py-1.5 border-b last:border-0" style={{ borderColor: "#F3F4F6" }}>
                <span className="text-xs shrink-0" style={{ color: "#9CA3AF" }}>DOI</span>
                <a
                  href={`https://doi.org/${pub.doi}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-right flex items-center gap-1 hover:underline"
                  style={{ color: "#2563EB" }}
                >
                  <ExternalLink size={12} /> {pub.doi}
                </a>
              </div>
            )}
          </MetaCard>
        )}
      </div>
    </div>
  );
}

// ─── Project Detail ───────────────────────────────────────────────────────────
function ProjectDetailView({ id }: { id: string }) {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const isAdmin = hasRole("admin");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: resp, isLoading } = useQuery({
    queryKey: ["research-proj", id],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: any }>(`/v1/projects/${id}`),
    enabled: !!id,
  });

  const deleteMutation = useMutation({
    mutationFn: () => axiosInstance.delete<unknown, { success: boolean }>(`/v1/projects/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["research-proj"] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast({ title: "Project deleted", description: "The project was deleted successfully." });
      navigate("/research");
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
      setShowDeleteDialog(false);
    },
  });

  if (isLoading) return <LoadingState />;
  const project = resp?.data;
  if (!project) return <NotFoundState type="project" />;

  const isOngoing = project.status?.toLowerCase() === "ongoing";
  const endDate = computeEndDate(project.startDate, project.duration);
  const hasInvestigators = project.principalInvestigator || project.coPrincipalInvestigator || project.department;
  const hasFinancial = project.fundingAgency || project.sanctionedAmount != null || project.duration;
  const hasTimeline = project.startDate || project.duration;

  return (
    <div className="space-y-6 max-w-4xl">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1 text-sm cursor-pointer border-0 bg-transparent p-0 hover:opacity-70 transition-opacity"
        style={{ color: "#6B7280" }}
      >
        <ArrowLeft size={15} /> Back
      </button>

      {/* Hero */}
      <div
        className="rounded-xl p-6"
        style={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
      >
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <FolderKanban size={18} style={{ color: "#16A34A" }} />
              <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ backgroundColor: "#DCFCE7", color: "#16A34A" }}>
                Research Project
              </span>
              <StatusBadge status={project.status} />
              {project.department && (
                <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: "#F3F4F6", color: "#374151" }}>
                  {project.department}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold leading-tight" style={{ color: "#111827" }}>
              {project.title}
            </h1>
          </div>
          {hasRole("admin") && (
            <div className="flex gap-2 shrink-0">
              <button
                onClick={() => navigate(`/research-project/${id}/edit`)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border transition-colors"
                style={{ borderColor: "#FCD34D", color: "#92400E", backgroundColor: "#FFFBEB" }}
              >
                <Pencil size={13} /> Edit
              </button>
              <button
                onClick={() => setShowDeleteDialog(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border transition-colors"
                style={{ borderColor: "#FCA5A5", color: "#DC2626", backgroundColor: "#FEF2F2" }}
              >
                <Trash2 size={13} /> Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Metadata Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Investigators */}
        {(isAdmin || hasInvestigators) && (
          <MetaCard title="Investigators" icon={Info}>
            <MetaRow label="Principal Investigator" value={project.principalInvestigator} showWhenEmpty={isAdmin} />
            <MetaRow label="Co-Investigators" value={project.coPrincipalInvestigator} showWhenEmpty={isAdmin} />
            <MetaRow label="Department" value={project.department} showWhenEmpty={isAdmin} />
          </MetaCard>
        )}

        {/* Financial Info */}
        {(isAdmin || hasFinancial) && (
          <MetaCard title="Financial Information" icon={DollarSign}>
            <MetaRow label="Funding Agency" value={project.fundingAgency} showWhenEmpty={isAdmin} />
            <MetaRow
              label="Amount Sanctioned"
              value={project.sanctionedAmount != null ? `₹${Number(project.sanctionedAmount).toLocaleString("en-IN")} Lakhs` : null}
              showWhenEmpty={isAdmin}
            />
            <MetaRow label="Duration" value={project.duration} showWhenEmpty={isAdmin} />
          </MetaCard>
        )}

        {/* Timeline */}
        {(isAdmin || hasTimeline) && (
          <MetaCard title="Timeline" icon={isOngoing ? Clock : CalendarDays}>
            {isOngoing ? (
              <>
                <MetaRow label="Start Date" value={formatDateIN(project.startDate)} showWhenEmpty={isAdmin} />
                <MetaRow label="Duration" value={project.duration} showWhenEmpty={isAdmin} />
              </>
            ) : (
              <>
                <MetaRow label="Start Date" value={formatDateIN(project.startDate)} showWhenEmpty={isAdmin} />
                <MetaRow
                  label="End Date"
                  value={endDate ? formatDateIN(endDate) : project.duration ? `~${project.duration} from start` : null}
                  showWhenEmpty={isAdmin}
                />
              </>
            )}
          </MetaCard>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
      </div>

      {/* Delete Confirmation Dialog */}
      {showDeleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowDeleteDialog(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Delete Project</h3>
                <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">"{project.title}"</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-5">
              This will permanently delete the project. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                className="px-4 py-2 text-sm rounded-lg border hover:bg-gray-50 transition font-medium"
                onClick={() => setShowDeleteDialog(false)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition font-medium"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function LoadingState() {
  return (
    <div className="space-y-4 max-w-4xl">
      <div className="h-8 rounded-lg animate-pulse" style={{ backgroundColor: "#E5E7EB", width: "60%" }} />
      <div className="h-40 rounded-xl animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
      <div className="grid grid-cols-2 gap-4">
        <div className="h-48 rounded-xl animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
        <div className="h-48 rounded-xl animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
      </div>
    </div>
  );
}

function NotFoundState({ type }: { type: string }) {
  const navigate = useNavigate();
  return (
    <div className="text-center py-16 max-w-4xl">
      <p className="text-lg font-medium" style={{ color: "#6B7280" }}>
        {type === "publication" ? "Publication" : "Project"} not found
      </p>
      <button
        onClick={() => navigate(-1)}
        className="mt-3 inline-block text-sm cursor-pointer border-0 bg-transparent p-0 hover:underline"
        style={{ color: "#2563EB" }}
      >
        ← Back
      </button>
    </div>
  );
}

// ─── Router Entry ─────────────────────────────────────────────────────────────
export default function ResearchDetail() {
  const navigate = useNavigate();
  const { type, id } = useParams<{ type: string; id: string }>();

  // Support /research/:id (id-only, treat as project)
  // and /research/:type/:id (legacy explicit-type URLs)
  if (!id && !type) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Invalid research item.</p>
        <button onClick={() => navigate(-1)} className="text-primary mt-2 block cursor-pointer border-0 bg-transparent p-0">← Back</button>
      </div>
    );
  }

  // /research/:id — id param holds the id, type param is undefined
  if (!type && id) {
    return <ProjectDetailView id={id} />;
  }

  if (type === "publication") {
    if (!id) return <NotFoundState type="publication" />;
    return <PublicationDetailView id={id} />;
  }
  if (type === "project") {
    if (!id) return <NotFoundState type="project" />;
    return <ProjectDetailView id={id} />;
  }

  return (
    <div className="text-center py-16">
      <p className="text-muted-foreground">Unknown research type: {type}</p>
      <button onClick={() => navigate(-1)} className="text-primary mt-2 block cursor-pointer border-0 bg-transparent p-0">← Back</button>
    </div>
  );
}
