import { useNavigate, useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowLeft, Pencil, Calendar, Building2, FlaskConical, IndianRupee, Users, Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpProject } from "@/services/api";
import { ROUTES } from "@/lib/routeConstants";
import MembersTab from "./tabs/MembersTab";
import PurchaseOrdersTab from "./tabs/PurchaseOrdersTab";
import StatementsTab from "./tabs/StatementsTab";
import MilestonesTab from "./tabs/MilestonesTab";
import ResearchAreasTab from "./tabs/ResearchAreasTab";
import ProjectLinksTab from "./tabs/ProjectLinksTab";
import LessonsTab from "./tabs/LessonsTab";
import ReviewsTab from "./tabs/ReviewsTab";
import FundsTab from "./tabs/FundsTab";
import AuditLogTab from "./tabs/AuditLogTab";

const STATUS_COLORS: Record<string, string> = {
  ongoing: "bg-blue-400/20 text-blue-100 border-blue-400/30",
  completed: "bg-green-400/20 text-green-100 border-green-400/30",
  submitted: "bg-yellow-400/20 text-yellow-100 border-yellow-400/30",
  terminated: "bg-red-400/20 text-red-100 border-red-400/30",
  pipeline: "bg-purple-400/20 text-purple-100 border-purple-400/30",
};

function HeroChip({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2">
      <Icon className="w-4 h-4 text-white/60 shrink-0" />
      <div className="min-w-0">
        <p className="text-white/50 text-xs leading-tight">{label}</p>
        <p className="text-white text-sm font-medium truncate">{value}</p>
      </div>
    </div>
  );
}

function FieldRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex flex-col sm:flex-row sm:gap-4">
      <dt className="text-xs text-gray-400 font-medium w-44 shrink-0">{label}</dt>
      <dd className="text-sm text-gray-700 mt-0.5 sm:mt-0">{value}</dd>
    </div>
  );
}

function formatDate(d?: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Determine if the current user is PI of this project */
function useIsPI(project?: RpProject) {
  const { user } = useAuth();
  if (!user || !project) return false;
  // PI if: created the project, OR is listed as PI in members (checked via created_by for now)
  return project.created_by === user.id;
}

export default function RpDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const isAdmin = user?.role === "admin";
  const isAdminOrFaculty = isAdmin || user?.role === "faculty";
  const isAccounts = user?.role === "accounts";

  const { data, isLoading } = useQuery({
    queryKey: ["rp-detail", id],
    queryFn: () => rpApi.getOne(id!),
    enabled: Boolean(id),
    select: (r) => r.data,
  });

  const project = data;
  const isPI = useIsPI(project);
  const canEdit = isAdmin || isPI;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 px-6 py-10">
          <Skeleton className="h-8 w-64 bg-white/20 mb-2" />
          <Skeleton className="h-5 w-40 bg-white/10" />
        </div>
        <div className="max-w-5xl mx-auto px-6 py-8 space-y-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <FlaskConical className="w-12 h-12 mx-auto mb-3 text-gray-300" />
          <p className="text-gray-500">Project not found.</p>
          <Link to={ROUTES.FUNDED_PROJECTS} className="text-blue-600 text-sm hover:underline mt-2 inline-block">
            ← Back to list
          </Link>
        </div>
      </div>
    );
  }

  const statusCls = STATUS_COLORS[project.status ?? "ongoing"] ?? STATUS_COLORS.ongoing;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <div className="bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-5xl mx-auto"
        >
          <div className="flex items-center gap-2 mb-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(ROUTES.FUNDED_PROJECTS)}
              className="text-white/60 hover:text-white hover:bg-white/10"
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> All Projects
            </Button>
          </div>

          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusCls}`}>
                  {(project.status ?? "ongoing").charAt(0).toUpperCase() + (project.status ?? "ongoing").slice(1)}
                </span>
                {project.department && (
                  <Badge className="bg-white/10 text-white/70 border-white/20 text-xs">{project.department}</Badge>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white leading-snug mb-1">
                {project.title}
              </h1>
              {project.funding_agency && (
                <p className="text-blue-200 text-sm">{project.funding_agency}</p>
              )}
            </div>
            {canEdit && (
              <Button
                onClick={() => navigate(`${ROUTES.FUNDED_PROJECTS}/${id}/edit`)}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20"
                variant="outline"
              >
                <Pencil className="w-4 h-4 mr-1.5" /> Edit
              </Button>
            )}
          </div>

          {/* Hero chips */}
          <div className="flex flex-wrap gap-3 mt-5">
            {project.sanctioned_amount_lakhs != null && (
              <HeroChip icon={IndianRupee} label="Sanctioned" value={`₹${project.sanctioned_amount_lakhs}L`} />
            )}
            {project.start_date && (
              <HeroChip icon={Calendar} label="Start" value={formatDate(project.start_date) ?? ""} />
            )}
            {project.end_date && (
              <HeroChip icon={Calendar} label="End" value={formatDate(project.end_date) ?? ""} />
            )}
            {project.duration_months && (
              <HeroChip icon={Target} label="Duration" value={`${project.duration_months} months`} />
            )}
            {project.tranches_total != null && (
              <HeroChip icon={IndianRupee} label="Tranches" value={`${project.tranches_received ?? 0}/${project.tranches_total} received`} />
            )}
          </div>
        </motion.div>
      </div>

      {/* Tabs */}
      <div className="max-w-5xl mx-auto px-6 py-8">
        <Tabs defaultValue="overview">
          <TabsList className="flex flex-wrap h-auto gap-1 mb-6 bg-white border border-gray-200 p-1 rounded-xl shadow-sm">
            <TabsTrigger value="overview" className="text-xs">Overview</TabsTrigger>
            <TabsTrigger value="members" className="text-xs">Members</TabsTrigger>
            <TabsTrigger value="milestones" className="text-xs">Milestones</TabsTrigger>
            <TabsTrigger value="reviews" className="text-xs">Reviews</TabsTrigger>
            <TabsTrigger value="research-areas" className="text-xs">Research Areas</TabsTrigger>
            {(isAdminOrFaculty || isPI) && (
              <TabsTrigger value="purchase-orders" className="text-xs">Purchase Orders</TabsTrigger>
            )}
            {(isAdminOrFaculty || isPI) && (
              <TabsTrigger value="statements" className="text-xs">Statements</TabsTrigger>
            )}
            {(isAdminOrFaculty || isPI || isAccounts) && (
              <TabsTrigger value="funds" className="text-xs">Funds</TabsTrigger>
            )}
            <TabsTrigger value="links" className="text-xs">Linked Projects</TabsTrigger>
            <TabsTrigger value="lessons" className="text-xs">Lessons</TabsTrigger>
            {(isAdmin || isAccounts) && (
              <TabsTrigger value="audit" className="text-xs">Audit Log</TabsTrigger>
            )}
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                <h3 className="font-semibold text-gray-800 mb-4 text-sm uppercase tracking-wide">Project Information</h3>
                <dl className="space-y-3">
                  <FieldRow label="File / Sanction Number" value={project.file_number} />
                  <FieldRow label="Agency Scientist" value={project.agency_scientist} />
                  <FieldRow label="Agency Contact Email" value={project.agency_scientist_email} />
                  <FieldRow label="Sanction Date" value={formatDate(project.sanction_date)} />
                  <FieldRow label="Start Date" value={formatDate(project.start_date)} />
                  <FieldRow label="End Date" value={formatDate(project.end_date)} />
                  <FieldRow label="Duration" value={project.duration_months ? `${project.duration_months} months` : null} />
                </dl>
              </div>

              {project.abstract && !project.abstract.startsWith('[migrated from legacy]') && (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                  <h3 className="font-semibold text-gray-800 mb-3 text-sm uppercase tracking-wide">Abstract</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{project.abstract}</p>
                </div>
              )}

              {project.objectives && (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                  <h3 className="font-semibold text-gray-800 mb-3 text-sm uppercase tracking-wide">Objectives</h3>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">{project.objectives}</p>
                </div>
              )}

              {project.deliverables && (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                  <h3 className="font-semibold text-gray-800 mb-3 text-sm uppercase tracking-wide">Deliverables</h3>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">{project.deliverables}</p>
                </div>
              )}

              {project.outcomes && (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                  <h3 className="font-semibold text-gray-800 mb-3 text-sm uppercase tracking-wide">Outcomes</h3>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">{project.outcomes}</p>
                </div>
              )}
            </motion.div>
          </TabsContent>

          <TabsContent value="members">
            <MembersTab projectId={Number(id)} isPI={isPI} />
          </TabsContent>

          <TabsContent value="milestones">
            <MilestonesTab projectId={Number(id)} isPI={isPI} />
          </TabsContent>

          <TabsContent value="reviews">
            <ReviewsTab projectId={Number(id)} isPI={isPI} />
          </TabsContent>

          <TabsContent value="research-areas">
            <ResearchAreasTab projectId={Number(id)} isPI={isPI} />
          </TabsContent>

          <TabsContent value="purchase-orders">
            <PurchaseOrdersTab projectId={Number(id)} isPI={isPI} />
          </TabsContent>

          <TabsContent value="statements">
            <StatementsTab projectId={Number(id)} isPI={isPI} />
          </TabsContent>

          <TabsContent value="funds">
            <FundsTab projectId={Number(id)} isPI={isPI} />
          </TabsContent>

          <TabsContent value="links">
            <ProjectLinksTab projectId={Number(id)} isPI={isPI} />
          </TabsContent>

          <TabsContent value="lessons">
            <LessonsTab projectId={Number(id)} isPI={isPI} />
          </TabsContent>

          <TabsContent value="audit">
            <AuditLogTab projectId={Number(id)} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
