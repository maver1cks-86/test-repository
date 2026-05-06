import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { researchProjectApi, ResearchProjectRecord } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import { useState } from "react";
import {
  ArrowLeft, Pencil, Trash2, DollarSign, Clock,
  Users, Calendar, GitBranch, Building2, FlaskConical,
} from "lucide-react";
import { motion } from "framer-motion";
import { shouldShowField } from "@/lib/fieldVisibility";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function StatusBadge({ status }: { status?: string | null }) {
  const s = (status ?? "").toLowerCase();
  const map: Record<string, { bg: string; text: string; dot: string }> = {
    ongoing:   { bg: "#DCFCE7", text: "#16A34A", dot: "#16A34A" },
    completed: { bg: "#DBEAFE", text: "#2563EB", dot: "#2563EB" },
    upcoming:  { bg: "#FEF3C7", text: "#F59E0B", dot: "#F59E0B" },
  };
  const style = map[s] ?? { bg: "#F3F4F6", text: "#6B7280", dot: "#9CA3AF" };
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold capitalize"
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: style.dot }} />
      {status ?? "Unknown"}
    </span>
  );
}

function FieldRow({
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
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">{label}</span>
      <span className="text-sm font-semibold text-gray-800">{value ?? "—"}</span>
    </div>
  );
}

function SectionCard({ title, icon: Icon, iconColor, iconBg, children }: {
  title: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100">
        <div className="flex items-center justify-center rounded-lg w-8 h-8" style={{ backgroundColor: iconBg }}>
          <Icon size={16} style={{ color: iconColor }} />
        </div>
        <h3 className="font-semibold text-sm text-gray-800">{title}</h3>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

/** Visual timeline for ongoing projects showing start date, duration, and progress. */
function ProjectTimeline({ project, showEmpty }: { project: ResearchProjectRecord; showEmpty: boolean }) {
  const isOngoing = (project.status ?? "").toLowerCase() === "ongoing";
  const mouDate = project.mou_date;
  const duration = project.duration;

  // Parse start date from mou_date
  const startDate = mouDate ? new Date(mouDate) : null;
  const isValidStart = startDate && !isNaN(startDate.getTime());

  // Parse duration string (e.g. "2 years", "18 months", "3 Years") → estimated end date
  // Use timestamp arithmetic (approx) to avoid setMonth edge-cases for 29-31 day months.
  const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;
  const MONTH_MS = 30.44 * 24 * 60 * 60 * 1000;
  let endDate: Date | null = null;
  if (isValidStart && duration) {
    const dur = duration.toLowerCase();
    const yearMatch = dur.match(/(\d+(?:\.\d+)?)\s*year/);
    const monthMatch = dur.match(/(\d+(?:\.\d+)?)\s*month/);
    if (yearMatch) {
      endDate = new Date(startDate!.getTime() + parseFloat(yearMatch[1]) * YEAR_MS);
    } else if (monthMatch) {
      endDate = new Date(startDate!.getTime() + parseFloat(monthMatch[1]) * MONTH_MS);
    }
  }

  const progress =
    isValidStart && endDate
      ? Math.min(100, Math.max(0, Math.round(
          ((Date.now() - startDate!.getTime()) / (endDate.getTime() - startDate!.getTime())) * 100
        )))
      : 0;

  const fmt = (d: Date) =>
    d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  if (!isOngoing) {
    return (
      <div className="space-y-4">
        <FieldRow label="Academic Year" value={project.academic_year} showWhenEmpty={showEmpty} />
        <FieldRow label="Status" value={project.status} showWhenEmpty={showEmpty} />
        <FieldRow
          label="Created"
          value={project.created_at ? new Date(project.created_at).toLocaleDateString() : null}
          showWhenEmpty={showEmpty}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Duration badge */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">Project Progress</span>
        {duration && (
          <span
            className="text-xs font-semibold px-2.5 py-1 rounded-full"
            style={{ backgroundColor: "#DCFCE7", color: "#16A34A" }}
          >
            {duration}
          </span>
        )}
      </div>

      {isValidStart ? (
        <div className="space-y-3">
          {/* Progress bar */}
          <div className="relative h-3 rounded-full" style={{ backgroundColor: "#E5E7EB" }}>
            <div
              className="absolute left-0 top-0 h-full rounded-full"
              style={{ width: `${progress}%`, backgroundColor: "#16A34A" }}
            />
            {/* Start dot */}
            <div
              className="absolute -top-0.5 w-4 h-4 rounded-full border-2 border-white shadow"
              style={{ left: "-4px", backgroundColor: "#16A34A" }}
            />
            {/* Today indicator */}
            {endDate && progress > 8 && progress < 92 && (
              <div
                className="absolute -top-0.5 w-4 h-4 rounded-full border-2 border-white shadow"
                style={{ left: `calc(${progress}% - 8px)`, backgroundColor: "#2563EB" }}
              />
            )}
            {/* End dot */}
            {endDate && (
              <div
                className="absolute -top-0.5 w-4 h-4 rounded-full border-2 border-white shadow"
                style={{ right: "-4px", backgroundColor: "#D1D5DB" }}
              />
            )}
          </div>

          {/* Date labels row */}
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-semibold text-gray-800">{fmt(startDate!)}</p>
              <p className="text-xs text-gray-400">Start</p>
            </div>
            {endDate && (
              <div className="text-center">
                <p className="text-sm font-bold" style={{ color: "#16A34A" }}>{progress}%</p>
                <p className="text-xs text-gray-400">done</p>
              </div>
            )}
            {endDate && (
              <div className="text-right">
                <p className="text-xs font-semibold text-gray-800">{fmt(endDate)}</p>
                <p className="text-xs text-gray-400">Est. End</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <FieldRow label="Start Date" value={mouDate} showWhenEmpty={showEmpty} />
          <FieldRow label="Duration" value={duration} showWhenEmpty={showEmpty} />
        </div>
      )}

      {/* Academic year + created below the bar */}
      <div className="pt-2 border-t border-gray-100 space-y-3">
        <FieldRow label="Academic Year" value={project.academic_year} showWhenEmpty={showEmpty} />
        <FieldRow
          label="Created"
          value={project.created_at ? new Date(project.created_at).toLocaleDateString() : null}
          showWhenEmpty={showEmpty}
        />
      </div>
    </div>
  );
}

export default function ResearchProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // React Router v6 stores the navigation index in history.state.idx.
  // If idx is 0 (or missing), there's no in-app back entry — fall back to list.
  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) {
      navigate(-1);
    } else {
      navigate("/research");
    }
  };

  const { data: resp, isLoading } = useQuery({
    queryKey: ["research-project", id],
    queryFn: () => researchProjectApi.getById(id!),
    enabled: !!id,
  });

  const project = resp?.data;
  const isAdmin = hasRole("admin");

  const deleteMutation = useMutation({
    mutationFn: () => researchProjectApi.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["research-projects"] });
      queryClient.invalidateQueries({ queryKey: ["research-project-stats"] });
      toast({ title: "Project deleted", description: "The project was deleted successfully." });
      navigate("/research");
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
      setShowDeleteDialog(false);
    },
  });

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto p-6 space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-32 rounded-2xl animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
        ))}
      </div>
    );
  }

  if (!project) {
    return (
      <div className="max-w-4xl mx-auto p-6 text-center py-16">
        <p className="text-gray-500">Project not found.</p>
        <button
          onClick={goBack}
          className="text-blue-600 hover:underline mt-4 inline-block bg-transparent border-0 cursor-pointer"
        >
          ← Back
        </button>
      </div>
    );
  }

  return (
    <motion.div
      className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Back */}
      <button
        onClick={goBack}
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors bg-transparent border-0 cursor-pointer p-0"
      >
        <ArrowLeft size={15} /> Back
      </button>

      {/* Header */}
      <div
        className="rounded-xl px-6 py-5 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 60%, #3B82F6 100%)" }}
      >
        <div
          className="absolute -right-8 -top-8 rounded-full opacity-10"
          style={{ width: 160, height: 160, backgroundColor: "white" }}
        />
        <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center rounded-lg shrink-0 mt-1" style={{ width: 44, height: 44, backgroundColor: "rgba(255,255,255,0.2)" }}>
              <FlaskConical size={24} style={{ color: "white" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                <StatusBadge status={project.status} />
                {project.branch && (
                  <Badge variant="outline" className="text-[10px] uppercase border-white/30 text-white bg-white/10 px-2 py-0">
                    {project.branch}
                  </Badge>
                )}
                {project.academic_year && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase" style={{ backgroundColor: "rgba(255,255,255,0.2)", color: "white" }}>
                    {project.academic_year}
                  </span>
                )}
              </div>
              <h1 className="text-xl md:text-2xl font-bold leading-tight">
                {project.project_title ?? "Untitled Project"}
              </h1>
              {project.principal_investigator && (
                <p className="text-white/80 text-sm mt-1 font-medium">
                  PI: {project.principal_investigator}
                </p>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                asChild
                size="sm"
                className="bg-white/20 hover:bg-white/30 text-white border border-white/30 gap-1.5"
              >
                <Link to={`/research-project/${project.id}/edit`}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Link>
              </Button>
              <Button
                size="sm"
                className="bg-red-500/80 hover:bg-red-500 text-white gap-1.5"
                onClick={() => setShowDeleteDialog(true)}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <SectionCard title="Investigators" icon={Users} iconColor="#2563EB" iconBg="#DBEAFE">
          <div className="space-y-4">
            <FieldRow label="Principal Investigator" value={project.principal_investigator} showWhenEmpty={isAdmin} />
            <FieldRow label="Co-Investigator" value={project.co_investigator} showWhenEmpty={isAdmin} />
          </div>
        </SectionCard>

        <SectionCard title="Funding Details" icon={DollarSign} iconColor="#EA580C" iconBg="#FFF7ED">
          <div className="space-y-4">
            <FieldRow label="Funding Agency" value={project.funding_agency} showWhenEmpty={isAdmin} />
            <FieldRow
              label="Sanctioned Amount"
              value={project.sanctioned_amount_lakhs != null ? `₹${Number(project.sanctioned_amount_lakhs).toLocaleString()} Lakhs` : null}
              showWhenEmpty={isAdmin}
            />
          </div>
        </SectionCard>

        <SectionCard title="Project Details" icon={Building2} iconColor="#7C3AED" iconBg="#F5F3FF">
          <div className="space-y-4">
            <FieldRow label="Branch" value={project.branch} showWhenEmpty={isAdmin} />
            <FieldRow label="Duration" value={project.duration} showWhenEmpty={isAdmin} />
            <FieldRow label="MOU Date" value={project.mou_date} showWhenEmpty={isAdmin} />
          </div>
        </SectionCard>

        <SectionCard title="Timeline" icon={Clock} iconColor="#0891B2" iconBg="#ECFEFF">
          <ProjectTimeline project={project} showEmpty={isAdmin} />
        </SectionCard>
      </div>

      {/* Delete Dialog */}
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
                <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">"{project.project_title}"</p>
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
    </motion.div>
  );
}
