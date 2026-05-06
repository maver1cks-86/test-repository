import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Plus, Search, FlaskConical, Trash2, Eye, Filter, IndianRupee, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { rpApi, RpProject, RpStats } from "@/services/api";
import { ROUTES } from "@/lib/routeConstants";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const STATUS_COLORS: Record<string, string> = {
  ongoing: "bg-blue-100 text-blue-700 border-blue-200",
  completed: "bg-green-100 text-green-700 border-green-200",
  submitted: "bg-yellow-100 text-yellow-700 border-yellow-200",
  terminated: "bg-red-100 text-red-700 border-red-200",
  pipeline: "bg-purple-100 text-purple-700 border-purple-200",
};

function StatusBadge({ status }: { status?: string | null }) {
  const s = status ?? "ongoing";
  const cls = STATUS_COLORS[s] ?? "bg-gray-100 text-gray-700 border-gray-200";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </span>
  );
}

function StatChip({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string | number }) {
  return (
    <div className="flex items-center gap-2 bg-white/20 backdrop-blur-sm rounded-lg px-4 py-2">
      <Icon className="w-4 h-4 text-white/80" />
      <div>
        <p className="text-white/70 text-xs">{label}</p>
        <p className="text-white font-semibold text-sm">{value}</p>
      </div>
    </div>
  );
}

export default function RpList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const isAdmin = user?.role === "admin";
  const isAdminOrFaculty = user?.role === "admin" || user?.role === "faculty";
  const isAccounts = user?.role === "accounts";

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [department, setDepartment] = useState("all");
  const [page, setPage] = useState(1);
  const [auditOnly, setAuditOnly] = useState(false);

  const params = {
    page,
    limit: 12,
    ...(search ? { search } : {}),
    ...(status !== "all" ? { status } : {}),
    ...(department !== "all" ? { department } : {}),
    ...(auditOnly ? { audit_required: true } : {}),
  };

  const { data, isLoading } = useQuery({
    queryKey: ["rp-list", params],
    queryFn: () => rpApi.getAll(params),
  });

  const { data: statsData } = useQuery({
    queryKey: ["rp-stats"],
    queryFn: () => rpApi.getStats(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => rpApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rp-list"] });
      queryClient.invalidateQueries({ queryKey: ["rp-stats"] });
      toast({ title: "Project deleted successfully" });
    },
    onError: () => toast({ title: "Failed to delete project", variant: "destructive" }),
  });

  const projects: RpProject[] = data?.data ?? [];
  const meta = data?.meta ?? { total: 0, page: 1, limit: 12 };
  const stats: RpStats | undefined = statsData?.data;
  const totalPages = Math.ceil(meta.total / meta.limit);

  // Collect unique departments from current results for filter
  const departments = Array.from(new Set(projects.map((p) => p.department).filter(Boolean))) as string[];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Header */}
      <div className="bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-7xl mx-auto"
        >
          <div className="flex items-center gap-3 mb-2">
            <FlaskConical className="w-8 h-8 text-blue-300" />
            <h1 className="text-3xl font-bold text-white">Funded Research Projects</h1>
          </div>
          <p className="text-blue-200 text-sm mb-6">
            Government & industry-funded research portfolio
          </p>
          {stats && (
            <div className="flex flex-wrap gap-3">
              <StatChip icon={FlaskConical} label="Total Projects" value={stats.total} />
              <StatChip icon={TrendingUp} label="Ongoing" value={stats.ongoing} />
              <StatChip icon={IndianRupee} label="Total Sanctioned" value={`₹${stats.totalFundingLakhs?.toFixed(1) ?? 0}L`} />
              <StatChip icon={Filter} label="Agencies" value={stats.uniqueAgencies} />
            </div>
          )}
        </motion.div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Filters row */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6 items-start sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search by title, agency, file number…"
              className="pl-9"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>

          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="ongoing">Ongoing</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="submitted">Submitted</SelectItem>
              <SelectItem value="pipeline">Pipeline</SelectItem>
              <SelectItem value="terminated">Terminated</SelectItem>
            </SelectContent>
          </Select>

          <Select value={department} onValueChange={(v) => { setDepartment(v); setPage(1); }}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d} value={d}>{d}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isAccounts && (
            <Button
              variant={auditOnly ? "default" : "outline"}
              size="sm"
              onClick={() => { setAuditOnly(!auditOnly); setPage(1); }}
            >
              {auditOnly ? "Audit Flagged" : "All Projects"}
            </Button>
          )}

          {isAdminOrFaculty && (
            <Button onClick={() => navigate(`${ROUTES.FUNDED_PROJECTS}/add`)} className="bg-blue-700 hover:bg-blue-800">
              <Plus className="w-4 h-4 mr-1" /> New Project
            </Button>
          )}
        </div>

        {/* Projects grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <FlaskConical className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-lg">No projects found</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((project, i) => (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <Card className="h-full hover:shadow-md transition-shadow border-0 shadow-sm">
                    <CardContent className="p-5 flex flex-col h-full">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <StatusBadge status={project.status} />
                        {project.department && (
                          <Badge variant="outline" className="text-xs text-gray-500 shrink-0">
                            {project.department}
                          </Badge>
                        )}
                      </div>

                      <h3 className="font-semibold text-gray-900 text-sm leading-snug mb-1 line-clamp-2">
                        {project.title}
                      </h3>

                      {project.funding_agency && (
                        <p className="text-xs text-blue-600 font-medium mb-1 truncate">
                          {project.funding_agency}
                        </p>
                      )}

                      {project.file_number && (
                        <p className="text-xs text-gray-400 mb-2">
                          File: {project.file_number}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-3 mt-auto pt-3 border-t border-gray-50 text-xs text-gray-500">
                        {project.sanctioned_amount_lakhs != null && (
                          <span>₹{project.sanctioned_amount_lakhs}L sanctioned</span>
                        )}
                        {project.start_date && (
                          <span>{new Date(project.start_date).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-3">
                        <Link to={`${ROUTES.FUNDED_PROJECTS}/${project.id}`} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full text-xs">
                            <Eye className="w-3 h-3 mr-1" /> View
                          </Button>
                        </Link>
                        {isAdmin && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600 hover:bg-red-50">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Project</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently delete "{project.title}" and all related data. This cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-red-600 hover:bg-red-700"
                                  onClick={() => deleteMutation.mutate(project.id)}
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-2 mt-8">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-gray-500">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
