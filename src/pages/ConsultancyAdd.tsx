import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { consultancyApi, ConsultancyRecord } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { ArrowLeft, Save, FolderKanban } from "lucide-react";
import { motion } from "framer-motion";

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUSES = ["Active", "Completed", "Pending"];

// ─── Form Field Component ─────────────────────────────────────────────────────

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputCls =
  "w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all bg-white text-gray-900";
const selectCls = inputCls + " appearance-none cursor-pointer";

// ─── Empty Form ───────────────────────────────────────────────────────────────

const EMPTY_FORM: Omit<ConsultancyRecord, "id" | "created_at"> = {
  project_title: "",
  principal_investigator: "",
  co_investigators: "",
  department: "",
  institute_level: "",
  estimated_amount_lakhs: null,
  received_amount_lakhs: null,
  remarks: "",
  status: "Pending",
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ConsultancyAdd() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { hasRole } = useAuth();

  const [form, setForm] = useState<Omit<ConsultancyRecord, "id" | "created_at">>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Load existing record for edit
  const { data: existingResp, isLoading: loadingRecord } = useQuery({
    queryKey: ["consultancy-detail", id],
    queryFn: () => consultancyApi.getById(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existingResp?.data) {
      const r = existingResp.data;
      setForm({
        project_title: r.project_title ?? "",
        principal_investigator: r.principal_investigator ?? "",
        co_investigators: r.co_investigators ?? "",
        department: r.department ?? "",
        institute_level: r.institute_level ?? "",
        estimated_amount_lakhs: r.estimated_amount_lakhs ?? null,
        received_amount_lakhs: r.received_amount_lakhs ?? null,
        remarks: r.remarks ?? "",
        status: r.status ?? "Pending",
      });
    }
  }, [existingResp]);

  const createMutation = useMutation({
    mutationFn: (data: Omit<ConsultancyRecord, "id" | "created_at">) =>
      consultancyApi.create(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["consultancy-list"] });
      queryClient.invalidateQueries({ queryKey: ["consultancy-metrics"] });
      toast({ title: "Consultancy project created successfully" });
      navigate(`/consultancy-project/${res.data.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Create failed", description: err.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: Partial<ConsultancyRecord>) =>
      consultancyApi.update(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consultancy-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["consultancy-list"] });
      queryClient.invalidateQueries({ queryKey: ["consultancy-metrics"] });
      toast({ title: "Consultancy project updated successfully" });
      navigate(`/consultancy-project/${id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Update failed", description: err.message, variant: "destructive" });
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.project_title.trim()) errs.project_title = "Project title is required";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (isEdit) {
      updateMutation.mutate(form);
    } else {
      createMutation.mutate(form);
    }
  };

  const set = (key: keyof typeof form, value: string | number | null) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  if (!hasRole("admin")) {
    return (
      <PageWrapper>
        <p className="text-center py-20 text-gray-500">Access denied.</p>
      </PageWrapper>
    );
  }

  if (isEdit && loadingRecord) {
    return (
      <PageWrapper>
        <div className="space-y-4 max-w-3xl mx-auto">
          <div className="h-9 w-40 rounded-xl animate-pulse bg-gray-100" />
          <div className="h-96 rounded-2xl animate-pulse bg-gray-100" />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <motion.div
        className="max-w-3xl space-y-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        {/* Back */}
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
        >
          <ArrowLeft size={15} /> Back
        </button>

        {/* Header */}
        <div
          className="rounded-2xl p-6 text-white"
          style={{ background: "linear-gradient(135deg, #1e3a8a 0%, #2563eb 60%, #3b82f6 100%)" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <FolderKanban size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold">
                {isEdit ? "Edit Consultancy Project" : "New Consultancy Project"}
              </h1>
              <p className="text-white/70 text-sm mt-0.5">
                {isEdit ? "Update the details below" : "Fill in the details to create a new record"}
              </p>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 space-y-5">
          <FormField label="Project Title" required>
            <input
              className={inputCls}
              value={form.project_title}
              onChange={(e) => set("project_title", e.target.value)}
              placeholder="Enter project title"
            />
            {errors.project_title && (
              <p className="text-xs text-red-500 mt-1">{errors.project_title}</p>
            )}
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormField label="Principal Investigator">
              <input
                className={inputCls}
                value={form.principal_investigator ?? ""}
                onChange={(e) => set("principal_investigator", e.target.value)}
                placeholder="Name of PI"
              />
            </FormField>

            <FormField label="Co-Investigators">
              <input
                className={inputCls}
                value={form.co_investigators ?? ""}
                onChange={(e) => set("co_investigators", e.target.value)}
                placeholder="Names separated by commas"
              />
            </FormField>

            <FormField label="Department">
              <input
                className={inputCls}
                value={form.department ?? ""}
                onChange={(e) => set("department", e.target.value)}
                placeholder="e.g. CSE, ECE"
              />
            </FormField>

            <FormField label="Institute Level">
              <input
                className={inputCls}
                value={form.institute_level ?? ""}
                onChange={(e) => set("institute_level", e.target.value)}
                placeholder="e.g. Department, Institute"
              />
            </FormField>

            <FormField label="Estimated Amount (Lakhs)">
              <input
                type="number"
                step="0.01"
                min="0"
                className={inputCls}
                value={form.estimated_amount_lakhs ?? ""}
                onChange={(e) =>
                  set("estimated_amount_lakhs", e.target.value === "" ? null : parseFloat(e.target.value))
                }
                placeholder="0.00"
              />
            </FormField>

            <FormField label="Received Amount (Lakhs)">
              <input
                type="number"
                step="0.01"
                min="0"
                className={inputCls}
                value={form.received_amount_lakhs ?? ""}
                onChange={(e) =>
                  set("received_amount_lakhs", e.target.value === "" ? null : parseFloat(e.target.value))
                }
                placeholder="0.00"
              />
            </FormField>

            <FormField label="Status">
              <select
                className={selectCls}
                value={form.status ?? "Pending"}
                onChange={(e) => set("status", e.target.value)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Remarks">
            <textarea
              className={inputCls}
              rows={3}
              value={form.remarks ?? ""}
              onChange={(e) => set("remarks", e.target.value)}
              placeholder="Any additional remarks..."
            />
          </FormField>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2 rounded-lg text-sm border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50 transition"
              style={{ backgroundColor: "#2563EB" }}
            >
              <Save size={14} />
              {isPending ? (isEdit ? "Updating…" : "Creating…") : (isEdit ? "Update" : "Create")}
            </button>
          </div>
        </form>
      </motion.div>
    </PageWrapper>
  );
}
