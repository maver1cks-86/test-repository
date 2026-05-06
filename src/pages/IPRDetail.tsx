import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { iprApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { useState } from "react";
import {
  ArrowLeft, Pencil, Trash2, ShieldCheck, Calendar,
  User, Building2, FileText, Hash, BookMarked, Clock,
} from "lucide-react";

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status?: string | null }) {
  const map: Record<string, { bg: string; text: string; dot: string }> = {
    filed:     { bg: "#FEF3C7", text: "#D97706", dot: "#D97706" },
    published: { bg: "#DBEAFE", text: "#2563EB", dot: "#2563EB" },
    granted:   { bg: "#DCFCE7", text: "#16A34A", dot: "#16A34A" },
    rejected:  { bg: "#FEE2E2", text: "#DC2626", dot: "#DC2626" },
  };
  const key = (status ?? "").toLowerCase();
  const s = map[key] ?? { bg: "#F3F4F6", text: "#6B7280", dot: "#9CA3AF" };
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold capitalize"
      style={{ backgroundColor: s.bg, color: s.text }}
    >
      <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: s.dot }} />
      {status || "Unknown"}
    </span>
  );
}

// ─── Section Card ─────────────────────────────────────────────────────────────

function SectionCard({
  title,
  icon: Icon,
  iconColor,
  iconBg,
  children,
}: {
  title: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
      <div
        className="flex items-center gap-3 px-5 py-3.5 border-b"
        style={{ backgroundColor: `${iconBg}66` }}
      >
        <div
          className="flex items-center justify-center rounded-lg w-8 h-8"
          style={{ backgroundColor: iconBg }}
        >
          <Icon size={16} style={{ color: iconColor }} />
        </div>
        <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

// ─── Field Row ────────────────────────────────────────────────────────────────

function FieldRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 py-2 border-b last:border-0">
      <span className="text-xs font-medium text-gray-400 uppercase tracking-wide w-full sm:w-40 shrink-0">
        {label}
      </span>
      <span className="text-sm text-gray-800 font-medium break-words">
        {value || <span className="text-gray-400 italic">—</span>}
      </span>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function IPRDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { hasRole } = useAuth();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: resp, isLoading, isError } = useQuery({
    queryKey: ["ipr-detail", id],
    queryFn: () => iprApi.getById(id!),
    enabled: !!id,
  });

  const record = resp?.data;

  const deleteMutation = useMutation({
    mutationFn: () => iprApi.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ipr-list"] });
      queryClient.invalidateQueries({ queryKey: ["ipr-stats"] });
      toast({ title: "IPR deleted successfully" });
      navigate("/ipr");
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err?.message, variant: "destructive" });
      setConfirmDelete(false);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-4xl">
        <div className="h-10 w-48 animate-pulse bg-muted rounded-lg" />
        <div className="h-32 animate-pulse bg-muted rounded-xl" />
        <div className="h-64 animate-pulse bg-muted rounded-xl" />
      </div>
    );
  }

  if (isError || !record) {
    return (
      <div className="text-center py-24">
        <ShieldCheck className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
        <p className="text-lg font-semibold text-gray-700">IPR record not found</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/ipr">Back to IPR Repository</Link>
        </Button>
      </div>
    );
  }

  return (
    <motion.div
      className="space-y-5 max-w-4xl"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      {/* Breadcrumb / Back */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-muted-foreground"
          aria-label="Go back"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
      </div>

      {/* Header card */}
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
            <ShieldCheck className="h-7 w-7 text-white/80 mt-0.5 shrink-0" />
            <div>
              <h1 className="text-xl md:text-2xl font-bold leading-snug">
                {record.title_of_invention || "Untitled Invention"}
              </h1>
              {record.inventors && (
                <p className="text-white/75 text-sm mt-1">
                  Inventors: {record.inventors}
                </p>
              )}
              <div className="mt-2">
                <StatusBadge status={record.status} />
              </div>
            </div>
          </div>

          {hasRole("admin") && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                asChild
                size="sm"
                className="bg-white/20 hover:bg-white/30 text-white border border-white/30 gap-1.5"
              >
                <Link to={`/ipr/${id}/edit`}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Link>
              </Button>
              <Button
                size="sm"
                className="bg-red-500/80 hover:bg-red-500 text-white gap-1.5"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Details sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Identification */}
        <SectionCard
          title="Identification"
          icon={FileText}
          iconColor="#2563EB"
          iconBg="#DBEAFE"
        >
          <FieldRow label="IPR File Number" value={record.ipr_file_number} />
          <FieldRow label="Patent Number"   value={record.patent_number} />
          <FieldRow label="Status"          value={record.status} />
        </SectionCard>

        {/* Organisation */}
        <SectionCard
          title="Organisation"
          icon={Building2}
          iconColor="#7C3AED"
          iconBg="#EDE9FE"
        >
          <FieldRow label="Branch"        value={record.branch} />
          <FieldRow label="Academic Year" value={record.academic_year} />
        </SectionCard>

        {/* Inventors */}
        <SectionCard
          title="Inventors"
          icon={User}
          iconColor="#16A34A"
          iconBg="#DCFCE7"
        >
          <FieldRow label="Inventors" value={record.inventors} />
        </SectionCard>

        {/* Dates */}
        <SectionCard
          title="Important Dates"
          icon={Calendar}
          iconColor="#D97706"
          iconBg="#FEF3C7"
        >
          <FieldRow label="Filing Date"      value={record.filing_date} />
          <FieldRow label="Publication Date" value={record.publication_date} />
        </SectionCard>
      </div>

      {/* Meta */}
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock size={12} />
        <span>Record created: {record.created_at ? new Date(record.created_at).toLocaleString() : "—"}</span>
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
                <h3 className="font-semibold text-gray-900">Delete IPR Record</h3>
                <p className="text-sm text-gray-500">This action cannot be undone.</p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDelete(false)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
