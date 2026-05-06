import { useState, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Shield } from "lucide-react";
import { researchProjectApi, RESEARCH_PROJECT_BRANCHES } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

const ACADEMIC_YEARS = ["2024-25", "2023-24", "2022-23", "2021-22", "2020-21", "2019-20"];
const STATUSES = ["ongoing", "completed", "upcoming"];

const fieldClass = "w-full px-3 py-2 rounded-lg border text-sm outline-none transition-colors focus:border-blue-400";
const labelClass = "block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1";

export default function ResearchProjectEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    branch: "",
    academic_year: "",
    project_title: "",
    funding_agency: "",
    principal_investigator: "",
    co_investigator: "",
    mou_date: "",
    sanctioned_amount_lakhs: "",
    duration: "",
    status: "ongoing",
  });

  const { data: resp, isLoading } = useQuery({
    queryKey: ["research-project", id],
    queryFn: () => researchProjectApi.getById(id!),
    enabled: !!id,
  });

  const project = resp?.data;

  useEffect(() => {
    if (project) {
      setForm({
        branch: project.branch ?? "",
        academic_year: project.academic_year ?? "",
        project_title: project.project_title ?? "",
        funding_agency: project.funding_agency ?? "",
        principal_investigator: project.principal_investigator ?? "",
        co_investigator: project.co_investigator ?? "",
        mou_date: project.mou_date ?? "",
        sanctioned_amount_lakhs: project.sanctioned_amount_lakhs != null ? String(project.sanctioned_amount_lakhs) : "",
        duration: project.duration ?? "",
        status: project.status ?? "ongoing",
      });
    }
  }, [project]);

  if (!hasRole("admin")) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-500 text-lg">Access denied. Admin role required.</p>
        <Link to="/research" className="text-blue-600 hover:underline mt-4 inline-block">
          Back to Research Projects
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto p-4 sm:p-6 space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
        ))}
      </div>
    );
  }
  if (!project) return <div className="p-6 text-gray-500">Project not found.</div>;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.project_title.trim()) {
      toast({ title: "Validation error", description: "Project title is required.", variant: "destructive" });
      return;
    }
    const amount = form.sanctioned_amount_lakhs === "" ? null : Number(form.sanctioned_amount_lakhs);
    if (amount != null && (!Number.isFinite(amount) || amount < 0)) {
      toast({ title: "Validation error", description: "Sanctioned amount must be a non-negative number.", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const updated = await researchProjectApi.update(id!, {
        branch: form.branch || null,
        academic_year: form.academic_year || null,
        project_title: form.project_title.trim(),
        funding_agency: form.funding_agency.trim() || null,
        principal_investigator: form.principal_investigator.trim() || null,
        co_investigator: form.co_investigator.trim() || null,
        mou_date: form.mou_date || null,
        sanctioned_amount_lakhs: amount,
        duration: form.duration.trim() || null,
        status: form.status.toLowerCase(),
      });
      queryClient.setQueryData(["research-project", id], { success: true, data: updated.data });
      queryClient.invalidateQueries({ queryKey: ["research-projects"] });
      queryClient.invalidateQueries({ queryKey: ["research-project-stats"] });
      toast({ title: "Project updated", description: "The project was updated successfully." });
      navigate(`/research-project/${id}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update project.";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 p-4 sm:p-6">
      <Link
        to={`/research-project/${id}`}
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors no-underline"
      >
        <ArrowLeft size={15} /> Back to Project
      </Link>

      {/* Header */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: "#FFFBEB" }}
          >
            <Pencil size={20} style={{ color: "#D97706" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Edit Research Project</h1>
            <p className="text-sm text-gray-500 mt-0.5 line-clamp-1">{project.project_title}</p>
          </div>
        </div>
        <div
          className="mt-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
          style={{ backgroundColor: "#F0F9FF", color: "#0284C7" }}
        >
          <Shield size={11} /> Admin Operation
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Project Title */}
        <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Project Title</h2>
          <div>
            <label htmlFor="project_title" className={labelClass}>
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="project_title"
              name="project_title"
              value={form.project_title}
              onChange={handleChange}
              required
              placeholder="Enter project title"
              className={fieldClass}
              style={{ borderColor: "#E5E7EB" }}
            />
          </div>
        </div>

        {/* Investigators */}
        <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Investigators</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="principal_investigator" className={labelClass}>Principal Investigator</label>
              <input
                id="principal_investigator"
                name="principal_investigator"
                value={form.principal_investigator}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              />
            </div>
            <div>
              <label htmlFor="co_investigator" className={labelClass}>Co-Investigator</label>
              <input
                id="co_investigator"
                name="co_investigator"
                value={form.co_investigator}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              />
            </div>
          </div>
        </div>

        {/* Funding Details */}
        <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Funding Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="funding_agency" className={labelClass}>Funding Agency</label>
              <input
                id="funding_agency"
                name="funding_agency"
                value={form.funding_agency}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              />
            </div>
            <div>
              <label htmlFor="sanctioned_amount_lakhs" className={labelClass}>Sanctioned Amount (₹ Lakhs)</label>
              <input
                id="sanctioned_amount_lakhs"
                name="sanctioned_amount_lakhs"
                type="number"
                step="0.01"
                value={form.sanctioned_amount_lakhs}
                onChange={handleChange}
                placeholder="e.g. 5.00"
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              />
            </div>
          </div>
        </div>

        {/* Project Details */}
        <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Project Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="branch" className={labelClass}>Branch</label>
              <select
                id="branch"
                name="branch"
                value={form.branch}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              >
                <option value="">Select branch</option>
                {RESEARCH_PROJECT_BRANCHES.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="academic_year" className={labelClass}>Academic Year</label>
              <select
                id="academic_year"
                name="academic_year"
                value={form.academic_year}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              >
                <option value="">Select year</option>
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mou_date" className={labelClass}>MOU Date</label>
              <input
                id="mou_date"
                name="mou_date"
                type="date"
                value={form.mou_date}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              />
            </div>
            <div>
              <label htmlFor="duration" className={labelClass}>Duration</label>
              <input
                id="duration"
                name="duration"
                placeholder="e.g. 2 years, 18 months"
                value={form.duration}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              />
            </div>
            <div>
              <label htmlFor="status" className={labelClass}>Status</label>
              <select
                id="status"
                name="status"
                value={form.status}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white transition-opacity disabled:opacity-60"
            style={{ backgroundColor: "#2563EB" }}
          >
            <Pencil size={14} />
            {submitting ? "Saving…" : "Save Changes"}
          </button>
          <button
            type="button"
            onClick={() => navigate(`/research-project/${id}`)}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold border transition-colors hover:bg-gray-50"
            style={{ borderColor: "#E5E7EB", color: "#374151" }}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
