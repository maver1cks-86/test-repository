import { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import {
  ArrowLeft,
  GraduationCap,
  User,
  Users,
  Download,
  BookOpen,
  Hash,
  Calendar,
  Layers,
  Pencil,
  Trash2,
  Github,
  Globe,
  FileText,
  Terminal,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MinusCircle,
  ShieldCheck,
  Heart,
  Mail,
  Phone,
  ExternalLink,
} from "lucide-react";

interface Student {
  id: number;
  rollNo: string | null;
  studentName: string | null;
  section: string | null;
  personalEmail: string | null;
  phone: string | null;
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
  guideEmail: string | null;
  projectSource: string | null;
  // Rich fields
  abstract: string | null;
  keywords: string[] | null;
  github_url: string | null;
  demo_url: string | null;
  demo_type: string | null;
  runbook: string | null;
  pdf_url: string | null;
  tech_stack: string[] | null;
  problem_statement: string | null;
  project_type: string | null;
  guide_email: string | null;
  project_source: string | null;
  willing_to_mentor: boolean | null;
  runbook_type: string | null;
  demo_file_url: string | null;
  // Validation
  validation_status: string | null;
  validated_by_name: string | null;
  validated_by_roll: string | null;
  validated_year: number | null;
  validation_notes: string | null;
  validated_at: string | null;
  validation_audit: unknown[] | null;
  students: Student[];
}

const VALIDATION_STATUSES = ["Not Attempted", "Runnable", "Partially Runnable", "Not Runnable"] as const;
type ValidationStatus = typeof VALIDATION_STATUSES[number];

function validationBadge(status: string | null) {
  switch (status) {
    case "Runnable":
      return { icon: CheckCircle2, color: "#16A34A", bg: "#F0FDF4", label: "Runnable" };
    case "Partially Runnable":
      return { icon: AlertCircle, color: "#D97706", bg: "#FFFBEB", label: "Partially Runnable" };
    case "Not Runnable":
      return { icon: XCircle, color: "#DC2626", bg: "#FEF2F2", label: "Not Runnable" };
    default:
      return { icon: MinusCircle, color: "#6B7280", bg: "#F9FAFB", label: status ?? "Not Attempted" };
  }
}

function InfoRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value?: string | number | null }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b last:border-0" style={{ borderColor: "#F3F4F6" }}>
      <div className="mt-0.5 p-1.5 rounded-lg shrink-0" style={{ backgroundColor: "#EFF6FF" }}>
        <Icon size={14} style={{ color: "#2563EB" }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium mt-0.5" style={{ color: "#111827" }}>{value ?? "—"}</p>
      </div>
    </div>
  );
}

function downloadCSV(project: AcademicProject) {
  const rows = [
    ["Roll No", "Student Name", "Section", "Branch", "Batch No", "Project Title", "Guide", "Domain", "Academic Year"],
    ...project.students.map((s) => [
      s.rollNo ?? "",
      s.studentName ?? "",
      s.section ?? "",
      project.branch ?? "",
      String(project.batchNo ?? ""),
      project.projectTitle ?? "",
      project.guideName ?? "",
      project.projectDomain ?? "",
      project.academicYear ?? "",
    ]),
  ];
  const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `batch-${project.batchNo ?? "team"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function ValidationPanel({ project, canValidate, onValidated }: {
  project: AcademicProject;
  canValidate: boolean;
  onValidated: () => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ValidationStatus>("Runnable");
  const [notes, setNotes] = useState("");
  const [year, setYear] = useState(new Date().getFullYear());
  const [saving, setSaving] = useState(false);

  const badge = validationBadge(project.validation_status);
  const BadgeIcon = badge.icon;

  const submit = async () => {
    setSaving(true);
    try {
      await axiosInstance.patch(`/v1/academic-projects/${project.id}/validate`, {
        validationStatus: status,
        validationNotes: notes,
        validatedYear: year,
      });
      toast({ title: "Validation saved" });
      setOpen(false);
      onValidated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed";
      toast({ title: "Error", description: msg, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl p-5" style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF" }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: "#111827" }}>
          <ShieldCheck size={16} style={{ color: "#2563EB" }} /> Reproducibility
        </h2>
        {canValidate && (
          <Button size="sm" variant="outline" onClick={() => setOpen(!open)} className="text-xs gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Record Validation
          </Button>
        )}
      </div>

      {/* Current status badge */}
      <div className="flex items-center gap-2 mb-3 rounded-lg px-3 py-2" style={{ backgroundColor: badge.bg }}>
        <BadgeIcon size={16} style={{ color: badge.color }} />
        <span className="text-sm font-semibold" style={{ color: badge.color }}>{badge.label}</span>
        {project.validated_at && (
          <span className="text-xs ml-auto" style={{ color: badge.color }}>
            {new Date(project.validated_at).toLocaleDateString()}
            {project.validated_by_name ? ` · ${project.validated_by_name}` : ""}
          </span>
        )}
      </div>

      {project.validation_notes && (
        <p className="text-xs text-gray-600 mb-3 italic">"{project.validation_notes}"</p>
      )}

      {/* Record form */}
      {open && canValidate && (
        <div className="mt-3 space-y-3 pt-3 border-t" style={{ borderColor: "#E5E7EB" }}>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as ValidationStatus)}
              className="w-full text-sm border rounded-lg px-3 py-2 bg-white" style={{ borderColor: "#E5E7EB" }}>
              {VALIDATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Notes</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
              placeholder="e.g. Ran successfully on Ubuntu 22.04 with Python 3.11…"
              className="w-full text-sm border rounded-lg px-3 py-2 resize-none" style={{ borderColor: "#E5E7EB" }} />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Year Validated</label>
            <input type="number" value={year} onChange={(e) => setYear(parseInt(e.target.value))}
              className="w-32 text-sm border rounded-lg px-3 py-2" style={{ borderColor: "#E5E7EB" }} />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={submit} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
            <Button size="sm" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {/* Audit history */}
      {Array.isArray(project.validation_audit) && project.validation_audit.length > 0 && (
        <details className="mt-3">
          <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-700">
            History ({project.validation_audit.length} entries)
          </summary>
          <div className="mt-2 space-y-1.5">
            {(project.validation_audit as Array<{ status: string; notes?: string; at: string; by_name?: string }>)
              .slice().reverse().map((e, i) => {
                const b = validationBadge(e.status);
                const Ic = b.icon;
                return (
                  <div key={i} className="flex items-start gap-2 text-xs p-2 rounded" style={{ backgroundColor: b.bg }}>
                    <Ic size={12} style={{ color: b.color, marginTop: 1 }} />
                    <div>
                      <span className="font-semibold" style={{ color: b.color }}>{e.status}</span>
                      {e.notes && <span className="text-gray-600 ml-2">"{e.notes}"</span>}
                      <div className="text-gray-400 mt-0.5">
                        {new Date(e.at).toLocaleString()}{e.by_name ? ` · ${e.by_name}` : ""}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </details>
      )}
    </div>
  );
}

export default function AcademicProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const { hasRole, user } = useAuth();
  const isAdmin = hasRole("admin");
  const isFaculty = hasRole("faculty");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: resp, isLoading } = useQuery({
    queryKey: ["academic-project-detail", id],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: AcademicProject }>(`/v1/academic-projects/${id}`),
    enabled: !!id,
    retry: false,
  });

  const deleteMutation = useMutation({
    mutationFn: (projectId: number) => axiosInstance.delete(`/v1/academic-projects/${projectId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic-projects"] });
      queryClient.invalidateQueries({ queryKey: ["academic-projects-stats"] });
      toast({ title: "Project deleted successfully" });
      navigate("/academic-projects");
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err?.message, variant: "destructive" });
      setConfirmDelete(false);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-4xl mx-auto pt-6">
        <div className="h-8 rounded-lg animate-pulse bg-muted w-48" />
        <div className="h-48 rounded-xl animate-pulse bg-muted" />
        <div className="grid grid-cols-2 gap-4">
          <div className="h-64 rounded-xl animate-pulse bg-muted" />
          <div className="h-64 rounded-xl animate-pulse bg-muted" />
        </div>
      </div>
    );
  }

  const isStudent = hasRole("student");
  const project = resp?.data;
  const guideEmail = project?.guide_email ?? project?.guideEmail ?? null;
  const isGuide = isFaculty && !!guideEmail && user?.email?.toLowerCase() === guideEmail.toLowerCase();
  const canValidate = isAdmin || isGuide;
  const userRollNo = user?.email?.split("@")[0]?.toLowerCase() ?? null;
  const isStudentInTeam = isStudent && !!userRollNo && (project?.students ?? []).some(
    (s) => s.rollNo?.toLowerCase() === userRollNo
  );
  const canEdit = isAdmin || isGuide || isStudentInTeam;

  if (!project) {
    return (
      <div className="text-center py-24 max-w-4xl mx-auto">
        <GraduationCap className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
        <p className="text-lg font-semibold text-gray-700">Academic Project not found</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/academic-projects">Back to Academic Projects</Link>
        </Button>
      </div>
    );
  }

  const badge = validationBadge(project.validation_status);
  const BadgeIcon = badge.icon;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pt-6 pb-12">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
          <Link to="/academic-projects"><ArrowLeft size={15} /> Back to List</Link>
        </Button>
      </div>

      {/* Hero Header */}
      <div className="rounded-xl px-6 py-5 text-white relative overflow-hidden" style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 60%, #3B82F6 100%)" }}>
        <div className="absolute -right-8 -top-8 rounded-full opacity-10" style={{ width: 160, height: 160, backgroundColor: "white" }} />
        <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center rounded-lg shrink-0 mt-1" style={{ width: 44, height: 44, backgroundColor: "rgba(255,255,255,0.2)" }}>
              <GraduationCap size={24} style={{ color: "white" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {project.branch && (
                  <Badge variant="outline" className="text-[10px] uppercase border-white/30 text-white bg-white/10 px-2 py-0">{project.branch}</Badge>
                )}
                {project.project_type && (
                  <Badge variant="outline" className="text-[10px] uppercase border-white/30 text-white bg-white/10 px-2 py-0">{project.project_type}</Badge>
                )}
                {project.willing_to_mentor && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: "rgba(254,226,226,0.9)", color: "#be123c" }}>
                    <Heart size={9} /> Open to Mentoring
                  </span>
                )}
                {project.projectDomain && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase" style={{ backgroundColor: "rgba(255,255,255,0.2)", color: "white" }}>{project.projectDomain}</span>
                )}
                {/* Validation status mini-badge */}
                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: badge.bg, color: badge.color }}>
                  <BadgeIcon size={10} /> {badge.label}
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-bold leading-tight">{project.projectTitle ?? "Untitled Project"}</h1>
              {project.guideName && (
                <p className="text-white/80 text-sm mt-1 font-medium">Guide: {project.guideName}</p>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2 shrink-0">
              <Button asChild size="sm" className="bg-white/20 hover:bg-white/30 text-white border border-white/30 gap-1.5">
                <Link to={`/academic-project/${project.id}/edit`}><Pencil className="h-3.5 w-3.5" /> Edit</Link>
              </Button>
              <Button size="sm" className="bg-red-500/80 hover:bg-red-500 text-white gap-1.5" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          )}
          {!isAdmin && canEdit && (
            <div className="flex items-center gap-2 shrink-0">
              <Button asChild size="sm" className="bg-white/20 hover:bg-white/30 text-white border border-white/30 gap-1.5">
                <Link to={`/academic-project/${project.id}/edit`}><Pencil className="h-3.5 w-3.5" /> Edit Project</Link>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Abstract + Problem Statement */}
      {(project.abstract || project.problem_statement) && (
        <div className="rounded-xl p-5 space-y-4" style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF" }}>
          {project.abstract && (
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Abstract</h3>
              <p className="text-sm text-gray-700 leading-relaxed">{project.abstract}</p>
            </div>
          )}
          {project.problem_statement && (
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Problem Statement</h3>
              <p className="text-sm text-gray-700 leading-relaxed">{project.problem_statement}</p>
            </div>
          )}
          {/* Tech stack + keywords */}
          {(project.tech_stack?.length || project.keywords?.length) ? (
            <div className="flex flex-wrap gap-3 pt-1">
              {project.tech_stack && project.tech_stack.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-xs font-semibold text-gray-500 self-center">Stack:</span>
                  {project.tech_stack.map((t) => (
                    <span key={t} className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">{t}</span>
                  ))}
                </div>
              )}
              {project.keywords && project.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-xs font-semibold text-gray-500 self-center">Keywords:</span>
                  {project.keywords.map((k) => (
                    <span key={k} className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">{k}</span>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Project Info */}
        <div className="rounded-xl p-5" style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF" }}>
          <h2 className="text-base font-semibold mb-3 flex items-center gap-2" style={{ color: "#111827" }}>
            <BookOpen size={16} style={{ color: "#2563EB" }} /> Project Information
          </h2>
          <InfoRow icon={Hash} label="Batch No" value={project.batchNo} />
          <InfoRow icon={Calendar} label="Academic Year" value={project.academicYear} />
          <InfoRow icon={Layers} label="Branch" value={project.branch} />
          <InfoRow icon={BookOpen} label="Project Domain" value={project.projectDomain} />
          <InfoRow icon={User} label="Guide Name" value={project.guideName} />
          {(project.guide_email || project.guideEmail) && (
            <InfoRow icon={User} label="Guide Email" value={project.guide_email ?? project.guideEmail} />
          )}
          {project.project_type && <InfoRow icon={Layers} label="Project Type" value={project.project_type} />}
          {(project.project_source || project.projectSource) && (
            <InfoRow icon={BookOpen} label="Project Source" value={project.project_source ?? project.projectSource} />
          )}
        </div>

        {/* Right: Team Members */}
        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF" }}>
          <div className="px-5 py-3 border-b bg-muted/30 flex items-center gap-2">
            <Users size={16} style={{ color: "#2563EB" }} />
            <h2 className="text-base font-semibold" style={{ color: "#111827" }}>Team Members ({project.students.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/10">
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase">#</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase">Roll No</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase">Name</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase">Sec</th>
                  {canValidate && (
                    <>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase">Email</th>
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase">Phone</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {project.students.map((student, idx) => (
                  <tr key={student.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2.5 text-muted-foreground">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{student.rollNo ?? "—"}</td>
                    <td className="px-4 py-2.5 font-medium">{student.studentName ?? "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{student.section ?? "—"}</td>
                    {canValidate && (
                      <>
                        <td className="px-4 py-2.5 text-xs">
                          {student.personalEmail ? (
                            <a href={`mailto:${student.personalEmail}`} className="flex items-center gap-1 text-blue-600 hover:underline">
                              <Mail size={11} /> {student.personalEmail}
                            </a>
                          ) : <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          {student.phone ? (
                            <a href={`tel:${student.phone}`} className="flex items-center gap-1 text-blue-600 hover:underline">
                              <Phone size={11} /> {student.phone}
                            </a>
                          ) : <span className="text-muted-foreground">—</span>}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Links row */}
      {(project.github_url || project.demo_url || project.demo_file_url || project.pdf_url) && (
        <div className="flex flex-wrap gap-3">
          {project.github_url && (
            <Button asChild variant="outline" size="sm" className="gap-2">
              <a href={project.github_url} target="_blank" rel="noopener noreferrer">
                <Github className="h-4 w-4" /> GitHub
              </a>
            </Button>
          )}
          {project.demo_url && (
            <Button asChild variant="outline" size="sm" className="gap-2">
              <a href={project.demo_url} target="_blank" rel="noopener noreferrer">
                <Globe className="h-4 w-4" /> Demo ({project.demo_type === "drive" ? "Drive" : "YouTube"})
              </a>
            </Button>
          )}
          {project.demo_file_url && (
            <Button asChild variant="outline" size="sm" className="gap-2">
              <a href={project.demo_file_url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" /> Demo File
              </a>
            </Button>
          )}
          {project.pdf_url && (
            <Button asChild variant="outline" size="sm" className="gap-2">
              <a href={project.pdf_url} target="_blank" rel="noopener noreferrer">
                <FileText className="h-4 w-4" /> Report (PDF)
              </a>
            </Button>
          )}
        </div>
      )}

      {/* Runbook */}
      {project.runbook && (
        <div className="rounded-xl p-5" style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF" }}>
          <h2 className="text-base font-semibold mb-3 flex items-center gap-2" style={{ color: "#111827" }}>
            <Terminal size={16} style={{ color: "#2563EB" }} /> Setup / Runbook
          </h2>
          {project.runbook_type === "github" ? (
            <div className="flex items-center gap-3">
              <p className="text-sm text-gray-600">Runbook available on GitHub:</p>
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href={project.runbook} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={13} /> View on GitHub
                </a>
              </Button>
            </div>
          ) : (
            <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono leading-relaxed bg-gray-50 rounded-lg p-3">{project.runbook}</pre>
          )}
        </div>
      )}

      {/* Validation Panel */}
      <ValidationPanel
        project={project}
        canValidate={canValidate}
        onValidated={() => queryClient.invalidateQueries({ queryKey: ["academic-project-detail", id] })}
      />

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3 mt-4">
        <Button asChild variant="outline">
          <Link to="/academic-projects"><ArrowLeft className="mr-2 h-4 w-4" /> Back to List</Link>
        </Button>
        {isAdmin && (
          <Button variant="outline" className="gap-2" onClick={() => downloadCSV(project)}>
            <Download className="h-4 w-4" /> Download Team List (CSV)
          </Button>
        )}
      </div>

      {/* Delete Confirm Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-red-100">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Delete Project</h3>
                <p className="text-sm text-gray-500">This will remove all student rows for this project.</p>
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
              <Button variant="destructive" onClick={() => deleteMutation.mutate(project.id)} disabled={deleteMutation.isPending}>
                {deleteMutation.isPending ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
