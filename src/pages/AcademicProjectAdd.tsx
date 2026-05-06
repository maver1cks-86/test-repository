import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import axiosInstance from "@/services/api";
import { useToast } from "@/components/ui/use-toast";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowLeft, GraduationCap, Plus, Trash2, X, Upload, CheckCircle2, Heart } from "lucide-react";

const BRANCHES = ["CSE", "CSBS", "IT", "AIML", "IOT", "RAI", "DS", "CYS", "AIDS", "EEE", "AE", "ME", "CE", "EIE", "ECE", "BT"];
const ACADEMIC_YEARS = ["2025-26", "2024-25", "2023-24", "2022-23", "2021-22", "2020-21", "2019-20"];
const PROJECT_TYPES = ["Research", "Application", "Prototype"];
const PROJECT_SOURCES = ["Major Project", "Minor Project", "Course Project", "Field Project"];
const DEMO_TYPES = [
  { value: "youtube", label: "YouTube link" },
  { value: "file", label: "Upload file" },
  { value: "drive", label: "Drive link" },
];

interface StudentRow {
  rollNo: string;
  studentName: string;
  section: string;
  personalEmail: string;
  phone: string;
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl p-5 space-y-4" style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF", "--border": "214 20% 72%", "--input": "214 20% 72%", "--background": "0 0% 100%" } as React.CSSProperties}>
      <h2 className="font-semibold text-sm text-gray-800 uppercase tracking-wide">{title}</h2>
      {children}
    </div>
  );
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
      <label className="text-xs font-medium text-gray-600">{label}</label>
      {hint && <p className="text-[10px] text-gray-400">{hint}</p>}
      <div className="flex items-center gap-2 flex-wrap">
        <label className="cursor-pointer">
          <input type="file" accept={accept} onChange={handleFile} className="hidden" disabled={uploading} />
          <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border font-medium transition ${uploading ? "opacity-60" : "hover:bg-muted"}`}>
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
          placeholder="https://…" className="flex-1 text-xs border border-input rounded px-2 py-1.5 outline-none focus:ring-1 focus:ring-ring bg-background" />
      </div>
    </div>
  );
}

function TagInput({
  label,
  tags,
  onChange,
  placeholder,
}: {
  label: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
}) {
  const [input, setInput] = useState("");

  const add = () => {
    const val = input.trim().replace(/,+$/, "").trim();
    if (val && !tags.includes(val)) onChange([...tags, val]);
    setInput("");
  };

  const remove = (tag: string) => onChange(tags.filter((t) => t !== tag));

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-gray-600">{label}</label>
      <div className="flex flex-wrap gap-1.5 min-h-9 p-1.5 border border-input rounded-md bg-background">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-medium"
          >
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
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
            if (e.key === "Backspace" && !input && tags.length > 0) {
              onChange(tags.slice(0, -1));
            }
          }}
          onBlur={add}
          placeholder={tags.length === 0 ? placeholder : ""}
          className="flex-1 min-w-24 text-xs outline-none bg-transparent"
        />
      </div>
      <p className="text-[10px] text-gray-400">Press Enter, comma, or Tab to add</p>
    </div>
  );
}

export default function AcademicProjectAdd() {
  const navigate = useNavigate();
  const { toast } = useToast();

  // Basic info
  const [projectTitle, setProjectTitle] = useState("");
  const [guideName, setGuideName] = useState("");
  const [projectDomain, setProjectDomain] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [branch, setBranch] = useState("");
  const [btech, setBtech] = useState("");
  const [batchNo, setBatchNo] = useState("");
  const [projectType, setProjectType] = useState("");

  // Rich content
  const [abstract, setAbstract] = useState("");
  const [problemStatement, setProblemStatement] = useState("");
  const [techStack, setTechStack] = useState<string[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);

  // Links
  const [githubUrl, setGithubUrl] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [runbook, setRunbook] = useState("");

  // New fields
  const [guideEmail, setGuideEmail] = useState("");
  const [projectSource, setProjectSource] = useState("Major Project");
  const [demoType, setDemoType] = useState(""); // "" | "youtube" | "file" | "drive"

  // Mentor flag
  const [willingToMentor, setWillingToMentor] = useState(false);

  // Runbook
  const [runbookType, setRunbookType] = useState("inline");

  // Demo file upload
  const [demoFileUrl, setDemoFileUrl] = useState("");

  // Students
  const [students, setStudents] = useState<StudentRow[]>([
    { rollNo: "", studentName: "", section: "", personalEmail: "", phone: "" },
  ]);

  const [saving, setSaving] = useState(false);

  const addStudentRow = () =>
    setStudents((prev) => [...prev, { rollNo: "", studentName: "", section: "", personalEmail: "", phone: "" }]);

  const removeStudentRow = (index: number) =>
    setStudents((prev) => prev.filter((_, i) => i !== index));

  const updateStudent = (index: number, field: keyof StudentRow, value: string) =>
    setStudents((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectTitle.trim()) {
      toast({ title: "Project title is required", variant: "destructive" });
      return;
    }
    if (guideEmail.trim() && !guideEmail.trim().toLowerCase().endsWith("@vnrvjiet.in")) {
      toast({ title: "Guide email must be a @vnrvjiet.in address", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        projectTitle: projectTitle.trim(),
        guideName: guideName.trim() || undefined,
        projectDomain: projectDomain.trim() || undefined,
        academicYear: academicYear || undefined,
        branch: branch || undefined,
        btech: btech.trim() || undefined,
        batchNo: batchNo ? parseInt(batchNo) : undefined,
        project_type: projectType || undefined,
        willing_to_mentor: willingToMentor,
        abstract: abstract.trim() || undefined,
        problem_statement: problemStatement.trim() || undefined,
        tech_stack: techStack.length > 0 ? techStack : undefined,
        keywords: keywords.length > 0 ? keywords : undefined,
        guide_email: guideEmail.trim() || undefined,
        project_source: projectSource,
        demo_type: demoType || undefined,
        github_url: githubUrl.trim() || undefined,
        demo_url: (demoType === "youtube" || demoType === "drive") ? (demoUrl.trim() || undefined) : undefined,
        demo_file_url: demoType === "file" ? (demoFileUrl.trim() || undefined) : undefined,
        pdf_url: pdfUrl.trim() || undefined,
        runbook: runbook.trim() || undefined,
        runbook_type: runbookType,
        students: students
          .filter((s) => s.rollNo.trim() || s.studentName.trim())
          .map((s) => ({
            rollNo: s.rollNo.trim() || null,
            studentName: s.studentName.trim() || null,
            section: s.section.trim() || null,
            personalEmail: s.personalEmail.trim() || null,
            phone: s.phone.trim() || null,
          })),
      };

      await axiosInstance.post("/v1/academic-projects", payload);
      toast({ title: "Academic project added successfully" });
      navigate("/academic-projects");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create project";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageWrapper>
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <Link to="/academic-projects">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
        </Button>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10">
            <GraduationCap size={18} className="text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Add Academic Project</h1>
            <p className="text-xs text-gray-500">Create a new B.Tech major project entry</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
        {/* Section 1: Basic Info */}
        <SectionCard title="Project Details">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600">Project Title *</label>
            <Input value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} placeholder="Enter project title" required />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Guide Name</label>
              <Input value={guideName} onChange={(e) => setGuideName(e.target.value)} placeholder="Guide / supervisor name" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Guide Email <span className="text-gray-400">(must be @vnrvjiet.in)</span></label>
              <Input value={guideEmail} onChange={(e) => setGuideEmail(e.target.value)} placeholder="guidename@vnrvjiet.in" type="email" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600">Project Domain</label>
            <Input value={projectDomain} onChange={(e) => setProjectDomain(e.target.value)} placeholder="e.g. Machine Learning, IoT" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Branch</label>
              <select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Select Branch</option>
                {BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Academic Year</label>
              <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Select Year</option>
                {ACADEMIC_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Project Source</label>
              <select value={projectSource} onChange={(e) => setProjectSource(e.target.value)} className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm">
                {PROJECT_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Project Type</label>
              <select value={projectType} onChange={(e) => setProjectType(e.target.value)} className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Select Type</option>
                {PROJECT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Degree Type</label>
              <select value={btech} onChange={(e) => setBtech(e.target.value)} className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Select Degree</option>
                <option value="B.Tech">B.Tech</option>
                <option value="M.Tech">M.Tech</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Batch No.</label>
              <Input type="number" value={batchNo} onChange={(e) => setBatchNo(e.target.value)} placeholder="e.g. 1" min={1} />
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input type="checkbox" checked={willingToMentor} onChange={(e) => setWillingToMentor(e.target.checked)} className="w-4 h-4 rounded accent-blue-600" />
            <span className="text-sm text-gray-700 flex items-center gap-1.5">
              <Heart size={13} className="text-rose-500" />
              Team is willing to guide future students who want to take this project forward
            </span>
          </label>
        </SectionCard>

        {/* Section 2: Rich Content */}
        <SectionCard title="Project Content">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600">
              Abstract <span className="text-gray-400">({abstract.length} chars)</span>
            </label>
            <textarea
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              placeholder="Briefly describe the project objectives and outcomes..."
              rows={4}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600">Problem Statement</label>
            <textarea
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              placeholder="What problem does this project solve?"
              rows={3}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <TagInput label="Tech Stack" tags={techStack} onChange={setTechStack} placeholder="e.g. React, Python, TensorFlow…" />
          <TagInput label="Keywords" tags={keywords} onChange={setKeywords} placeholder="e.g. NLP, Computer Vision…" />
        </SectionCard>

        {/* Section 3: Links */}
        <SectionCard title="Links & Files">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600">GitHub Repository URL</label>
            <Input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder="https://github.com/user/repo" type="url" />
          </div>

          {/* PDF Report Upload */}
          <FileUploadField
            label="Project Report (PDF)"
            value={pdfUrl}
            onValue={setPdfUrl}
            accept=".pdf,application/pdf"
            hint="Upload the PDF report — files are stored on the server (no expiry). Or paste an existing URL."
            maxMB={50}
          />

          {/* Demo section — exclusive type selector */}
          <div className="space-y-3">
            <p className="text-xs font-medium text-gray-600">Demo</p>
            <div className="flex items-center gap-5 flex-wrap">
              {DEMO_TYPES.map((dt) => (
                <label key={dt.value} className="flex items-center gap-1.5 cursor-pointer text-xs">
                  <input type="radio" name="demo_type_add" value={dt.value} checked={demoType === dt.value}
                    onChange={() => { setDemoType(dt.value); setDemoUrl(""); setDemoFileUrl(""); }}
                    className="accent-blue-600" />
                  <span className="text-gray-600">{dt.label}</span>
                </label>
              ))}
              {demoType && (
                <button type="button" onClick={() => { setDemoType(""); setDemoUrl(""); setDemoFileUrl(""); }}
                  className="text-[10px] text-gray-400 hover:text-gray-600">✕ Clear</button>
              )}
            </div>
            {demoType === "youtube" && (
              <div className="space-y-1">
                <label className="text-[10px] text-gray-500">YouTube URL</label>
                <Input value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=…" />
              </div>
            )}
            {demoType === "drive" && (
              <div className="space-y-1">
                <label className="text-[10px] text-gray-500">Google Drive link</label>
                <Input value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/…" />
              </div>
            )}
            {demoType === "file" && (
              <FileUploadField
                label="Demo File (APK, ZIP, video — max 100 MB)"
                value={demoFileUrl}
                onValue={setDemoFileUrl}
                accept=".apk,.zip,.mp4,video/*,application/zip,application/vnd.android.package-archive"
                hint="Uploaded files are stored permanently on the server."
                maxMB={100}
              />
            )}
          </div>

          {/* Runbook with type toggle */}
          <div className="space-y-2">
            <div className="flex items-center gap-4">
              <label className="text-xs font-medium text-gray-600">Setup / Runbook</label>
              <div className="flex items-center gap-4 text-xs">
                {[{ value: "inline", label: "Inline text" }, { value: "github", label: "GitHub MD URL" }].map((rt) => (
                  <label key={rt.value} className="flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" name="runbook_type_add" value={rt.value} checked={runbookType === rt.value} onChange={() => setRunbookType(rt.value)} className="accent-blue-600" />
                    <span className="text-gray-600">{rt.label}</span>
                  </label>
                ))}
              </div>
            </div>
            {runbookType === "inline" ? (
              <textarea value={runbook} onChange={(e) => setRunbook(e.target.value)} rows={4}
                placeholder="Step-by-step setup/run instructions…"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
            ) : (
              <Input value={runbook} onChange={(e) => setRunbook(e.target.value)}
                placeholder="https://github.com/user/repo/blob/main/README.md" type="url" />
            )}
          </div>
        </SectionCard>

        {/* Section 4: Students */}
        <div className="rounded-xl p-5 space-y-4" style={{ border: "1px solid #E5E7EB", backgroundColor: "#FFFFFF", "--border": "214 20% 72%", "--input": "214 20% 72%", "--background": "0 0% 100%" } as React.CSSProperties}>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm text-gray-800 uppercase tracking-wide">Students ({students.length})</h2>
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={addStudentRow}>
              <Plus className="h-3.5 w-3.5" /> Add Student
            </Button>
          </div>
          <div className="space-y-4">
            {students.map((s, idx) => (
              <div key={idx} className="rounded-lg p-3 space-y-3" style={{ border: "1px solid #F3F4F6", backgroundColor: "#FAFAFA" }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500">Student {idx + 1}</span>
                  {students.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-500 hover:bg-red-50" onClick={() => removeStudentRow(idx)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Input value={s.rollNo} onChange={(e) => updateStudent(idx, "rollNo", e.target.value)} placeholder="Roll No." />
                  <Input value={s.studentName} onChange={(e) => updateStudent(idx, "studentName", e.target.value)} placeholder="Student Name" />
                  <Input value={s.section} onChange={(e) => updateStudent(idx, "section", e.target.value)} placeholder="Section" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 font-medium">Personal Email <span className="text-gray-300">(optional)</span></label>
                    <Input type="email" value={s.personalEmail} onChange={(e) => updateStudent(idx, "personalEmail", e.target.value)} placeholder="student@gmail.com" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-gray-400 font-medium">Phone <span className="text-gray-300">(optional)</span></label>
                    <Input type="tel" value={s.phone} onChange={(e) => updateStudent(idx, "phone", e.target.value)} placeholder="9XXXXXXXXX" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 justify-end">
          <Button type="button" variant="outline" onClick={() => navigate("/academic-projects")}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Add Project"}</Button>
        </div>
      </form>
    </PageWrapper>
  );
}
