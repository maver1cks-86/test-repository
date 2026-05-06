import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { ArrowLeft, Save, GraduationCap, X, Upload, CheckCircle2, Heart, Plus, Trash2 } from "lucide-react";

const PROJECT_SOURCES = ["Major Project", "Minor Project", "Course Project", "Field Project"];
const DEMO_TYPES = [
  { value: "youtube", label: "YouTube link" },
  { value: "file", label: "Upload file" },
  { value: "drive", label: "Drive link" },
];

const BRANCHES = ["CSE", "CSBS", "IT", "AIML", "IOT", "RAI", "DS", "CYS", "AIDS", "EEE", "AE", "ME", "CE", "EIE", "ECE", "BT"];
const PROJECT_TYPES = ["Research", "Application", "Prototype"];

interface Student {
  id: number;
  rollNo: string | null;
  studentName: string | null;
  section: string | null;
  personalEmail: string | null;
  phone: string | null;
}

interface EditableStudent {
  _key: string;
  id: number | null;
  rollNo: string;
  studentName: string;
  section: string;
  personalEmail: string;
  phone: string;
  _toDelete: boolean;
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
  demo_file_url: string | null;
  demo_type: string | null;
  runbook: string | null;
  runbook_type: string | null;
  pdf_url: string | null;
  tech_stack: string[] | null;
  problem_statement: string | null;
  project_type: string | null;
  guide_email: string | null;
  project_source: string | null;
  willing_to_mentor: boolean | null;
  students: Student[];
}

function FileUploadField({
  label, value, onValue, accept, hint, maxMB = 100,
}: {
  label: string; value: string; onValue: (url: string) => void; accept: string; hint?: string; maxMB?: number;
}) {
  const [uploading, setUploading] = useState(false);
  const [errMsg, setErrMsg] = useState("");
  const { toast } = useToast();
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > maxMB * 1024 * 1024) { setErrMsg(`File exceeds ${maxMB} MB`); return; }
    setErrMsg(""); setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      // Use fetch() so the browser sets Content-Type: multipart/form-data with the correct boundary.
      // axiosInstance defaults to application/json which corrupts FormData uploads.
      const token = localStorage.getItem("auth_token");
      const apiBase = (import.meta.env.VITE_API_URL?.trim() || "/api").replace(/\/+$/, "");
      const resp = await fetch(`${apiBase}/v1/academic-projects/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
        credentials: "include",
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({})) as { message?: string };
        throw new Error(errData.message || `Upload failed (${resp.status})`);
      }
      const data = await resp.json() as { success: boolean; data: { url: string } };
      onValue(data.data.url);
      toast({ title: "File uploaded" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setErrMsg(msg);
      toast({ title: "Upload failed", description: msg, variant: "destructive" });
    } finally {
      setUploading(false); e.target.value = "";
    }
  };
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      {hint && <p className="text-[10px] text-gray-400">{hint}</p>}
      <div className="flex items-center gap-2 flex-wrap">
        <label className="cursor-pointer">
          <input type="file" accept={accept} onChange={handleFile} className="hidden" disabled={uploading} />
          <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border font-medium transition ${uploading ? "opacity-60" : "hover:bg-gray-50"}`} style={{ borderColor: "#D1D5DB", color: "#374151" }}>
            <Upload size={13} /> {uploading ? "Uploading…" : "Upload File"}
          </span>
        </label>
        {value && (value.startsWith("/uploads") || value.includes("/uploads/academic-projects/")) && (
          <span className="text-xs text-green-600 flex items-center gap-1"><CheckCircle2 size={12} /> Uploaded</span>
        )}
      </div>
      {errMsg && <p className="text-[10px] text-red-500">{errMsg}</p>}
      <div className="flex items-center gap-2">
        <span className="text-[10px] text-gray-400 shrink-0">or paste URL:</span>
        <input type="text" value={value} onChange={(e) => onValue(e.target.value)}
          placeholder="https://…" className="flex-1 text-xs border border-input rounded px-2 py-1.5 outline-none bg-background" />
      </div>
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl p-6 space-y-4" style={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB", "--border": "214 20% 72%", "--input": "214 20% 72%", "--background": "0 0% 100%" } as React.CSSProperties}>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{title}</h2>
      {children}
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</label>}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full text-sm rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 border border-input bg-background"
        style={{ color: "#111827" }}
      />
    </div>
  );
}

function TextareaField({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</label>}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        className="w-full text-sm rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 resize-y border border-input bg-background"
        style={{ color: "#111827" }}
      />
    </div>
  );
}

function TagField({ label, tags, onChange, placeholder }: { label: string; tags: string[]; onChange: (tags: string[]) => void; placeholder?: string }) {
  const [input, setInput] = useState("");
  const add = () => {
    const v = input.trim().replace(/,$/, "");
    if (v && !tags.includes(v)) onChange([...tags, v]);
    setInput("");
  };
  const remove = (t: string) => onChange(tags.filter((x) => x !== t));
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</label>
      <div className="flex flex-wrap gap-1.5 min-h-9 p-1.5 rounded-lg border border-input bg-background">
        {tags.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-medium">
            {tag}
            <button type="button" onClick={() => remove(tag)} className="hover:text-blue-900">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
            if (e.key === "Backspace" && !input && tags.length) onChange(tags.slice(0, -1));
          }}
          onBlur={add}
          placeholder={tags.length === 0 ? placeholder : ""}
          className="flex-1 min-w-28 text-xs outline-none bg-transparent px-1 py-0.5 placeholder:text-gray-400"
        />
      </div>
    </div>
  );
}

type FormState = {
  projectTitle: string;
  guideName: string;
  guide_email: string;
  projectDomain: string;
  academicYear: string;
  branch: string;
  project_type: string;
  project_source: string;
  demo_type: string;
  willing_to_mentor: boolean;
  abstract: string;
  problem_statement: string;
  tech_stack: string[];
  keywords: string[];
  github_url: string;
  demo_url: string;
  demo_file_url: string;
  pdf_url: string;
  runbook: string;
  runbook_type: string;
};

export default function AcademicProjectEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasRole, user } = useAuth();
  const { toast } = useToast();
  const isAdmin = hasRole("admin");
  const isFaculty = hasRole("faculty");
  const isStudent = hasRole("student");

  const { data: resp, isLoading } = useQuery({
    queryKey: ["academic-project-detail", id],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: AcademicProject }>(`/v1/academic-projects/${id}`),
    enabled: !!id,
    retry: false,
  });

  const project = resp?.data;
  const [form, setForm] = useState<FormState | null>(null);
  const [editableStudents, setEditableStudents] = useState<EditableStudent[] | null>(null);
  const [studentsSaving, setStudentsSaving] = useState(false);

  useEffect(() => {
    if (project && form === null) {
      setForm({
        projectTitle: project.projectTitle ?? "",
        guideName: project.guideName ?? "",
        guide_email: project.guide_email ?? project.guideEmail ?? "",
        projectDomain: project.projectDomain ?? "",
        academicYear: project.academicYear ?? "",
        branch: project.branch ?? "",
        project_type: project.project_type ?? "",
        project_source: project.project_source ?? project.projectSource ?? "Major Project",
        demo_type: project.demo_type ?? (project.demo_file_url ? "file" : project.demo_url ? "youtube" : ""),
        willing_to_mentor: project.willing_to_mentor ?? false,
        abstract: project.abstract ?? "",
        problem_statement: project.problem_statement ?? "",
        tech_stack: project.tech_stack ?? [],
        keywords: project.keywords ?? [],
        github_url: project.github_url ?? "",
        demo_url: project.demo_url ?? "",
        demo_file_url: project.demo_file_url ?? "",
        pdf_url: project.pdf_url ?? "",
        runbook: project.runbook ?? "",
        runbook_type: project.runbook_type ?? "inline",
      });
    }
  }, [project, form]);

  useEffect(() => {
    if (project && editableStudents === null) {
      setEditableStudents(
        project.students.map((s) => ({
          _key: String(s.id),
          id: s.id,
          rollNo: s.rollNo ?? "",
          studentName: s.studentName ?? "",
          section: s.section ?? "",
          personalEmail: s.personalEmail ?? "",
          phone: s.phone ?? "",
          _toDelete: false,
        }))
      );
    }
  }, [project, editableStudents]);

  const addStudentToEdit = () =>
    setEditableStudents((prev) => [
      ...(prev ?? []),
      { _key: `new-${Date.now()}`, id: null, rollNo: "", studentName: "", section: "", personalEmail: "", phone: "", _toDelete: false },
    ]);

  const removeStudentFromEdit = (key: string) =>
    setEditableStudents((prev) =>
      (prev ?? []).map((s) =>
        s._key === key ? (s.id === null ? null : { ...s, _toDelete: true }) : s
      ).filter(Boolean) as EditableStudent[]
    );

  const updateStudentField = (key: string, field: keyof EditableStudent, value: string) =>
    setEditableStudents((prev) =>
      (prev ?? []).map((s) => (s._key === key ? { ...s, [field]: value } : s))
    );

  const saveStudentChanges = async (): Promise<boolean> => {
    if (!project || !editableStudents) return true;
    // Nothing changed
    const hasChanges = editableStudents.some((s) => s._toDelete) ||
      editableStudents.some((s) => s.id === null);
    const alwaysPatch = true; // always patch existing students to pick up field edits
    if (!hasChanges && !alwaysPatch) return true;
    setStudentsSaving(true);
    try {
      // 1. Delete removed students
      for (const s of editableStudents.filter((s) => s._toDelete && s.id !== null)) {
        await axiosInstance.delete(`/v1/academic-projects/student/${s.id}`);
      }
      // 2. Update existing students (field edits)
      for (const s of editableStudents.filter((s) => !s._toDelete && s.id !== null)) {
        await axiosInstance.patch(`/v1/academic-projects/student/${s.id}`, {
          rollNo: s.rollNo, studentName: s.studentName, section: s.section,
          personalEmail: s.personalEmail, phone: s.phone,
        });
      }
      // 3. Add new students; capture their new row IDs from the response
      const addedStudents: EditableStudent[] = [];
      for (const s of editableStudents.filter((s) => !s._toDelete && s.id === null)) {
        const resp = await axiosInstance.post<unknown, { success: boolean; data: { id: number } }>(
          `/v1/academic-projects/${project.id}/add-student`,
          { rollNo: s.rollNo, studentName: s.studentName, section: s.section,
            personalEmail: s.personalEmail, phone: s.phone }
        );
        addedStudents.push({ ...s, id: resp.data.id, _key: String(resp.data.id) });
      }
      // 4. Rebuild state directly — do NOT reset to null; that causes stale re-population
      setEditableStudents([
        ...editableStudents.filter((s) => !s._toDelete && s.id !== null),
        ...addedStudents,
      ]);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save team changes";
      toast({ title: "Error saving team", description: msg, variant: "destructive" });
      return false;
    } finally {
      setStudentsSaving(false);
    }
  };

  const updateMutation = useMutation({
    mutationFn: (data: FormState) => axiosInstance.put(`/v1/academic-projects/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academic-projects"] });
      queryClient.invalidateQueries({ queryKey: ["academic-project-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["academic-projects-stats"] });
      toast({ title: "Project saved successfully" });
      navigate(`/academic-project/${id}`, { replace: true });
    },
    onError: (err: Error) => {
      toast({ title: "Update failed", description: err?.message, variant: "destructive" });
    },
  });

  const [overallSaving, setOverallSaving] = useState(false);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form?.projectTitle?.trim()) {
      toast({ title: "Project Title is required", variant: "destructive" });
      return;
    }
    if (form?.guide_email?.trim() && !form.guide_email.trim().toLowerCase().endsWith("@vnrvjiet.in")) {
      toast({ title: "Guide email must be a @vnrvjiet.in address", variant: "destructive" });
      return;
    }
    setOverallSaving(true);
    // Save team first
    const teamOk = await saveStudentChanges();
    if (!teamOk) { setOverallSaving(false); return; }
    // Then save project metadata
    updateMutation.mutate({
      ...form,
      demo_url: (form.demo_type === "youtube" || form.demo_type === "drive") ? form.demo_url : "",
      demo_file_url: form.demo_type === "file" ? form.demo_file_url : "",
    });
    setOverallSaving(false);
  };

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-2xl">
        <div className="h-8 rounded-lg animate-pulse bg-muted w-48" />
        <div className="h-64 rounded-xl animate-pulse bg-muted" />
      </div>
    );
  }

  if (!project || !form) {
    return (
      <div className="text-center py-16 max-w-2xl">
        <p className="text-muted-foreground">Project not found</p>
        <Link to="/academic-projects" className="mt-3 inline-block text-sm text-primary">← Back to Academic Projects</Link>
      </div>
    );
  }

  // Permission: admin always; faculty only if assigned as guide; student only if in team
  const editGuideEmail = project.guide_email ?? project.guideEmail ?? null;
  const isGuide = isFaculty && !!editGuideEmail && user?.email?.toLowerCase() === editGuideEmail.toLowerCase();
  const userRollNo = user?.email?.split("@")[0]?.toLowerCase() ?? null;
  const isStudentInTeam = isStudent && !!userRollNo && project.students.some(
    (s) => s.rollNo?.toLowerCase() === userRollNo
  );
  if (!isAdmin && !isGuide && !isStudentInTeam) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Access denied. Only the project guide or team members can edit this project.</p>
        <Link to={`/academic-project/${id}`} className="mt-3 inline-block text-sm text-primary">← Back to Project</Link>
      </div>
    );
  }

  const setField = <K extends keyof FormState>(key: K) => (value: FormState[K]) =>
    setForm((prev) => prev ? { ...prev, [key]: value } : prev);

  return (
    <div className="space-y-6 max-w-2xl">
      <button type="button" onClick={() => navigate(`/academic-project/${id}`, { replace: true })}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground bg-transparent border-0 p-0 cursor-pointer">
        <ArrowLeft size={15} /> Back to Project
      </button>

      {/* Header */}
      <div className="rounded-xl p-5 flex items-center gap-3" style={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB" }}>
        <div className="flex items-center justify-center rounded-lg shrink-0" style={{ width: 44, height: 44, backgroundColor: "#DBEAFE" }}>
          <GraduationCap size={22} style={{ color: "#2563EB" }} />
        </div>
        <div>
          <h1 className="text-lg font-bold" style={{ color: "#111827" }}>Edit Academic Project</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Batch {project.batchNo ?? "—"} · {project.academicYear ?? "—"}</p>
        </div>
      </div>

      <form onSubmit={handleSaveAll} className="space-y-6">
        {/* Section 1: Basic Info */}
        <SectionCard title="Project Details">
          <Field label="Project Title *" value={form.projectTitle} onChange={setField("projectTitle") as (v: string) => void} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Guide Name" value={form.guideName} onChange={setField("guideName") as (v: string) => void} />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">Guide Email <span className="normal-case font-normal">(@vnrvjiet.in)</span></label>
              <input type="email" value={form.guide_email} onChange={(e) => setField("guide_email")(e.target.value as unknown as string & string[] & boolean)}
                placeholder="guidename@vnrvjiet.in"
                className="w-full text-sm rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 border border-input bg-background"
                style={{ color: "#111827" }} />
            </div>
          </div>
          <Field label="Project Domain" value={form.projectDomain} onChange={setField("projectDomain") as (v: string) => void} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Academic Year" value={form.academicYear} onChange={setField("academicYear") as (v: string) => void} />
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wide">Branch</label>
              <select value={form.branch} onChange={(e) => setField("branch")(e.target.value)} className="w-full text-sm border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white" style={{ color: "#111827" }}>
                <option value="">— Select Branch —</option>
                {BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wide">Project Source</label>
              <select value={form.project_source} onChange={(e) => setField("project_source")(e.target.value)} className="w-full text-sm border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white" style={{ color: "#111827" }}>
                {PROJECT_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wide">Project Type</label>
              <select value={form.project_type} onChange={(e) => setField("project_type")(e.target.value)} className="w-full text-sm border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-200 bg-white" style={{ color: "#111827" }}>
                <option value="">— Select Type —</option>
                {PROJECT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input type="checkbox" checked={form.willing_to_mentor} onChange={(e) => setField("willing_to_mentor")(e.target.checked as unknown as boolean & string & string[])} className="w-4 h-4 rounded accent-blue-600" />
            <span className="text-sm text-gray-700 flex items-center gap-1.5">
              <Heart size={13} className="text-rose-500" />
              Team willing to mentor future students
            </span>
          </label>
        </SectionCard>

        {/* Section 2: Rich Content */}
        <SectionCard title="Project Content">
          <TextareaField label={`Abstract (${form.abstract.length} chars)`} value={form.abstract} onChange={setField("abstract") as (v: string) => void} rows={4} />
          <TextareaField label="Problem Statement" value={form.problem_statement} onChange={setField("problem_statement") as (v: string) => void} rows={3} />
          <TagField label="Tech Stack" tags={form.tech_stack} onChange={setField("tech_stack") as (v: string[]) => void} placeholder="e.g. React, Python…" />
          <TagField label="Keywords" tags={form.keywords} onChange={setField("keywords") as (v: string[]) => void} placeholder="e.g. NLP, IoT…" />
        </SectionCard>

        {/* Section 3: Links */}
        <SectionCard title="Links & Files">
          <Field label="GitHub URL" value={form.github_url} onChange={setField("github_url") as (v: string) => void} />
          <FileUploadField label="Project Report (PDF)" value={form.pdf_url} onValue={setField("pdf_url") as (v: string) => void}
            accept=".pdf,application/pdf" hint="Upload a PDF — stored on server permanently. Or paste a URL." maxMB={50} />
          {/* Demo section — exclusive type selector */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Demo</p>
            <div className="flex items-center gap-5 flex-wrap">
              {DEMO_TYPES.map((dt) => (
                <label key={dt.value} className="flex items-center gap-1.5 cursor-pointer text-xs">
                  <input type="radio" name="demo_type_edit" value={dt.value}
                    checked={form.demo_type === dt.value}
                    onChange={() => {
                      setField("demo_type")(dt.value as unknown as string & string[] & boolean);
                      setField("demo_url")("" as unknown as string & string[] & boolean);
                      setField("demo_file_url")("" as unknown as string & string[] & boolean);
                    }}
                    className="accent-blue-600" />
                  <span className="text-gray-600">{dt.label}</span>
                </label>
              ))}
              {form.demo_type && (
                <button type="button" onClick={() => {
                  setField("demo_type")("" as unknown as string & string[] & boolean);
                  setField("demo_url")("" as unknown as string & string[] & boolean);
                  setField("demo_file_url")("" as unknown as string & string[] & boolean);
                }} className="text-[10px] text-gray-400 hover:text-gray-600">✕ Clear</button>
              )}
            </div>
            {(form.demo_type === "youtube" || form.demo_type === "drive") && (
              <div className="space-y-1">
                <label className="text-[10px] text-gray-500">{form.demo_type === "youtube" ? "YouTube URL" : "Google Drive link"}</label>
                <Field label="" value={form.demo_url} onChange={setField("demo_url") as (v: string) => void} />
              </div>
            )}
            {form.demo_type === "file" && (
              <FileUploadField label="Demo File (APK, ZIP, video — max 100 MB)" value={form.demo_file_url}
                onValue={setField("demo_file_url") as (v: string) => void}
                accept=".apk,.zip,.mp4,video/*,application/zip" maxMB={100} />
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-4">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">Runbook</label>
              <div className="flex items-center gap-4 text-xs">
                {[{ value: "inline", label: "Inline text" }, { value: "github", label: "GitHub MD URL" }].map((rt) => (
                  <label key={rt.value} className="flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" name="runbook_type_edit" value={rt.value} checked={form.runbook_type === rt.value}
                      onChange={() => setField("runbook_type")(rt.value as unknown as string & string[] & boolean)} className="accent-blue-600" />
                    <span className="text-gray-600">{rt.label}</span>
                  </label>
                ))}
              </div>
            </div>
            {form.runbook_type === "inline" ? (
              <TextareaField label="" value={form.runbook} onChange={setField("runbook") as (v: string) => void} rows={3} />
            ) : (
              <Field label="" value={form.runbook} onChange={setField("runbook") as (v: string) => void} />
            )}
          </div>
        </SectionCard>

        {/* Students (editable) */}
        <div className="rounded-xl p-5 space-y-4" style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF" }}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold upper-case tracking-wide text-gray-700">
              Team Members ({(editableStudents ?? []).filter((s) => !s._toDelete).length})
            </h2>
            <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={addStudentToEdit}>
              <Plus size={13} /> Add Student
            </Button>
          </div>
          {(editableStudents ?? []).filter((s) => !s._toDelete).map((s, idx) => (
            <div key={s._key} className="rounded-lg p-3 space-y-3" style={{ border: "1px solid #F3F4F6", backgroundColor: "#FAFAFA" }}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500">Student {idx + 1}</span>
                <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-500 hover:bg-red-50"
                  onClick={() => removeStudentFromEdit(s._key)}>
                  <Trash2 size={13} />
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Input value={s.rollNo} onChange={(e) => updateStudentField(s._key, "rollNo", e.target.value)} placeholder="Roll No." />
                <Input value={s.studentName} onChange={(e) => updateStudentField(s._key, "studentName", e.target.value)} placeholder="Student Name" />
                <Input value={s.section} onChange={(e) => updateStudentField(s._key, "section", e.target.value)} placeholder="Section" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input type="email" value={s.personalEmail} onChange={(e) => updateStudentField(s._key, "personalEmail", e.target.value)} placeholder="Personal Email" />
                <Input type="tel" value={s.phone} onChange={(e) => updateStudentField(s._key, "phone", e.target.value)} placeholder="Phone" />
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="outline" onClick={() => navigate(`/academic-project/${id}`, { replace: true })}>Cancel</Button>
          <Button type="submit" disabled={updateMutation.isPending || studentsSaving || overallSaving} className="gap-2">
            <Save className="h-4 w-4" />
            {(updateMutation.isPending || studentsSaving || overallSaving) ? "Saving…" : "Save All Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
