import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Shield } from "lucide-react";
import axiosInstance from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";

const DEPARTMENTS = ["EIE", "CSE", "ME", "EEE", "CE", "IT", "ECE"];
const STATUSES = ["ongoing", "completed"];

const fieldClass = "w-full px-3 py-2 rounded-lg border text-sm outline-none transition-colors focus:border-blue-400";
const labelClass = "block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1";

interface ProjectFormData {
  title: string;
  principalInvestigator: string;
  coPrincipalInvestigator: string;
  department: string;
  fundingAgency: string;
  startDate: string;
  sanctionedAmount: string;
  duration: string;
  status: string;
}

function normaliseFormStatus(status: string | null | undefined): string {
  const s = String(status ?? "").trim().toLowerCase();
  if (s === "completed") return "completed";
  if (s === "in progress" || s === "ongoing") return "ongoing";
  return "ongoing";
}

export default function ResearchProjectOldEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<ProjectFormData>({
    title: "",
    principalInvestigator: "",
    coPrincipalInvestigator: "",
    department: "",
    fundingAgency: "",
    startDate: "",
    sanctionedAmount: "",
    duration: "",
    status: "ongoing",
  });

  const { data: resp, isLoading } = useQuery({
    queryKey: ["research-proj", id],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: any }>(`/v1/projects/${id}`),
    enabled: !!id,
  });

  useEffect(() => {
    const project = resp?.data;
    if (!project) return;
    setForm({
      title: project.title ?? "",
      principalInvestigator: project.principalInvestigator ?? "",
      coPrincipalInvestigator: project.coPrincipalInvestigator ?? "",
      department: project.department ?? "",
      fundingAgency: project.fundingAgency ?? "",
      startDate: project.startDate ? project.startDate.slice(0, 10) : "",
      sanctionedAmount: project.sanctionedAmount != null ? String(project.sanctionedAmount) : "",
      duration: project.duration ?? "",
      status: normaliseFormStatus(project.status),
    });
  }, [resp]);

  if (!hasRole("admin")) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-500 text-lg">Access denied. Admin role required.</p>
        <Link to="/research" className="text-blue-600 hover:underline mt-4 inline-block">
          Back to Research
        </Link>
      </div>
    );
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast({ title: "Validation error", description: "Project title is required.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      await axiosInstance.put(`/v1/projects/${id}`, {
        title: form.title.trim(),
        principalInvestigator: form.principalInvestigator || null,
        coPrincipalInvestigator: form.coPrincipalInvestigator || null,
        department: form.department || null,
        fundingAgency: form.fundingAgency || null,
        startDate: form.startDate || null,
        sanctionedAmount: form.sanctionedAmount ? parseFloat(form.sanctionedAmount) : null,
        duration: form.duration || null,
        status: form.status || null,
      });
      await queryClient.invalidateQueries({ queryKey: ["research-proj", id] });
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast({ title: "Updated successfully", description: "Project details have been updated." });
      navigate(-1);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update project.";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto p-4 sm:p-6 space-y-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-32 rounded-2xl animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
        ))}
      </div>
    );
  }

  if (!resp?.data) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-500">Project not found.</p>
        <Link to="/research" className="text-blue-600 hover:underline mt-4 inline-block">
          Back to Research
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 p-4 sm:p-6">
      <Link
        to="#"
        onClick={(e) => { e.preventDefault(); navigate(-1); }}
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors no-underline"
      >
        <ArrowLeft size={15} /> Back to Project
      </Link>

      {/* Header */}
      <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: "#FFF7ED" }}
          >
            <Save size={20} style={{ color: "#EA580C" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Edit Research Project</h1>
            <p className="text-sm text-gray-500 mt-0.5">Update the project details below</p>
          </div>
        </div>
        <div
          className="mt-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
          style={{ backgroundColor: "#F0F9FF", color: "#0284C7" }}
        >
          <Shield size={11} /> Admin Operation
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Project Title */}
        <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Project Title</h2>
          <div>
            <label htmlFor="title" className={labelClass}>
              Title <span className="text-red-500">*</span>
            </label>
            <input
              id="title"
              name="title"
              value={form.title}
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
              <label htmlFor="principalInvestigator" className={labelClass}>Principal Investigator</label>
              <input
                id="principalInvestigator"
                name="principalInvestigator"
                value={form.principalInvestigator}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              />
            </div>
            <div>
              <label htmlFor="coPrincipalInvestigator" className={labelClass}>Co-Principal Investigator</label>
              <input
                id="coPrincipalInvestigator"
                name="coPrincipalInvestigator"
                value={form.coPrincipalInvestigator}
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
              <label htmlFor="fundingAgency" className={labelClass}>Funding Agency</label>
              <input
                id="fundingAgency"
                name="fundingAgency"
                value={form.fundingAgency}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              />
            </div>
            <div>
              <label htmlFor="sanctionedAmount" className={labelClass}>Sanctioned Amount (₹ Lakhs)</label>
              <input
                id="sanctionedAmount"
                name="sanctionedAmount"
                type="number"
                step="0.01"
                value={form.sanctionedAmount}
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
              <label htmlFor="department" className={labelClass}>Department</label>
              <select
                id="department"
                name="department"
                value={form.department}
                onChange={handleChange}
                className={fieldClass}
                style={{ borderColor: "#E5E7EB" }}
              >
                <option value="">Select department</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="startDate" className={labelClass}>Start Date</label>
              <input
                id="startDate"
                name="startDate"
                type="date"
                value={form.startDate}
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
                  <option key={s} value={s}>{s === 'ongoing' ? 'Ongoing' : 'Completed'}</option>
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
            <Save size={15} />
            {submitting ? "Saving…" : "Save Changes"}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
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
