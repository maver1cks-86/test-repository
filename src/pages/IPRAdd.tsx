import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { iprApi, IPRRecord } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ArrowLeft, Save, ShieldCheck } from "lucide-react";

// ─── Constants ────────────────────────────────────────────────────────────────

const BRANCHES = ["CSE", "ECE", "EEE", "ME", "IT", "CE", "H&S"];
const STATUSES = ["Filed", "Published", "Granted", "Rejected"];
const ACADEMIC_YEARS = [
  "2024-25", "2023-24", "2022-23", "2021-22", "2020-21", "2019-20",
];

// ─── Form Field Components ────────────────────────────────────────────────────

function FormField({
  label,
  required,
  children,
  error,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  error?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

const inputCls =
  "w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all bg-white text-gray-900";
const selectCls = inputCls + " appearance-none cursor-pointer";

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function IPRAdd() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { hasRole } = useAuth();

  // Form state
  const [form, setForm] = useState<Omit<IPRRecord, "id" | "created_at">>({
    branch: "",
    academic_year: "",
    inventors: "",
    title_of_invention: "",
    ipr_file_number: "",
    filing_date: "",
    publication_date: "",
    patent_number: "",
    status: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Load existing record for edit mode
  const { data: existingResp, isLoading: loadingExisting } = useQuery({
    queryKey: ["ipr-detail", id],
    queryFn: () => iprApi.getById(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    const existing = existingResp?.data;
    if (existing) {
      setForm({
        branch: existing.branch ?? "",
        academic_year: existing.academic_year ?? "",
        inventors: existing.inventors ?? "",
        title_of_invention: existing.title_of_invention ?? "",
        ipr_file_number: existing.ipr_file_number ?? "",
        filing_date: existing.filing_date ?? "",
        publication_date: existing.publication_date ?? "",
        patent_number: existing.patent_number ?? "",
        status: existing.status ?? "",
      });
    }
  }, [existingResp]);

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: typeof form) => iprApi.create(data),
    onSuccess: (resp) => {
      queryClient.invalidateQueries({ queryKey: ["ipr-list"] });
      queryClient.invalidateQueries({ queryKey: ["ipr-stats"] });
      toast({ title: "IPR created successfully" });
      navigate(`/ipr/${resp?.data?.id ?? ""}`);
    },
    onError: (err: Error) => {
      toast({ title: "Create failed", description: err?.message, variant: "destructive" });
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: (data: typeof form) => iprApi.update(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ipr-list"] });
      queryClient.invalidateQueries({ queryKey: ["ipr-detail", id] });
      toast({ title: "IPR updated successfully" });
      navigate(`/ipr/${id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Update failed", description: err?.message, variant: "destructive" });
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  const set = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const { [key]: _, ...rest } = prev;
        return rest;
      });
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!form.title_of_invention?.trim()) {
      newErrors.title_of_invention = "Title of Invention is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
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

  // Access guard
  if (!hasRole("admin")) {
    return (
      <div className="text-center py-24">
        <ShieldCheck className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
        <p className="text-lg font-semibold text-gray-700">Admin access required</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/ipr">Back to IPR Repository</Link>
        </Button>
      </div>
    );
  }

  if (isEdit && loadingExisting) {
    return (
      <div className="space-y-4 max-w-3xl">
        <div className="h-10 w-48 animate-pulse bg-muted rounded-lg" />
        <div className="h-64 animate-pulse bg-muted rounded-xl" />
      </div>
    );
  }

  return (
    <motion.div
      className="space-y-5 max-w-3xl"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      {/* Back */}
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
          <Link to={isEdit ? `/ipr/${id}` : "/ipr"}>
            <ArrowLeft className="h-4 w-4" />
            {isEdit ? "Back to Details" : "IPR Repository"}
          </Link>
        </Button>
      </div>

      {/* Header */}
      <div
        className="rounded-xl px-6 py-5 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 60%, #3B82F6 100%)" }}
      >
        <div
          className="absolute -right-8 -top-8 rounded-full opacity-10"
          style={{ width: 160, height: 160, backgroundColor: "white" }}
        />
        <div className="relative flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-white/80 shrink-0" />
          <div>
            <h1 className="text-xl font-bold">
              {isEdit ? "Edit IPR Record" : "Add New IPR Record"}
            </h1>
            <p className="text-white/70 text-sm mt-0.5">
              {isEdit
                ? "Update the details of this IPR entry"
                : "Fill in the details to add a new IPR entry"}
            </p>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border shadow-sm p-6 space-y-5">
        {/* Row 1 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Branch">
            <select
              value={form.branch ?? ""}
              onChange={(e) => set("branch", e.target.value)}
              className={selectCls}
            >
              <option value="">Select Branch</option>
              {BRANCHES.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Academic Year">
            <select
              value={form.academic_year ?? ""}
              onChange={(e) => set("academic_year", e.target.value)}
              className={selectCls}
            >
              <option value="">Select Year</option>
              {ACADEMIC_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Title */}
        <FormField label="Title of Invention" required error={errors.title_of_invention}>
          <input
            type="text"
            value={form.title_of_invention ?? ""}
            onChange={(e) => set("title_of_invention", e.target.value)}
            placeholder="Enter title of invention"
            className={inputCls + (errors.title_of_invention ? " border-red-400" : "")}
          />
        </FormField>

        {/* Inventors */}
        <FormField label="Inventors">
          <textarea
            rows={3}
            value={form.inventors ?? ""}
            onChange={(e) => set("inventors", e.target.value)}
            placeholder="List all inventors (comma separated)"
            className={inputCls + " resize-none"}
          />
        </FormField>

        {/* Row 2 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="IPR File Number">
            <input
              type="text"
              value={form.ipr_file_number ?? ""}
              onChange={(e) => set("ipr_file_number", e.target.value)}
              placeholder="e.g. 202141001234"
              className={inputCls}
            />
          </FormField>

          <FormField label="Patent Number">
            <input
              type="text"
              value={form.patent_number ?? ""}
              onChange={(e) => set("patent_number", e.target.value)}
              placeholder="e.g. IN123456"
              className={inputCls}
            />
          </FormField>
        </div>

        {/* Status */}
        <FormField label="Status">
          <select
            value={form.status ?? ""}
            onChange={(e) => set("status", e.target.value)}
            className={selectCls}
          >
            <option value="">Select Status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </FormField>

        {/* Row 3 — Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Filing Date">
            <input
              type="date"
              value={form.filing_date ?? ""}
              onChange={(e) => set("filing_date", e.target.value)}
              className={inputCls}
            />
          </FormField>

          <FormField label="Publication Date">
            <input
              type="date"
              value={form.publication_date ?? ""}
              onChange={(e) => set("publication_date", e.target.value)}
              className={inputCls}
            />
          </FormField>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-2 border-t">
          <Button
            type="submit"
            disabled={isPending}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {isPending ? "Saving…" : isEdit ? "Save Changes" : "Create IPR"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(isEdit ? `/ipr/${id}` : "/ipr")}
            disabled={isPending}
          >
            Cancel
          </Button>
        </div>
      </form>
    </motion.div>
  );
}
