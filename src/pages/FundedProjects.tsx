import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Search, Banknote, Activity, CheckCircle, Clock, TrendingUp,
  Eye, Pencil, RotateCcw,
} from "lucide-react";
import { Link } from "react-router-dom";
import { FilterBar, FilterSearch, FilterSelect } from "@/components/ui/FilterBar";
import { PageWrapper } from "@/components/ui/PageWrapper";

const DEPARTMENTS = ["CSE", "ECE", "EEE", "ME", "IT", "CE", "H&S"];
const STATUSES = ["ongoing", "completed", "upcoming"];

function StatCard({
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
        className="flex items-center justify-center rounded-lg w-10 h-10 shrink-0"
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

export default function FundedProjects() {
  const { hasRole } = useAuth();
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState("");

  const { data: resp, isLoading } = useQuery({
    queryKey: ["funded-projects"],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: any[]; meta: { total: number } }>(
        "/v1/projects?page=1&limit=1000&sortBy=sanctionDate&sortOrder=desc"
      ),
  });

  const projects = resp?.data ?? [];

  const stats = useMemo(() => ({
    total: projects.length,
    ongoing: projects.filter((p: any) => p.status?.toLowerCase() === "ongoing").length,
    completed: projects.filter((p: any) => p.status?.toLowerCase() === "completed").length,
    totalFunding: projects.reduce((sum: number, p: any) => sum + (Number(p.sanctionedAmount) || 0), 0),
  }), [projects]);

  const filtered = useMemo(() => {
    let result = projects;
    if (search) {
      const s = search.toLowerCase();
      result = result.filter((p: any) =>
        p.title?.toLowerCase().includes(s) ||
        p.principalInvestigator?.toLowerCase().includes(s) ||
        p.fundingAgency?.toLowerCase().includes(s) ||
        p.department?.toLowerCase().includes(s)
      );
    }
    if (department) result = result.filter((p: any) => p.department === department);
    if (status) result = result.filter((p: any) => p.status?.toLowerCase() === status);
    return result;
  }, [projects, search, department, status]);

  const hasFilters = search !== "" || department !== "" || status !== "";

  const reset = () => {
    setSearch("");
    setDepartment("");
    setStatus("");
  };

  return (
    <PageWrapper>
      {/* Header */}
      <div className="bg-primary rounded-xl px-6 py-5 text-primary-foreground">
        <div className="flex items-center gap-3">
          <Banknote className="h-7 w-7" />
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-wide uppercase">Funded Projects</h1>
            <p className="text-primary-foreground/80 mt-1 text-sm">
              Externally &amp; Internally Funded Research Projects
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={TrendingUp} label="Total Projects" value={stats.total} color="#2563EB" bg="#EFF6FF" />
        <StatCard icon={Activity} label="Ongoing" value={stats.ongoing} color="#16A34A" bg="#F0FDF4" />
        <StatCard icon={CheckCircle} label="Completed" value={stats.completed} color="#7C3AED" bg="#F5F3FF" />
        <StatCard
          icon={Banknote}
          label="Total Funding"
          value={stats.totalFunding > 0 ? `₹${Number(stats.totalFunding).toLocaleString()} L` : "—"}
          color="#EA580C"
          bg="#FFF7ED"
        />
      </div>

      {/* Filter Bar */}
      <FilterBar>
        <FilterSearch
          value={search}
          onChange={setSearch}
          placeholder="Search projects..."
        />
        <FilterSelect
          value={department}
          onChange={setDepartment}
          placeholder="All Departments"
          options={DEPARTMENTS.map((d) => ({ label: d, value: d }))}
          minWidth={150}
        />
        <FilterSelect
          value={status}
          onChange={setStatus}
          placeholder="All Status"
          options={STATUSES.map((s) => ({ label: s.charAt(0).toUpperCase() + s.slice(1), value: s }))}
          minWidth={130}
        />
        {hasFilters && (
          <Button variant="outline" size="sm" className="h-9 gap-1.5 self-center" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </FilterBar>

      {/* Table */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b bg-muted/30">
          <span className="text-sm font-semibold">Projects ({filtered.length})</span>
        </div>

        {isLoading && (
          <div className="space-y-px">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-14 animate-pulse bg-muted/50" />
            ))}
          </div>
        )}

        {!isLoading && filtered.length === 0 && (
          <div className="py-16 text-center text-muted-foreground text-sm flex flex-col items-center gap-2">
            <Banknote className="h-10 w-10 text-muted-foreground/30" />
            No funded projects found
          </div>
        )}

        {!isLoading && filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/20">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Title</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">PI</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">Department</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden lg:table-cell">Funding Agency</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden lg:table-cell">Amount</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="text-right px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((project: any) => (
                  <tr key={project.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-medium line-clamp-2 leading-snug">{project.title}</p>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground text-xs">
                      {project.principalInvestigator ?? "—"}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      {project.department ? (
                        <Badge variant="outline" className="text-xs">{project.department}</Badge>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground text-xs">
                      {project.fundingAgency ?? "—"}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-sm font-medium">
                      {project.sanctionedAmount != null
                        ? `₹${Number(project.sanctionedAmount).toLocaleString()} L`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={project.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {hasRole("admin") && (
                          <Button asChild size="sm" variant="outline" className="gap-1 text-xs h-7 border-amber-300 text-amber-700 hover:bg-amber-50">
                            <Link to={`/research-project/${project.id}/edit`}>
                              <Pencil className="h-3 w-3" /> Edit
                            </Link>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageWrapper>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, { bg: string; text: string; label: string }> = {
    ONGOING: { bg: "#DCFCE7", text: "#16A34A", label: "Ongoing" },
    ongoing: { bg: "#DCFCE7", text: "#16A34A", label: "Ongoing" },
    COMPLETED: { bg: "#F3F4F6", text: "#6B7280", label: "Completed" },
    completed: { bg: "#F3F4F6", text: "#6B7280", label: "Completed" },
    upcoming: { bg: "#FEF3C7", text: "#F59E0B", label: "Upcoming" },
  };
  const style = map[status ?? ""] ?? { bg: "#F3F4F6", text: "#6B7280", label: status ?? "Unknown" };
  return (
    <span
      className="text-xs px-2.5 py-1 rounded-full font-medium"
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {style.label}
    </span>
  );
}
