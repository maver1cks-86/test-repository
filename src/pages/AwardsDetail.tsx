import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { achievementsApi, Achievement } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import {
  ArrowLeft, Trophy, User, Building2, Calendar,
  Star, BookOpen, FileText, Pencil, Trash2,
} from "lucide-react";
import { motion } from "framer-motion";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { Button } from "@/components/ui/button";
import { awardEditPath } from "@/lib/routeConstants";
// ─── Record Type Badge ─────────────────────────────────────────────────────────

function RecordTypeBadge({ type }: { type?: string | null }) {
  const map: Record<string, { bg: string; text: string }> = {
    Faculty: { bg: "#F3E8FF", text: "#9333EA" },
    Student: { bg: "#DBEAFE", text: "#2563EB" },
    Alumni:  { bg: "#DCFCE7", text: "#16A34A" },
  };
  const style = map[type ?? ""] ?? { bg: "#F3F4F6", text: "#6B7280" };
  return (
    <span
      className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold capitalize"
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {type || "Unknown"}
    </span>
  );
}

// ─── Section Card ──────────────────────────────────────────────────────────────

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

// ─── Field Row ─────────────────────────────────────────────────────────────────

function FieldRow({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">{label}</span>
      <span className="text-sm font-semibold text-gray-800">{value ?? "—"}</span>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function AwardsDetail() {
  const { id } = useParams<{ id: string }>();
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: resp, isLoading, isError } = useQuery({
    queryKey: ["award-detail", id],
    queryFn: () => achievementsApi.getById(id!),
    enabled: !!id,
  });

  const deleteMutation = useMutation({
    mutationFn: () => achievementsApi.delete(id!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ach-list"] });
      qc.invalidateQueries({ queryKey: ["ach-stats"] });
      toast({ title: "Achievement deleted successfully" });
      navigate("/awards");
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err?.message, variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <PageWrapper>
        <div className="space-y-5 max-w-5xl mx-auto">
          <div className="h-9 rounded-xl animate-pulse bg-gray-100 w-40" />
          <div className="h-40 rounded-2xl animate-pulse bg-gray-100" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 rounded-2xl animate-pulse bg-gray-100" />
            ))}
          </div>
        </div>
      </PageWrapper>
    );
  }

  if (isError || !resp?.data) {
    return (
      <PageWrapper>
        <div className="text-center py-20">
          <Trophy className="h-12 w-12 text-gray-200 mx-auto mb-4" />
          <p className="text-lg font-medium text-gray-500">Achievement not found</p>
          <Link
            to="/awards"
            className="mt-3 inline-block text-sm text-blue-600 no-underline hover:underline"
          >
            ← Back to Awards
          </Link>
        </div>
      </PageWrapper>
    );
  }

  const a: Achievement = resp.data;
  const isAdmin = hasRole("admin") || hasRole("faculty");

  return (
    <PageWrapper>
      <motion.div
        className="space-y-6 max-w-5xl"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        {/* Back Link */}
        <Link
          to="/awards"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 no-underline transition-colors"
        >
          <ArrowLeft size={15} /> Back to Awards
        </Link>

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
                <Trophy size={24} style={{ color: "white" }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  {a.person?.record_type && (
                    <RecordTypeBadge type={a.person.record_type} />
                  )}
                  {a.category?.category_name && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase" style={{ backgroundColor: "rgba(255,255,255,0.2)", color: "white" }}>
                      {a.category.category_name}
                    </span>
                  )}
                  {a.academic_year && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase" style={{ backgroundColor: "rgba(255,255,255,0.2)", color: "white" }}>
                      {a.academic_year}
                    </span>
                  )}
                </div>
                <h1 className="text-xl md:text-2xl font-bold leading-tight">
                  {a.achievement_title ?? "Untitled Achievement"}
                </h1>
                {a.person?.person_name && (
                  <p className="text-white/80 text-sm mt-1 font-medium">
                    {a.person.person_name}
                  </p>
                )}
              </div>
            </div>

            {isAdmin && (
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  asChild
                  size="sm"
                  className="bg-white/20 hover:bg-white/30 text-white border border-white/30 gap-1.5"
                >
                  <Link to={awardEditPath(id!)}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                </Button>
                <Button
                  size="sm"
                  className="bg-red-500/80 hover:bg-red-500 text-white gap-1.5"
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="h-3.5 w-3.5" /> {deleteMutation.isPending ? "Deleting…" : "Delete"}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Prize Highlight */}
        {a.prize_award && (
          <div
            className="flex items-center gap-3 rounded-2xl p-5"
            style={{ backgroundColor: "#FEFCE8", border: "1px solid #FDE68A" }}
          >
            <div
              className="flex items-center justify-center rounded-full w-12 h-12 shrink-0"
              style={{ backgroundColor: "#FEF08A" }}
            >
              <Trophy size={22} style={{ color: "#D97706" }} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "#92400E" }}>
                Prize / Award
              </p>
              <p className="text-base font-bold" style={{ color: "#78350F" }}>
                {a.prize_award}
              </p>
            </div>
          </div>
        )}

        {/* 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* LEFT COLUMN */}
          <div className="space-y-5">
            {/* Person Details */}
            <SectionCard
              title="Person Details"
              icon={User}
              iconColor="#2563EB"
              iconBg="#DBEAFE"
            >
              <div className="space-y-3">
                <FieldRow label="Name" value={a.person?.person_name} />
                <FieldRow label="Record Type" value={a.person?.record_type} />
                {a.person?.roll_number && (
                  <FieldRow label="Roll Number" value={a.person.roll_number} />
                )}
                {a.person?.branch && (
                  <FieldRow label="Branch" value={a.person.branch} />
                )}
                {a.person?.year_of_study && (
                  <FieldRow label="Year of Study" value={a.person.year_of_study} />
                )}
              </div>
            </SectionCard>

            {/* Achievement Details */}
            <SectionCard
              title="Achievement Details"
              icon={Trophy}
              iconColor="#D97706"
              iconBg="#FEF3C7"
            >
              <div className="space-y-3">
                <FieldRow label="Title" value={a.achievement_title} />
                <FieldRow label="Category" value={a.category?.category_name} />
                <FieldRow label="Type" value={a.achievement_type} />
                <FieldRow label="Academic Year" value={a.academic_year} />
              </div>
            </SectionCard>
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-5">
            {/* Department */}
            {a.department && (
              <SectionCard
                title="Department"
                icon={Building2}
                iconColor="#0891B2"
                iconBg="#CFFAFE"
              >
                <div className="space-y-3">
                  <FieldRow label="Department Code" value={a.department.dept_code} />
                  <FieldRow label="Department Name" value={a.department.dept_name} />
                </div>
              </SectionCard>
            )}

            {/* Event Details */}
            {(a.competition_event || a.awarding_org_event || a.date_period) && (
              <SectionCard
                title="Event Details"
                icon={Calendar}
                iconColor="#7C3AED"
                iconBg="#F5F3FF"
              >
                <div className="space-y-3">
                  <FieldRow label="Competition / Event" value={a.competition_event} />
                  <FieldRow label="Awarding Organisation" value={a.awarding_org_event} />
                  <FieldRow label="Date / Period" value={a.date_period} />
                </div>
              </SectionCard>
            )}

            {/* Recognition */}
            {(a.prize_award || a.notes) && (
              <SectionCard
                title="Recognition"
                icon={Star}
                iconColor="#EA580C"
                iconBg="#FFF7ED"
              >
                <div className="space-y-3">
                  <FieldRow label="Prize / Award" value={a.prize_award} />
                  {a.notes && (
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">Notes</span>
                      <p className="text-sm text-gray-800 leading-relaxed">{a.notes}</p>
                    </div>
                  )}
                </div>
              </SectionCard>
            )}

            {/* Research */}
            {(a.research_topic || a.guide_coguide) && (
              <SectionCard
                title="Research"
                icon={BookOpen}
                iconColor="#16A34A"
                iconBg="#DCFCE7"
              >
                <div className="space-y-3">
                  <FieldRow label="Research Topic" value={a.research_topic} />
                  <FieldRow label="Guide / Co-Guide" value={a.guide_coguide} />
                </div>
              </SectionCard>
            )}

            {/* Source */}
            {a.source_file && (
              <SectionCard
                title="Source"
                icon={FileText}
                iconColor="#6B7280"
                iconBg="#F3F4F6"
              >
                <FieldRow label="Source File" value={a.source_file} />
              </SectionCard>
            )}
          </div>
        </div>
      </motion.div>

    </PageWrapper>
  );
}
