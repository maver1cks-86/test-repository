import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { projectsApi, Project } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle, Eye, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FilterBar, FilterSearch, FilterSelect } from "@/components/ui/FilterBar";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { motion, AnimatePresence } from "framer-motion";

const DEPARTMENTS = ["CSE", "ECE", "EEE", "ME", "IT", "CE", "H&S"];
const FUNDING_AGENCIES = ["AICTE", "DST", "DRDO", "UGC", "SERB", "MSME"];

export default function CompletedProjects() {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [agency, setAgency] = useState("");

  const { data: projects, isLoading } = useQuery({
    queryKey: ["completed-projects"],
    queryFn: async () => {
      const response = await projectsApi.getProjects({ status: "completed", page: 1, limit: 1000 });
      return response.data ?? [];
    },
  });

  const filtered = useMemo(() => {
    if (!projects) return [];
    let result = projects as Project[];
    if (search) {
      const s = search.toLowerCase();
      result = result.filter((p) =>
        p.title?.toLowerCase().includes(s) ||
        p.principalInvestigator?.toLowerCase().includes(s) ||
        p.fundingAgency?.toLowerCase().includes(s)
      );
    }
    if (department) result = result.filter((p) => p.department === department);
    if (agency) result = result.filter((p) => p.fundingAgency === agency);
    return result;
  }, [projects, search, department, agency]);

  const hasFilters = search !== "" || department !== "" || agency !== "";

  const reset = () => { setSearch(""); setDepartment(""); setAgency(""); };

  return (
    <PageWrapper>
      {/* Header */}
      <div
        className="rounded-xl px-6 py-5 text-white relative overflow-hidden mb-6"
        style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 60%, #3B82F6 100%)" }}
      >
        <div
          className="absolute -right-8 -top-8 rounded-full opacity-10"
          style={{ width: 160, height: 160, backgroundColor: "white" }}
        />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-7 w-7 text-white/90" />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-wide uppercase">Completed Projects</h1>
              <p className="text-white/75 mt-0.5 text-sm">Successfully concluded research projects</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <FilterBar>
        <FilterSearch value={search} onChange={setSearch} placeholder="Search projects..." />
        <FilterSelect
          value={department}
          onChange={setDepartment}
          placeholder="All Departments"
          options={DEPARTMENTS.map((d) => ({ label: d, value: d }))}
          minWidth={150}
        />
        <FilterSelect
          value={agency}
          onChange={setAgency}
          placeholder="All Funding Agencies"
          options={FUNDING_AGENCIES.map((a) => ({ label: a, value: a }))}
          minWidth={170}
        />
        {hasFilters && (
          <Button variant="outline" size="sm" className="h-9 gap-1.5 self-center" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </FilterBar>

      {/* Results count */}
      <p className="text-sm" style={{ color: "#6B7280" }}>
        {filtered.length} project{filtered.length !== 1 ? "s" : ""} found
      </p>

      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 rounded-xl animate-pulse bg-muted" />
          ))}
        </div>
      )}

      {!isLoading && filtered.length === 0 && (
        <div className="text-center py-16 flex flex-col items-center gap-3">
          <CheckCircle size={48} style={{ color: "#A7F3D0" }} />
          <p className="font-medium" style={{ color: "#6B7280" }}>No completed projects found</p>
          <p className="text-sm" style={{ color: "#9CA3AF" }}>Try adjusting your filters</p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!isLoading && filtered.length > 0 && (
          <motion.div
            key={`${search}-${department}-${agency}`}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {filtered.map((project: Project, i: number) => (
              <motion.div
                key={project.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, duration: 0.3 }}
              >
                <div
                  className="rounded-xl p-5 flex flex-col gap-3 transition-shadow hover:shadow-lg h-full"
                  style={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle size={14} className="text-emerald-500 mt-0.5 shrink-0" />
                    <h3 className="font-semibold text-sm line-clamp-2 leading-snug" style={{ color: "#111827" }}>
                      {project.title}
                    </h3>
                  </div>
                  <div className="space-y-1 text-xs flex-1" style={{ color: "#6B7280" }}>
                    {project.department && <p><span className="font-medium">Dept:</span> {project.department}</p>}
                    {project.fundingAgency && (
                      <p>
                        <Badge variant="outline" className="text-xs">{project.fundingAgency}</Badge>
                      </p>
                    )}
                    {project.principalInvestigator && <p><span className="font-medium">PI:</span> {project.principalInvestigator}</p>}
                    {project.sanctionedAmount != null && (
                      <p><span className="font-medium">Budget:</span> ₹{Number(project.sanctionedAmount).toLocaleString()} L</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/60">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={(e) => { e.stopPropagation(); navigate(`/research-project/${project.id}`); }}
                      className="h-7 gap-1 text-xs"
                    >
                      <Eye size={12} /> View Details
                    </Button>
                    {hasRole("admin") && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={(e) => { e.stopPropagation(); navigate(`/research-project/${project.id}/edit`); }}
                          className="h-7 gap-1 text-xs"
                        >
                          <Pencil size={12} /> Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            if(window.confirm("Are you sure you want to delete this project?")) {
                              projectsApi.deleteProject(project.id).then(() => window.location.reload());
                            }
                          }}
                          className="h-7 gap-1 text-xs"
                        >
                          <Trash2 size={12} /> Delete
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}
