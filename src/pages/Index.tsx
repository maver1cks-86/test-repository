import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axiosInstance, {
  achievementsApi,
  consultancyApi,
  iprApi,
} from "@/services/api";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from "recharts";
import {
  FolderKanban,
  Activity,
  CheckCircle,
  DollarSign,
  Users,
  GraduationCap,
  Building2,
  ChevronDown,
  BookOpen,
  ShieldCheck,
  Award,
} from "lucide-react";
import { Link } from "react-router-dom";

type ModuleKey = "research" | "publications" | "academicProjects" | "consultancy" | "ipr" | "awards";

const COLORS = ["#16A34A", "#6B7280", "#F59E0B", "#2563EB", "#7C3AED", "#0891B2"];

interface DashboardStats {
  total: number;
  ongoing: number;
  completed: number;
  totalFunding: number;
  uniqueAgencies: number;
  uniqueFaculty: number;
  topFaculty: { id?: string; name: string; count: number }[];
  projectsByYear: { year: number; count: number }[];
  departmentChart: { department: string; count: number }[];
  statusDistribution: { name: string; value: number; color: string }[];
  totalDepartments?: number;
}

interface Project {
  id: number;
  title: string;
  fundingAgency?: string;
  department?: string;
  status?: string;
  startDate?: string;
}

type DashboardPublicationRow = {
  year?: number;
  indexed_in?: string | null;
  publication_type?: string | null;
};

const MODULE_OPTIONS: { label: string; value: ModuleKey }[] = [
  { label: "Research Project", value: "research" },
  { label: "Publications", value: "publications" },
  { label: "Academic Projects", value: "academicProjects" },
  { label: "Consultancy Works", value: "consultancy" },
  { label: "IPR Repository", value: "ipr" },
  { label: "Awards", value: "awards" },
];

function formatDateSafe(value?: string) {
  if (!value) return "No start date";
  const raw = String(value);
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match?.[1]) return match[1];
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function hasValidDate(value?: string) {
  if (!value || !String(value).trim()) return false;
  return !Number.isNaN(new Date(value).getTime());
}

function formatLakhs(value?: number | string | null, convertFromRupees = false) {
  const amount = Number(value ?? 0);
  const lakhs = convertFromRupees ? amount / 100000 : amount;
  if (!Number.isFinite(lakhs)) return "₹0 Lakhs";
  return `₹${Number(lakhs.toFixed(2)).toLocaleString()} Lakhs`;
}

function KpiCard({
  title,
  value,
  icon: Icon,
  color,
  bg,
  to,
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
  bg: string;
  to?: string;
}) {
  const content = (
    <>
      <div className="rounded-xl p-3 shrink-0" style={{ backgroundColor: bg }}>
        <Icon size={22} style={{ color }} />
      </div>
      <div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-xs mt-0.5 text-muted-foreground">{title}</p>
      </div>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="rounded-2xl border border-border bg-card p-5 flex items-center gap-4 transition-shadow shadow-sm hover:shadow-md no-underline"
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 flex items-center gap-4 transition-shadow shadow-sm">
      {content}
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h3 className="font-semibold mb-4 text-foreground">{title}</h3>
      {children}
    </div>
  );
}

export default function Index() {
  const [selectedModule, setSelectedModule] = useState<ModuleKey>("research");

  const { data: statsResp, isLoading: statsLoading } = useQuery({
    queryKey: ["v1-dashboard"],
    queryFn: () => axiosInstance.get<unknown, { success: boolean; data: DashboardStats }>("/v1/projects/dashboard"),
  });

  const { data: recentResp } = useQuery({
    queryKey: ["v1-recent-projects"],
    queryFn: async () => {
      const validProjects: Project[] = [];
      const seenIds = new Set<number>();
      const PAGE_LIMIT = 50;
      const MAX_PAGES = 20;

      for (let page = 1; page <= MAX_PAGES && validProjects.length < 5; page += 1) {
        const resp = await axiosInstance.get<unknown, { success: boolean; data: Project[]; meta: { total: number } }>(
          `/v1/projects?page=${page}&limit=${PAGE_LIMIT}&sortBy=startDate&sortOrder=desc`
        );
        const rows = resp?.data ?? [];
        if (rows.length === 0) break;

        rows.forEach((p) => {
          if (!seenIds.has(p.id) && hasValidDate(p.startDate)) {
            seenIds.add(p.id);
            validProjects.push(p);
          }
        });

        if (rows.length < PAGE_LIMIT) break;
      }

      return { success: true, data: validProjects.slice(0, 5), meta: { total: validProjects.length } };
    },
  });

  const { data: publicationsResp } = useQuery({
    queryKey: ["dashboard-publications"],
    enabled: selectedModule === "publications",
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const batchSize = 100;
      const firstPage = await axiosInstance.get<
        unknown,
        {
          success: boolean;
          data: DashboardPublicationRow[];
          pagination?: { total?: number; totalPages?: number };
        }
      >(`/v1/publications?page=1&limit=${batchSize}`);

      const totalPages = Math.max(1, Number(firstPage?.pagination?.totalPages ?? 1));
      const pageRequests: Array<Promise<{
        success: boolean;
        data: DashboardPublicationRow[];
        pagination?: { total?: number; totalPages?: number };
      }>> = [];

      for (let page = 2; page <= totalPages; page += 1) {
        pageRequests.push(
          axiosInstance.get<
            unknown,
            {
              success: boolean;
              data: DashboardPublicationRow[];
              pagination?: { total?: number; totalPages?: number };
            }
          >(`/v1/publications?page=${page}&limit=${batchSize}`)
        );
      }

      const remainingPages = pageRequests.length > 0 ? await Promise.all(pageRequests) : [];
      const allRows = [
        ...(firstPage?.data ?? []),
        ...remainingPages.flatMap((pageResp) => pageResp?.data ?? []),
      ];

      return {
        success: true,
        data: allRows,
        pagination: { total: allRows.length },
      };
    },
  });

  const { data: iprStatsResp } = useQuery({
    queryKey: ["dashboard-ipr-stats"],
    enabled: selectedModule === "ipr",
    staleTime: 5 * 60 * 1000,
    queryFn: () => iprApi.getStats(),
  });

  const { data: academicProjectsStatsResp } = useQuery({
    queryKey: ["dashboard-academic-projects-stats"],
    enabled: selectedModule === "academicProjects",
    staleTime: 5 * 60 * 1000,
    queryFn: () =>
      axiosInstance.get<
        unknown,
        {
          success: boolean;
          data: {
            totalProjects: number;
            totalStudents: number;
            totalGuides: number;
            avgStudentsPerProject: number;
            domainDistribution: { name: string; count: number }[];
            branchDistribution: { name: string; count: number }[];
            yearDistribution: { name: string; count: number }[];
          };
        }
      >("/v1/academic-projects/stats"),
  });

  const { data: consultancyMetricsResp } = useQuery({
    queryKey: ["dashboard-consultancy-metrics"],
    enabled: selectedModule === "consultancy",
    staleTime: 5 * 60 * 1000,
    queryFn: () => consultancyApi.getMetrics(),
  });

  const { data: awardsStatsResp } = useQuery({
    queryKey: ["dashboard-awards-stats"],
    enabled: selectedModule === "awards",
    staleTime: 5 * 60 * 1000,
    queryFn: () => achievementsApi.getStats(),
  });

  const stats: DashboardStats = statsResp?.data ?? {
    total: 0,
    ongoing: 0,
    completed: 0,
    totalFunding: 0,
    uniqueAgencies: 0,
    uniqueFaculty: 0,
    topFaculty: [],
    projectsByYear: [],
    departmentChart: [],
    statusDistribution: [],
  };

  const recentProjects: Project[] = useMemo(() => {
    const projects = recentResp?.data ?? [];
    return [...projects]
      .sort((a, b) => new Date(String(b.startDate)).getTime() - new Date(String(a.startDate)).getTime());
  }, [recentResp]);

  const sortedTopFaculty = useMemo(
    () => [...(stats.topFaculty ?? [])].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    [stats.topFaculty]
  );

  const publicationRows = publicationsResp?.data ?? [];
  const publicationTotal = publicationsResp?.pagination?.total ?? publicationRows.length;
  const publicationKpis = publicationRows.reduce(
    (acc, row) => {
      const type = (row.publication_type ?? "").toLowerCase();
      if (type === "journal") acc.journalCount += 1;
      if (type === "conference") acc.conferenceCount += 1;
      if (type === "bookchapter") acc.bookChapterCount += 1;
      if ((row.indexed_in ?? "").trim()) acc.indexedCount += 1;
      return acc;
    },
    { journalCount: 0, conferenceCount: 0, bookChapterCount: 0, indexedCount: 0 }
  );
  const { journalCount, conferenceCount, bookChapterCount, indexedCount } = publicationKpis;
  const publicationsByYear = Object.entries(
    publicationRows.reduce<Record<string, number>>((acc, row) => {
      const key = String(row.year ?? "Unknown");
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {})
  )
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.year.localeCompare(a.year));

  const iprStats = iprStatsResp?.data ?? { total: 0, filed: 0, published: 0, granted: 0, rejected: 0 };
  const academicProjectsStats = academicProjectsStatsResp?.data ?? {
    totalProjects: 0,
    totalStudents: 0,
    totalGuides: 0,
    avgStudentsPerProject: 0,
    domainDistribution: [],
    branchDistribution: [],
    yearDistribution: [],
  };
  const consultancyStats = consultancyMetricsResp?.data ?? {
    totalProjects: 0,
    totalEstimated: 0,
    totalReceived: 0,
    activeProjects: 0,
    completedProjects: 0,
    pendingProjects: 0,
  };
  const awardsStats = awardsStatsResp?.data ?? {
    total: 0,
    faculty: 0,
    student: 0,
    departments: 0,
    thisYear: 0,
    byCategory: [],
    byDepartment: [],
  };

  const kpisByModule: Record<ModuleKey, Array<{ title: string; value: string | number; icon: React.ElementType; color: string; bg: string; route: string }>> = {
    research: [
      { title: "Research Project", value: stats.total, icon: FolderKanban, color: "#2563EB", bg: "#DBEAFE", route: "/research" },
      { title: "Ongoing Projects", value: stats.ongoing, icon: Activity, color: "#16A34A", bg: "#DCFCE7", route: "/research" },
      { title: "Completed Projects", value: stats.completed, icon: CheckCircle, color: "#6B7280", bg: "#F3F4F6", route: "/research" },
      { title: "Total Funding", value: formatLakhs(stats.totalFunding), icon: DollarSign, color: "#F59E0B", bg: "#FEF3C7", route: "/research" },
      { title: "Total Faculty", value: stats.uniqueFaculty ?? stats.topFaculty?.length ?? 0, icon: Users, color: "#7C3AED", bg: "#EDE9FE", route: "/research" },
      { title: "Total Agencies", value: stats.uniqueAgencies, icon: Building2, color: "#0891B2", bg: "#CFFAFE", route: "/research" },
      { title: "Departments", value: stats.totalDepartments ?? stats.departmentChart.length, icon: Building2, color: "#0EA5E9", bg: "#ECFEFF", route: "/research" },
    ],
    publications: [
      { title: "Total Publications", value: publicationTotal, icon: BookOpen, color: "#2563EB", bg: "#DBEAFE", route: "/publications" },
      { title: "Journals", value: journalCount, icon: CheckCircle, color: "#16A34A", bg: "#DCFCE7", route: "/publications" },
      { title: "Conferences", value: conferenceCount, icon: Activity, color: "#7C3AED", bg: "#EDE9FE", route: "/publications" },
      { title: "Book Chapters", value: bookChapterCount, icon: Activity, color: "#F59E0B", bg: "#FEF3C7", route: "/publications" },
    ],
    academicProjects: [
      { title: "Total Projects", value: academicProjectsStats.totalProjects, icon: FolderKanban, color: "#2563EB", bg: "#DBEAFE", route: "/academic-projects" },
      { title: "Total Students", value: academicProjectsStats.totalStudents, icon: Users, color: "#16A34A", bg: "#DCFCE7", route: "/academic-projects" },
      { title: "Total Guides", value: academicProjectsStats.totalGuides, icon: GraduationCap, color: "#7C3AED", bg: "#EDE9FE", route: "/academic-projects" },
    ],
    ipr: [
      { title: "Total Patents", value: iprStats.total, icon: ShieldCheck, color: "#2563EB", bg: "#DBEAFE", route: "/ipr" },
      { title: "Granted", value: iprStats.granted, icon: CheckCircle, color: "#16A34A", bg: "#DCFCE7", route: "/ipr" },
      { title: "Published", value: iprStats.published, icon: Activity, color: "#7C3AED", bg: "#EDE9FE", route: "/ipr" },
      { title: "Filed/Review", value: iprStats.filed, icon: FolderKanban, color: "#F59E0B", bg: "#FEF3C7", route: "/ipr" },
    ],
    consultancy: [
      { title: "Total Projects", value: consultancyStats.totalProjects, icon: FolderKanban, color: "#2563EB", bg: "#DBEAFE", route: "/consultancy" },
      { title: "Active", value: consultancyStats.activeProjects, icon: Activity, color: "#16A34A", bg: "#DCFCE7", route: "/consultancy" },
      { title: "Completed", value: consultancyStats.completedProjects, icon: CheckCircle, color: "#6B7280", bg: "#F3F4F6", route: "/consultancy" },
      { title: "Estimated (Lakhs)", value: formatLakhs(consultancyStats.totalEstimated), icon: DollarSign, color: "#7C3AED", bg: "#EDE9FE", route: "/consultancy" },
      { title: "Received (Lakhs)", value: formatLakhs(consultancyStats.totalReceived), icon: DollarSign, color: "#0891B2", bg: "#CFFAFE", route: "/consultancy" },
    ],
    awards: [
      { title: "Total Awards", value: awardsStats.total, icon: Award, color: "#2563EB", bg: "#DBEAFE", route: "/awards" },
      { title: "Faculty", value: awardsStats.faculty, icon: Users, color: "#16A34A", bg: "#DCFCE7", route: "/awards?record_type=Faculty" },
      { title: "Student", value: awardsStats.student, icon: Users, color: "#7C3AED", bg: "#EDE9FE", route: "/awards?record_type=Student" },
      { title: "Departments", value: awardsStats.departments, icon: Building2, color: "#0891B2", bg: "#CFFAFE", route: "/awards" },
      { title: "Latest Year Entries", value: awardsStats.thisYear, icon: FolderKanban, color: "#F59E0B", bg: "#FEF3C7", route: "/awards" },
    ],
  };

  const renderModuleCharts = () => {
    if (selectedModule === "research") {
      return (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SectionCard title="Projects by Department">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stats.departmentChart} margin={{ top: 0, right: 10, left: -20, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="department" tick={{ fontSize: 11, fill: "#6B7280" }} angle={-35} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} name="Projects" />
                </BarChart>
              </ResponsiveContainer>
            </SectionCard>

            <SectionCard title="Status Distribution">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={stats.statusDistribution.filter((s) => s.value > 0)}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    dataKey="value"
                    nameKey="name"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {stats.statusDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SectionCard title="Projects by Year">
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={stats.projectsByYear} margin={{ top: 0, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#2563EB" strokeWidth={2} dot={{ fill: "#2563EB" }} name="Projects" />
                </LineChart>
              </ResponsiveContainer>
            </SectionCard>

            <SectionCard title="Top Faculty by Projects">
              {sortedTopFaculty.length === 0 ? (
                <p className="text-sm py-8 text-center text-muted-foreground">No data available</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left pb-2 font-medium text-muted-foreground">ID</th>
                      <th className="text-left pb-2 font-medium text-muted-foreground">Faculty Name</th>
                      <th className="text-right pb-2 font-medium text-muted-foreground">Projects</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedTopFaculty.map((f) => (
                      <tr key={f.id ?? f.name} className="border-b border-border/50">
                        <td className="py-2 font-mono text-xs text-primary">{f.id ?? "—"}</td>
                        <td className="py-2 text-foreground">
                          <Link
                            to="/research"
                            className="hover:underline text-primary"
                          >
                            {f.name}
                          </Link>
                        </td>
                        <td className="py-2 text-right font-semibold text-primary">{f.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>
          </div>

          <SectionCard title="Recent Projects">
            {recentProjects.length === 0 ? (
              <div className="text-center py-8">
                <FolderKanban size={40} className="mx-auto mb-3 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No projects with valid start dates.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {recentProjects.map((p) => (
                  <Link
                    key={p.id}
                    to={`/research-project/${p.id}`}
                    className="block rounded-xl p-4 transition-shadow hover:shadow-md no-underline border border-border bg-background"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-sm line-clamp-2 text-foreground">{p.title}</p>
                      <span
                        className="text-xs px-2 py-0.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: p.status === "ongoing" ? "#DCFCE7" : p.status === "completed" ? "#F3F4F6" : "#FEF3C7",
                          color: p.status === "ongoing" ? "#16A34A" : p.status === "completed" ? "#6B7280" : "#F59E0B",
                        }}
                      >
                        {p.status}
                      </span>
                    </div>
                    <p className="text-xs mt-2 text-muted-foreground">
                      {p.department ?? "—"} · {p.fundingAgency ?? "—"} · {formatDateSafe(p.startDate)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </SectionCard>
        </>
      );
    }

    if (selectedModule === "publications") {
      return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard title="Publications by Year">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={publicationsByYear.slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: "#6B7280" }} />
                <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </SectionCard>
          <SectionCard title="Indexed Distribution">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={[
                    { name: "Indexed", value: indexedCount },
                    { name: "Others", value: Math.max(0, publicationRows.length - indexedCount) },
                  ]}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={85}
                  label
                >
                  <Cell fill="#16A34A" />
                  <Cell fill="#6B7280" />
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </SectionCard>
        </div>
      );
    }

    if (selectedModule === "academicProjects") {
      return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard title="Academic Projects by Year">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={academicProjectsStats.yearDistribution ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#6B7280" }} />
                <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </SectionCard>
          <SectionCard title="Academic Projects by Branch">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={academicProjectsStats.branchDistribution ?? []}
                  dataKey="count"
                  nameKey="name"
                  outerRadius={95}
                  label
                >
                  {(academicProjectsStats.branchDistribution ?? []).map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </SectionCard>
        </div>
      );
    }

    if (selectedModule === "ipr") {
      return (
        <SectionCard title="IPR Status Distribution">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={[
                  { name: "Granted", value: iprStats.granted },
                  { name: "Published", value: iprStats.published },
                  { name: "Filed/Review", value: iprStats.filed },
                  { name: "Rejected", value: iprStats.rejected },
                ]}
                dataKey="value"
                nameKey="name"
                outerRadius={95}
                label
              >
                {COLORS.map((c, i) => (
                  <Cell key={i} fill={c} />
                ))}
              </Pie>
              <Legend />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </SectionCard>
      );
    }

    if (selectedModule === "consultancy") {
      return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard title="Consultancy Status">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={[
                  { name: "Active", value: consultancyStats.activeProjects },
                  { name: "Completed", value: consultancyStats.completedProjects },
                  { name: "Pending", value: consultancyStats.pendingProjects },
                ]}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#6B7280" }} />
                <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} />
                <Tooltip />
                <Bar dataKey="value" fill="#16A34A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </SectionCard>
          <SectionCard title="Estimated vs Received (Lakhs)">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={[
                  { name: "Estimated", value: consultancyStats.totalEstimated },
                  { name: "Received", value: consultancyStats.totalReceived },
                ]}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#6B7280" }} />
                <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} />
                <Tooltip />
                <Bar dataKey="value" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </SectionCard>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Awards by Category">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={awardsStats.byCategory ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="category_name" tick={{ fontSize: 11, fill: "#6B7280" }} angle={-25} textAnchor="end" interval={0} height={70} />
              <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} />
              <Tooltip />
              <Bar dataKey="count" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>
        <SectionCard title="Faculty vs Student Awards">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={[
                  { name: "Faculty", value: awardsStats.faculty },
                  { name: "Student", value: awardsStats.student },
                ]}
                dataKey="value"
                nameKey="name"
                outerRadius={95}
                label
              >
                <Cell fill="#7C3AED" />
                <Cell fill="#2563EB" />
              </Pie>
              <Legend />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </SectionCard>
      </div>
    );
  };

  if (statsLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="rounded-xl h-24 animate-pulse bg-muted/40" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm mt-1 text-muted-foreground">Research Management Portal Overview</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-2">
          <label htmlFor="module-nav" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Module Selector
          </label>
          <span className="text-xs text-muted-foreground">Metrics and charts update instantly</span>
        </div>
        <div className="relative">
          <select
            id="module-nav"
            className="mt-1 w-full appearance-none rounded-xl border border-border bg-background px-4 py-3 pr-10 text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-blue-300"
            value={selectedModule}
            onChange={(e) => setSelectedModule(e.target.value as ModuleKey)}
          >
            {MODULE_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {MODULE_OPTIONS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setSelectedModule(m.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${selectedModule === m.value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {kpisByModule[selectedModule].map(({ route, ...kpiProps }) => (
          <KpiCard key={kpiProps.title} {...kpiProps} to={route} />
        ))}
      </div>

      {renderModuleCharts()}
    </div>
  );
}
