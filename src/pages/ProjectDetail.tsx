import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance, { projectsApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import { useState } from "react";
import {
  ArrowLeft, Pencil, Trash2, DollarSign, Calendar, Clock, Building2,
  User, Users, Target, FileText, CheckCircle, Activity,
} from "lucide-react";
import { motion } from "framer-motion";

interface Project {
  id: number;
  title: string;
  department?: string;
  fundingAgency?: string;
  sanctionedAmount?: number;
  startDate?: string;
  principalInvestigator?: string;
  coPrincipalInvestigator?: string;
  duration?: string;
  status?: string;
  createdAt?: string;
  agencyScientist?: string;
  fileNumber?: string;
  objectives?: string;
  deliverables?: string;
  outcomes?: string;
}

function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, { bg: string; text: string; dot: string }> = {
    ongoing:   { bg: "#DCFCE7", text: "#16A34A", dot: "#16A34A" },
    completed: { bg: "#DBEAFE", text: "#2563EB", dot: "#2563EB" },
    upcoming:  { bg: "#FEF3C7", text: "#F59E0B", dot: "#F59E0B" },
  };
  const s = map[(status ?? "").toLowerCase()] ?? { bg: "#F3F4F6", text: "#6B7280", dot: "#9CA3AF" };
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold capitalize"
      style={{ backgroundColor: s.bg, color: s.text }}
    >
      <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: s.dot }} />
      {status ?? "Unknown"}
    </span>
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

function FieldRow({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">{label}</span>
      <span className="text-sm font-semibold text-gray-800">{value ?? "—"}</span>
    </div>
  );
}

function StatChip({ icon: Icon, label, value, color, bg }: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
  bg: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl p-4" style={{ backgroundColor: bg }}>
      <div className="flex items-center justify-center rounded-lg w-10 h-10" style={{ backgroundColor: `${color}22` }}>
        <Icon size={18} style={{ color }} />
      </div>
      <div>
        <p className="text-lg font-bold text-gray-900 leading-tight">{value}</p>
        <p className="text-xs text-gray-500">{label}</p>
      </div>
    </div>
  );
}

function capitalize(s?: string | null): string {
  if (!s) return "—";
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function formatAmount(amount?: number | null, short = false): string {
  if (amount == null) return "—";
  return `₹${Number(amount).toLocaleString()} ${short ? "L" : "Lakhs"}`;
}

function getStatusStyle(status?: string | null): { color: string; label: string } {
  switch ((status ?? "").toLowerCase()) {
    case "completed":  return { color: "#2563EB", label: "Completed" };
    case "ongoing":    return { color: "#16A34A", label: "Ongoing" };
    default:           return { color: "#9CA3AF", label: "Status" };
  }
}

export default function ProjectDetail() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { data: resp, isLoading } = useQuery({
    queryKey: ["v1-project", id],
    queryFn: () => axiosInstance.get<unknown, { success: boolean; data: Project }>(`/v1/projects/${id}`),
    enabled: !!id,
  });

  const deleteMutation = useMutation({
    mutationFn: () => projectsApi.deleteProject(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast({ title: "Project deleted successfully" });
      navigate("/research-project");
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err?.message, variant: "destructive" });
      setShowDeleteConfirm(false);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-5 max-w-5xl mx-auto">
        <div className="h-9 rounded-xl animate-pulse bg-gray-100 w-40" />
        <div className="h-40 rounded-2xl animate-pulse bg-gray-100" />
        <div className="grid grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 rounded-2xl animate-pulse bg-gray-100" />)}
        </div>
      </div>
    );
  }

  const project = resp?.data;
  if (!project) {
    return (
      <div className="text-center py-20">
        <p className="text-lg font-medium text-gray-500">Project not found</p>
        <Link to="/research-project" className="mt-3 inline-block text-sm text-blue-600 no-underline">
          ← Back to Projects
        </Link>
      </div>
    );
  }

  const sanctionYear = project.startDate ? new Date(project.startDate).getFullYear() : null;

  return (
    <>
    <motion.div
      className="space-y-6 max-w-5xl"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      {/* ── Back Link ── */}
      <button
        onClick={() => navigate(-1)}
        aria-label="Go back"
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
      >
        <ArrowLeft size={15} /> Back
      </button>

      {/* ── Hero Header ── */}
      <div
        className="rounded-2xl p-6"
        style={{
          background: "linear-gradient(135deg, #1e3a8a 0%, #2563eb 60%, #3b82f6 100%)",
          boxShadow: "0 8px 32px rgba(37,99,235,0.2)",
        }}
      >
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <h1 className="text-xl md:text-2xl font-bold text-white leading-snug">{project.title}</h1>
            <div className="flex items-center flex-wrap gap-2 mt-3">
              <StatusBadge status={project.status} />
              {project.fundingAgency && (
                <span className="text-xs px-3 py-1 rounded-full font-medium bg-white/20 text-white">
                  {project.fundingAgency}
                </span>
              )}
              {project.department && (
                <span className="text-xs px-3 py-1 rounded-full font-medium bg-white/15 text-blue-100">
                  {project.department}
                </span>
              )}
            </div>
          </div>
          {hasRole("admin") && (
            <div className="flex gap-2">
              <Link
                to={`/research-project/${id}/edit`}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium no-underline bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <Pencil size={14} /> Edit Project
              </Link>
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-red-500/20 hover:bg-red-500/30 text-white transition-colors"
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Summary Stats Row ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatChip
          icon={DollarSign}
          label="Amount Sanctioned"
          value={project.sanctionedAmount != null ? formatAmount(project.sanctionedAmount, true) : "—"}
          color="#16A34A"
          bg="#F0FDF4"
        />
        <StatChip
          icon={Calendar}
          label="Sanction Year"
          value={sanctionYear ?? "—"}
          color="#2563EB"
          bg="#EFF6FF"
        />
        <StatChip
          icon={Clock}
          label="Duration"
          value={project.duration ?? "—"}
          color="#7C3AED"
          bg="#F5F3FF"
        />
        <StatChip
          icon={Activity}
          label="Status"
          value={capitalize(project.status)}
          color="#EA580C"
          bg="#FFF7ED"
        />
      </div>

      {/* ── Main 2-Column Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* LEFT COLUMN */}
        <div className="space-y-5">

          {/* Principal Investigator */}
          <SectionCard title="Investigators" icon={User} iconColor="#2563EB" iconBg="#DBEAFE">
            <div className="space-y-4">
              {project.principalInvestigator && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-100 shrink-0">
                    <User size={18} className="text-blue-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-gray-800">{project.principalInvestigator}</p>
                    <p className="text-xs text-gray-500">Principal Investigator</p>
                  </div>
                </div>
              )}
              {project.coPrincipalInvestigator && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-purple-100 shrink-0">
                    <Users size={18} className="text-purple-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-gray-800">{project.coPrincipalInvestigator}</p>
                    <p className="text-xs text-gray-500">Co-Principal Investigator</p>
                  </div>
                </div>
              )}
              {!project.principalInvestigator && !project.coPrincipalInvestigator && (
                <p className="text-sm text-gray-400">No investigator details available</p>
              )}
            </div>
          </SectionCard>

          {/* Financial Information */}
          <SectionCard title="Financial Information" icon={DollarSign} iconColor="#16A34A" iconBg="#DCFCE7">
            <div className="grid grid-cols-2 gap-4">
              <FieldRow label="Amount Sanctioned" value={formatAmount(project.sanctionedAmount)} />
              <FieldRow label="Sanction Year" value={sanctionYear} />
              <FieldRow label="Duration" value={project.duration} />
              <FieldRow label="Branch" value={project.department} />
            </div>
          </SectionCard>

          {/* Objectives */}
          {project.objectives && (
            <SectionCard title="Objectives" icon={Target} iconColor="#7C3AED" iconBg="#F5F3FF">
              <p className="text-sm text-gray-700 leading-relaxed">{project.objectives}</p>
            </SectionCard>
          )}

          {/* Outcomes */}
          {project.outcomes && (
            <SectionCard title="Outcomes" icon={CheckCircle} iconColor="#16A34A" iconBg="#DCFCE7">
              <p className="text-sm text-gray-700 leading-relaxed">{project.outcomes}</p>
            </SectionCard>
          )}

        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5">

          {/* Agency Details */}
          <SectionCard title="Agency Details" icon={Building2} iconColor="#0891B2" iconBg="#CFFAFE">
            <div className="space-y-3">
              <FieldRow label="Funding Agency" value={project.fundingAgency} />
              {project.agencyScientist && <FieldRow label="Agency Scientist" value={project.agencyScientist} />}
              {project.fileNumber && <FieldRow label="File Number" value={project.fileNumber} />}
              {project.startDate && (
                <FieldRow
                  label="Sanction Date"
                  value={new Date(project.startDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
                />
              )}
            </div>
          </SectionCard>

          {/* Deliverables */}
          {project.deliverables && (
            <SectionCard title="Deliverables" icon={FileText} iconColor="#EA580C" iconBg="#FFF7ED">
              <ul className="space-y-2">
                {project.deliverables.split(/[;\n]/).filter(Boolean).map((d, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
                    {d.trim()}
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {/* Timeline */}
          <SectionCard title="Timeline" icon={Calendar} iconColor="#2563EB" iconBg="#DBEAFE">
            <div className="relative pl-5">
              <div className="absolute left-2 top-2 bottom-2 w-0.5 bg-blue-100 rounded-full" />
              <div className="space-y-4">
                {project.createdAt && (
                  <div className="relative flex items-start gap-3">
                    <span className="absolute -left-3 top-1.5 w-2.5 h-2.5 rounded-full bg-gray-400 border-2 border-white shadow" />
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Recorded</p>
                      <p className="text-sm text-gray-700">
                        {new Date(project.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })}
                      </p>
                    </div>
                  </div>
                )}
                <div className="relative flex items-start gap-3">
                  <span className="absolute -left-3 top-1.5 w-2.5 h-2.5 rounded-full bg-blue-500 border-2 border-white shadow" />
                  <div>
                    <p className="text-xs font-semibold text-blue-700 uppercase tracking-wider">Start (Sanction Year)</p>
                    <p className="text-sm text-gray-700">
                      {sanctionYear ?? "—"}
                    </p>
                  </div>
                </div>
                <div className="relative flex items-start gap-3">
                  {(() => {
                    const isOngoing = (project.status ?? "").toLowerCase() === "ongoing";
                    const durationNum = project.duration ? parseInt(project.duration, 10) : NaN;
                    const durationYears = !isNaN(durationNum) ? durationNum : null;
                    const endYear = isOngoing
                      ? "Ongoing"
                      : sanctionYear && durationYears
                      ? String(sanctionYear + durationYears)
                      : project.duration ?? "—";
                    const color = isOngoing ? "#16A34A" : "#2563EB";
                    return (
                      <>
                        <span
                          className="absolute -left-3 top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white shadow"
                          style={{ backgroundColor: color }}
                        />
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color }}>
                            End
                          </p>
                          <p className="text-sm text-gray-700">{endYear}</p>
                        </div>
                      </>
                    );
                  })()}
                </div>
                <div className="relative flex items-start gap-3">
                  {(() => {
                    const { color, label } = getStatusStyle(project.status);
                    return (
                      <>
                        <span
                          className="absolute -left-3 top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white shadow"
                          style={{ backgroundColor: color }}
                        />
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color }}>
                            {label}
                          </p>
                          <p className="text-sm text-gray-500 capitalize">{project.status ?? "—"}</p>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          </SectionCard>

        </div>
      </div>
    </motion.div>

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Delete Project</h3>
                <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">"{resp?.data?.title}"</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-5">
              This will permanently delete this project. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                className="px-4 py-2 text-sm rounded-lg border hover:bg-gray-50 transition font-medium"
                onClick={() => setShowDeleteConfirm(false)}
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
    </>
  );
}
