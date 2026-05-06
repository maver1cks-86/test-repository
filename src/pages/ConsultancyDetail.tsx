import { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { consultancyApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import {
  ArrowLeft, Pencil, Trash2, Banknote, Building2, User, Users,
  FileText, Calendar, Activity,
} from "lucide-react";
import { motion } from "framer-motion";
import { ConsultancyRecord } from "@/services/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
// ─── Status Badge ─────────────────────────────────────────────────────────────

const statusStyles: Record<string, { bg: string; text: string; dot: string }> = {
  active:    { bg: "#DCFCE7", text: "#16A34A", dot: "#16A34A" },
  completed: { bg: "#DBEAFE", text: "#2563EB", dot: "#2563EB" },
  pending:   { bg: "#FEF3C7", text: "#D97706", dot: "#D97706" },
};

function StatusBadge({ status }: { status?: string | null }) {
  const key = (status || "").toLowerCase();
  const s = statusStyles[key] ?? { bg: "#F3F4F6", text: "#6B7280", dot: "#9CA3AF" };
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
    <div className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100">
        <div
          className="flex items-center justify-center rounded-lg w-8 h-8"
          style={{ backgroundColor: iconBg }}
        >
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

function StatChip({
  icon: Icon,
  label,
  value,
  color,
  bg,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
  bg: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl p-4" style={{ backgroundColor: bg }}>
      <div
        className="flex items-center justify-center rounded-lg w-10 h-10"
        style={{ backgroundColor: `${color}22` }}
      >
        <Icon size={18} style={{ color }} />
      </div>
      <div>
        <p className="text-lg font-bold text-gray-900 leading-tight">{value}</p>
        <p className="text-xs text-gray-500">{label}</p>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ConsultancyDetail() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: resp, isLoading } = useQuery({
    queryKey: ["consultancy-detail", id],
    queryFn: () => consultancyApi.getById(id!),
    enabled: !!id,
  });

  const deleteMutation = useMutation({
    mutationFn: () => consultancyApi.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consultancy-list"] });
      queryClient.invalidateQueries({ queryKey: ["consultancy-metrics"] });
      toast({ title: "Consultancy record deleted successfully" });
      navigate("/consultancy");
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err?.message, variant: "destructive" });
      setConfirmDelete(false);
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-5 max-w-5xl mx-auto">
        <div className="h-9 rounded-xl animate-pulse bg-gray-100 w-40" />
        <div className="h-40 rounded-2xl animate-pulse bg-gray-100" />
        <div className="grid grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl animate-pulse bg-gray-100" />
          ))}
        </div>
      </div>
    );
  }

  const record = resp?.data;
  if (!record) {
    return (
      <div className="text-center py-20">
        <p className="text-lg font-medium text-gray-500">Record not found</p>
        <Link to="/consultancy" className="mt-3 inline-block text-sm text-blue-600 no-underline">
          ← Back to Consultancy
        </Link>
      </div>
    );
  }

  const estimatedFmt =
    record.estimated_amount_lakhs != null
      ? `₹${Number(record.estimated_amount_lakhs).toFixed(2)} L`
      : "—";
  const receivedFmt =
    record.received_amount_lakhs != null
      ? `₹${Number(record.received_amount_lakhs).toFixed(2)} L`
      : "—";

  return (
    <motion.div
      className="space-y-6 max-w-5xl"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      {/* Back Link */}
      <button
        onClick={() => navigate(-1)}
        aria-label="Go back"
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
      >
        <ArrowLeft size={15} /> Back
      </button>

      {/* Hero Header */}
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
              <Building2 size={24} style={{ color: "white" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                <StatusBadge status={record.status} />
                {record.department && (
                  <Badge variant="outline" className="text-[10px] uppercase border-white/30 text-white bg-white/10 px-2 py-0">
                    {record.department}
                  </Badge>
                )}
                {record.institute_level && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase" style={{ backgroundColor: "rgba(255,255,255,0.2)", color: "white" }}>
                    {record.institute_level}
                  </span>
                )}
              </div>
              <h1 className="text-xl md:text-2xl font-bold leading-tight">
                {record.project_title ?? "Untitled Consultancy"}
              </h1>
              {record.principal_investigator && (
                <p className="text-white/80 text-sm mt-1 font-medium">
                  PI: {record.principal_investigator}
                </p>
              )}
            </div>
          </div>

          {hasRole("admin") && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                asChild
                size="sm"
                className="bg-white/20 hover:bg-white/30 text-white border border-white/30 gap-1.5"
              >
                <Link to={`/consultancy-project/${id}/edit`}>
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

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatChip
          icon={Banknote}
          label="Estimated (Lakhs)"
          value={estimatedFmt}
          color="#7C3AED"
          bg="#F5F3FF"
        />
        <StatChip
          icon={Banknote}
          label="Received (Lakhs)"
          value={receivedFmt}
          color="#16A34A"
          bg="#F0FDF4"
        />
        <StatChip
          icon={Activity}
          label="Status"
          value={record.status ?? "—"}
          color="#EA580C"
          bg="#FFF7ED"
        />
        <StatChip
          icon={Building2}
          label="Department"
          value={record.department ?? "—"}
          color="#0891B2"
          bg="#ECFEFF"
        />
      </div>

      {/* 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* LEFT COLUMN */}
        <div className="space-y-5">
          {/* Investigators */}
          <SectionCard
            title="Investigators"
            icon={User}
            iconColor="#2563EB"
            iconBg="#DBEAFE"
          >
            <div className="space-y-4">
              {record.principal_investigator ? (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-100 shrink-0">
                    <User size={18} className="text-blue-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-gray-800">
                      {record.principal_investigator}
                    </p>
                    <p className="text-xs text-gray-500">Principal Investigator</p>
                  </div>
                </div>
              ) : null}
              {record.co_investigators ? (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                  <div className="flex items-center justify-center w-10 h-10 rounded-full bg-purple-100 shrink-0">
                    <Users size={18} className="text-purple-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-gray-800">
                      {record.co_investigators}
                    </p>
                    <p className="text-xs text-gray-500">Co-Investigators</p>
                  </div>
                </div>
              ) : null}
              {!record.principal_investigator && !record.co_investigators && (
                <p className="text-sm text-gray-400">No investigator details available</p>
              )}
            </div>
          </SectionCard>

          {/* Financial Information */}
          <SectionCard
            title="Financial Information"
            icon={Banknote}
            iconColor="#16A34A"
            iconBg="#DCFCE7"
          >
            <div className="grid grid-cols-2 gap-4">
              <FieldRow label="Estimated Amount" value={estimatedFmt} />
              <FieldRow label="Received Amount" value={receivedFmt} />
            </div>
          </SectionCard>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5">
          {/* Project Details */}
          <SectionCard
            title="Project Details"
            icon={Building2}
            iconColor="#0891B2"
            iconBg="#CFFAFE"
          >
            <div className="space-y-3">
              <FieldRow label="Status" value={record.status} />
              <FieldRow label="Department" value={record.department} />
              <FieldRow label="Institute Level" value={record.institute_level} />
              {record.created_at && (
                <FieldRow
                  label="Created"
                  value={new Date(record.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                />
              )}
            </div>
          </SectionCard>

          {/* Remarks */}
          {record.remarks && (
            <SectionCard
              title="Remarks"
              icon={FileText}
              iconColor="#EA580C"
              iconBg="#FFF7ED"
            >
              <p className="text-sm text-gray-700 leading-relaxed">{record.remarks}</p>
            </SectionCard>
          )}

          {/* Timeline */}
          <SectionCard
            title="Timeline"
            icon={Calendar}
            iconColor="#2563EB"
            iconBg="#DBEAFE"
          >
            <div className="relative pl-5">
              <div className="absolute left-2 top-2 bottom-2 w-0.5 bg-blue-100 rounded-full" />
              <div className="space-y-4">
                {record.created_at && (
                  <div className="relative flex items-start gap-3">
                    <span className="absolute -left-3 top-1.5 w-2.5 h-2.5 rounded-full bg-blue-500 border-2 border-white shadow" />
                    <div>
                      <p className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
                        Created
                      </p>
                      <p className="text-sm text-gray-700">
                        {new Date(record.created_at).toLocaleDateString("en-IN", {
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>
                )}
                <div className="relative flex items-start gap-3">
                  <span
                    className="absolute -left-3 top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white shadow"
                    style={{
                      backgroundColor:
                        (record.status || "").toLowerCase() === "completed"
                          ? "#2563EB"
                          : "#D1D5DB",
                    }}
                  />
                  <div>
                    <p
                      className="text-xs font-semibold uppercase tracking-wider"
                      style={{
                        color:
                          (record.status || "").toLowerCase() === "completed"
                            ? "#2563EB"
                            : "#9CA3AF",
                      }}
                    >
                      {(record.status || "").toLowerCase() === "completed"
                        ? "Completed"
                        : "Current Status"}
                    </p>
                    <p className="text-sm text-gray-500 capitalize">{record.status ?? "—"}</p>
                  </div>
                </div>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-red-100">
                <Trash2 size={18} className="text-red-600" />
              </div>
              <h3 className="font-semibold text-gray-900">Delete Record</h3>
            </div>
            <p className="text-sm text-gray-600 mb-6">
              Are you sure you want to delete <strong>{record.project_title}</strong>? This action
              cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmDelete(false)}
                disabled={deleteMutation.isPending}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-60"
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
