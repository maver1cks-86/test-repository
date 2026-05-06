import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import axiosInstance from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  User,
  Mail,
  Shield,
  FolderKanban,
  BookOpen,
  Building2,
  Crown,
  GraduationCap,
  ExternalLink,
  Activity,
  CheckCircle,
  Users,
  LayoutDashboard,
  Plus,
  Trophy,
  FileText,
  UserCheck,
  TrendingUp,
  Clock,
} from "lucide-react";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { awardDetailPath } from "@/lib/routeConstants";

interface ProjectItem {
  id: number;
  title: string;
  department?: string | null;
  status?: string | null;
}

interface PublicationItem {
  id: number;
  title: string;
  year?: number | null;
  journal_name?: string | null;
}

// ─── Shared components ────────────────────────────────────────────────────────

function ProfileHeader({ initials, name, email, role, department }: {
  initials: string; name: string; email: string; role: string; department?: string;
}) {
  const roleColors: Record<string, { bg: string; text: string; icon: React.ElementType }> = {
    admin: { bg: "#FEF3C7", text: "#92400E", icon: Crown },
    faculty: { bg: "#DBEAFE", text: "#1E40AF", icon: BookOpen },
    student: { bg: "#DCFCE7", text: "#166534", icon: GraduationCap },
  };
  const rs = roleColors[role] ?? { bg: "#F3F4F6", text: "#374151", icon: User };
  const RoleIcon = rs.icon;

  return (
    <div
      className="rounded-xl p-6 flex items-center gap-5 flex-wrap"
      style={{ backgroundColor: "#FFFFFF", border: "1px solid #E5E7EB", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
    >
      <Avatar className="h-20 w-20 shrink-0">
        <AvatarFallback className="bg-primary text-primary-foreground text-xl font-bold">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <h1 className="text-2xl font-bold" style={{ color: "#111827" }}>{name || "—"}</h1>
        <div className="flex flex-wrap items-center gap-3 mt-2">
          <Badge
            className="text-xs font-semibold capitalize px-3 py-1"
            style={{ backgroundColor: rs.bg, color: rs.text, border: "none" }}
          >
            <RoleIcon className="h-3 w-3 mr-1 inline" />
            {role}
          </Badge>
          {department && (
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              <Building2 className="h-4 w-4" /> {department}
            </span>
          )}
        </div>
        {email && (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground mt-2">
            <Mail className="h-4 w-4" /> {email}
          </p>
        )}
      </div>
    </div>
  );
}

function AccountInfoCard({ name, email, role, department }: {
  name: string; email: string; role: string; department?: string;
}) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-base flex items-center gap-2"><Shield className="h-4 w-4" /> Account Information</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        {[
          { label: "Name", value: name || "—" },
          { label: "Email", value: email },
          { label: "Role", value: role, capitalize: true },
          ...(department ? [{ label: "Department", value: department }] : []),
        ].map(({ label, value, capitalize }) => (
          <div key={label} className="flex items-center gap-3">
            <span className="font-medium w-28 text-muted-foreground">{label}</span>
            <span className={capitalize ? "capitalize" : ""}>{value}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// ─── Admin Profile ────────────────────────────────────────────────────────────
interface AdminStats {
  totals: { achievements: number; projects: number; ipr: number; consultancy: number };
  users: { total: number; admins: number; students: number; recentUsers: { id: number; email: string; name: string; role: string; created_at: string }[] };
  recentActivity: {
    achievements: { id: string; title: string; person: string | null; dept: string | null; category: string | null; created_at: string | null }[];
    projects: { id: number; title: string; department: string | null; status: string | null; created_at: string | null }[];
  };
}
interface DashboardStats {
  total: number; ongoing: number; completed: number;
  totalFunding: number; uniqueAgencies: number; topFaculty: { id?: string; name: string; count: number }[];
}

function formatRelative(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return d.toLocaleDateString();
}

function AdminProfile() {
  const { data: projectStatsResp } = useQuery({
    queryKey: ["admin-profile-stats"],
    queryFn: () => axiosInstance.get<unknown, { success: boolean; data: DashboardStats }>("/v1/projects/dashboard"),
  });
  const { data: adminStatsResp } = useQuery({
    queryKey: ["admin-system-stats"],
    queryFn: () => axiosInstance.get<unknown, { success: boolean; data: AdminStats }>("/v1/admin/stats"),
  });

  const projectStats = projectStatsResp?.data;
  const adminData = adminStatsResp?.data;

  const quickLinks = [
    { label: "Manage Projects", to: "/research", icon: FolderKanban, color: "#2563EB", bg: "#DBEAFE" },
    { label: "Publications", to: "/publications", icon: BookOpen, color: "#7C3AED", bg: "#EDE9FE" },
    { label: "Awards", to: "/awards", icon: Trophy, color: "#D97706", bg: "#FEF3C7" },
    { label: "Faculty", to: "/faculty", icon: Users, color: "#0891B2", bg: "#CFFAFE" },
    { label: "Dashboard", to: "/", icon: LayoutDashboard, color: "#6B7280", bg: "#F3F4F6" },
  ];

  return (
    <>
      {/* System Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Achievements", value: adminData?.totals.achievements ?? "—", icon: Trophy, color: "#D97706", bg: "#FEF3C7" },
          { label: "Research Projects", value: adminData?.totals.projects ?? projectStats?.total ?? "—", icon: FolderKanban, color: "#2563EB", bg: "#DBEAFE" },
          { label: "IPR Records", value: adminData?.totals.ipr ?? "—", icon: FileText, color: "#7C3AED", bg: "#EDE9FE" },
          { label: "Consultancy", value: adminData?.totals.consultancy ?? "—", icon: Building2, color: "#0891B2", bg: "#CFFAFE" },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="rounded-xl border bg-card shadow-sm p-5 flex items-center gap-4">
            <div className="rounded-lg p-2.5 shrink-0" style={{ backgroundColor: bg }}>
              <Icon size={18} style={{ color }} />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Project Stats */}
      {projectStats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total Projects", value: projectStats.total ?? 0, icon: FolderKanban, color: "#2563EB", bg: "#DBEAFE" },
            { label: "Ongoing", value: projectStats.ongoing ?? 0, icon: Activity, color: "#16A34A", bg: "#DCFCE7" },
            { label: "Completed", value: projectStats.completed ?? 0, icon: CheckCircle, color: "#6B7280", bg: "#F3F4F6" },
            { label: "Agencies", value: projectStats.uniqueAgencies ?? 0, icon: Building2, color: "#0891B2", bg: "#CFFAFE" },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className="rounded-xl border bg-card shadow-sm p-5 flex items-center gap-4">
              <div className="rounded-lg p-2.5 shrink-0" style={{ backgroundColor: bg }}>
                <Icon size={18} style={{ color }} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* User Stats + Recent Users */}
      {adminData?.users && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" /> User Analytics
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "Total Users", value: adminData.users.total, icon: UserCheck, color: "#2563EB", bg: "#DBEAFE" },
                { label: "Admins", value: adminData.users.admins, icon: Crown, color: "#D97706", bg: "#FEF3C7" },
                { label: "Students", value: adminData.users.students, icon: GraduationCap, color: "#16A34A", bg: "#DCFCE7" },
              ].map(({ label, value, icon: Icon, color, bg }) => (
                <div key={label} className="rounded-lg border p-4 flex items-center gap-3">
                  <div className="rounded-md p-2 shrink-0" style={{ backgroundColor: bg }}>
                    <Icon size={16} style={{ color }} />
                  </div>
                  <div>
                    <p className="text-xl font-bold">{value}</p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                </div>
              ))}
            </div>
            {adminData.users.recentUsers.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Recently Registered</p>
                <div className="space-y-2">
                  {adminData.users.recentUsers.map((u) => (
                    <div key={u.id} className="flex items-center gap-3 py-1.5 border-b last:border-0 text-sm" style={{ borderColor: "#F3F4F6" }}>
                      <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold" style={{ backgroundColor: "#DBEAFE", color: "#2563EB" }}>
                        {(u.name || u.email).charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{u.name || u.email.split("@")[0]}</p>
                        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      </div>
                      <Badge variant="outline" className="text-xs capitalize shrink-0">{u.role}</Badge>
                      <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-1">
                        <Clock className="h-3 w-3" />{formatRelative(u.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Recent Activity Feed */}
      {adminData?.recentActivity && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Recent Achievements */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" /> Recent Achievements
              </CardTitle>
            </CardHeader>
            <CardContent>
              {adminData.recentActivity.achievements.length === 0 && (
                <p className="text-sm text-muted-foreground">No recent achievements.</p>
              )}
              <div className="space-y-2">
                {adminData.recentActivity.achievements.map((a) => (
                  <Link
                    key={a.id}
                    to={`/awards?search=${encodeURIComponent(a.title)}`}
                    className="flex items-start gap-3 py-2 border-b last:border-0 no-underline group"
                    style={{ borderColor: "#F3F4F6" }}
                  >
                    <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5" style={{ backgroundColor: "#FEF3C7" }}>
                      <Trophy size={12} style={{ color: "#D97706" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium line-clamp-1 group-hover:text-primary transition-colors">{a.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {[a.person, a.dept, a.category].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0 mt-1 flex items-center gap-1">
                      <Clock className="h-3 w-3" />{formatRelative(a.created_at)}
                    </span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Recent Projects */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-500" /> Recent Projects
              </CardTitle>
            </CardHeader>
            <CardContent>
              {adminData.recentActivity.projects.length === 0 && (
                <p className="text-sm text-muted-foreground">No recent projects.</p>
              )}
              <div className="space-y-2">
                {adminData.recentActivity.projects.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-start gap-3 p-3 rounded-lg"
                    style={{ border: "1px solid #F3F4F6" }}
                  >
                    <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5" style={{ backgroundColor: "#DBEAFE" }}>
                      <FolderKanban size={12} style={{ color: "#2563EB" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium line-clamp-1">{p.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {[p.department, p.status].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0 mt-1 flex items-center gap-1">
                      <Clock className="h-3 w-3" />{formatRelative(p.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Quick Links */}
      <Card>
        <CardHeader><CardTitle className="text-base">Quick Actions</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {quickLinks.map(({ label, to, icon: Icon, color, bg }) => (
              <Link
                key={to}
                to={to}
                className="flex items-center gap-3 p-3 rounded-xl border hover:shadow-md transition-all no-underline group"
                style={{ border: "1px solid #E5E7EB" }}
              >
                <div className="rounded-lg p-2 shrink-0 group-hover:scale-110 transition-transform" style={{ backgroundColor: bg }}>
                  <Icon size={16} style={{ color }} />
                </div>
                <span className="text-sm font-medium text-foreground">{label}</span>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  );
}

// ─── Faculty Profile ──────────────────────────────────────────────────────────
interface AwardItem {
  achievement_id: string;
  achievement_title: string;
  awarding_org_event?: string | null;
  academic_year?: string | null;
  prize_award?: string | null;
}

interface IprItem {
  id: number;
  title_of_invention?: string | null;
  status?: string | null;
  ipr_file_number?: string | null;
  filing_date?: string | null;
}

function FacultyProfile({ name, role }: { name: string; role: string }) {
  const { data: projectsData, isLoading: projectsLoading } = useQuery({
    queryKey: ["faculty-profile-projects", name],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: ProjectItem[]; meta: { total: number } }>(
        `/v1/projects?limit=50${name ? `&search=${encodeURIComponent(name)}` : ""}`
      ),
    enabled: !!name,
  });

  const { data: publicationsData, isLoading: pubsLoading } = useQuery({
    queryKey: ["faculty-profile-publications", name],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: PublicationItem[]; pagination: { total: number } }>(
        `/v1/publications?limit=50${name ? `&search=${encodeURIComponent(name)}` : ""}`
      ),
    enabled: !!name,
  });

  const { data: awardsData, isLoading: awardsLoading } = useQuery({
    queryKey: ["faculty-profile-awards", name],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: AwardItem[]; total: number }>(
        `/v1/achievements?limit=50${name ? `&search=${encodeURIComponent(name)}` : ""}`
      ),
    enabled: !!name,
  });

  const { data: iprData, isLoading: iprLoading } = useQuery({
    queryKey: ["faculty-profile-ipr", name],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: IprItem[]; pagination: { total: number } }>(
        `/v1/ipr?limit=50${name ? `&search=${encodeURIComponent(name)}` : ""}`
      ),
    enabled: !!name,
  });

  const projects: ProjectItem[] = projectsData?.data ?? [];
  const publications: PublicationItem[] = publicationsData?.data ?? [];
  const awards: AwardItem[] = awardsData?.data ?? [];
  const iprRecords: IprItem[] = iprData?.data ?? [];

  // Use server-reported totals so counts are accurate even when results are capped at limit=50
  const projectsTotal: number = projectsData?.meta?.total ?? projects.length;
  const publicationsTotal: number = publicationsData?.pagination?.total ?? publications.length;
  const awardsTotal: number = awardsData?.total ?? awards.length;
  const iprTotal: number = iprData?.pagination?.total ?? iprRecords.length;

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Projects", value: projectsLoading ? "…" : projectsTotal, icon: FolderKanban, color: "#2563EB", bg: "#DBEAFE" },
          { label: "Publications", value: pubsLoading ? "…" : publicationsTotal, icon: BookOpen, color: "#16A34A", bg: "#DCFCE7" },
          { label: "Awards", value: awardsLoading ? "…" : awardsTotal, icon: Trophy, color: "#D97706", bg: "#FEF3C7" },
          { label: "IPR", value: iprLoading ? "…" : iprTotal, icon: FileText, color: "#7C3AED", bg: "#EDE9FE" },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="rounded-xl border bg-card shadow-sm p-5 flex items-center gap-4">
            <div className="rounded-lg p-2.5 shrink-0" style={{ backgroundColor: bg }}>
              <Icon size={18} style={{ color }} />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FolderKanban className="h-4 w-4" />
            My Research Projects ({projectsLoading ? "…" : projectsTotal})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {projectsLoading && <div className="space-y-2">{[...Array(3)].map((_, i) => <div key={i} className="h-10 rounded animate-pulse bg-muted" />)}</div>}
          {!projectsLoading && projects.length === 0 && <p className="text-sm text-muted-foreground">No projects found.</p>}
          {!projectsLoading && projects.length > 0 && (
            <div className="space-y-2">
              {projects.slice(0, 8).map((p) => (
                <Link key={p.id} to={`/research-project/${p.id}`} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors no-underline" style={{ border: "1px solid #F3F4F6" }}>
                  <div>
                    <p className="text-sm font-medium text-foreground line-clamp-1">{p.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{p.department} · <span className="capitalize">{p.status}</span></p>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </Link>
              ))}
              {projectsTotal > 8 && <Link to="/research" className="block text-center text-sm text-primary mt-2">View all {projectsTotal} projects →</Link>}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            My Publications ({pubsLoading ? "…" : publicationsTotal})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pubsLoading && <div className="space-y-2">{[...Array(3)].map((_, i) => <div key={i} className="h-10 rounded animate-pulse bg-muted" />)}</div>}
          {!pubsLoading && publications.length === 0 && <p className="text-sm text-muted-foreground">No publications found.</p>}
          {!pubsLoading && publications.length > 0 && (
            <div className="space-y-2">
              {publications.slice(0, 8).map((p) => (
                <Link key={p.id} to={`/publications/${p.id}`} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors no-underline" style={{ border: "1px solid #F3F4F6" }}>
                  <div>
                    <p className="text-sm font-medium text-foreground line-clamp-1">{p.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{p.year}{p.journal_name ? ` · ${p.journal_name}` : ""}</p>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </Link>
              ))}
              {publicationsTotal > 8 && <Link to="/publications" className="block text-center text-sm text-primary mt-2">View all {publicationsTotal} publications →</Link>}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-500" />
            My Awards & Achievements ({awardsLoading ? "…" : awardsTotal})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {awardsLoading && <div className="space-y-2">{[...Array(3)].map((_, i) => <div key={i} className="h-10 rounded animate-pulse bg-muted" />)}</div>}
          {!awardsLoading && awards.length === 0 && <p className="text-sm text-muted-foreground">No awards found.</p>}
          {!awardsLoading && awards.length > 0 && (
            <div className="space-y-2">
              {awards.slice(0, 8).map((a) => (
                <Link key={a.achievement_id} to={awardDetailPath(a.achievement_id)} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors no-underline" style={{ border: "1px solid #F3F4F6" }}>
                  <div>
                    <p className="text-sm font-medium text-foreground line-clamp-1">{a.achievement_title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {[a.awarding_org_event, a.academic_year, a.prize_award].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </Link>
              ))}
              {awardsTotal > 8 && <Link to="/awards" className="block text-center text-sm text-primary mt-2">View all {awardsTotal} awards →</Link>}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4 text-purple-500" />
            My IPR ({iprLoading ? "…" : iprTotal})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {iprLoading && <div className="space-y-2">{[...Array(3)].map((_, i) => <div key={i} className="h-10 rounded animate-pulse bg-muted" />)}</div>}
          {!iprLoading && iprRecords.length === 0 && <p className="text-sm text-muted-foreground">No IPR records found.</p>}
          {!iprLoading && iprRecords.length > 0 && (
            <div className="space-y-2">
              {iprRecords.slice(0, 8).map((r) => (
                <Link key={r.id} to={`/ipr/${r.id}`} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors no-underline" style={{ border: "1px solid #F3F4F6" }}>
                  <div>
                    <p className="text-sm font-medium text-foreground line-clamp-1">{r.title_of_invention ?? "(Untitled)"}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {[r.ipr_file_number, r.status, r.filing_date].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </Link>
              ))}
              {iprTotal > 8 && <Link to="/ipr" className="block text-center text-sm text-primary mt-2">View all {iprTotal} IPR records →</Link>}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

// ─── Student Profile ──────────────────────────────────────────────────────────
function StudentProfileSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <GraduationCap className="h-4 w-4" /> My Academic Project
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-center py-6 text-muted-foreground space-y-3">
          <GraduationCap size={36} className="mx-auto opacity-30" />
          <p className="text-sm">View your academic project and team details in the Academic Projects section.</p>
          <Link
            to="/academic-projects"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Go to Academic Projects
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main Profile Component ───────────────────────────────────────────────────
export default function Profile() {
  const { user } = useAuth();

  if (!user) {
    return (
      <PageWrapper>
        <div className="text-center py-16 text-muted-foreground">
          <User size={48} className="mx-auto mb-4 opacity-30" />
          <p>You are not logged in.</p>
        </div>
      </PageWrapper>
    );
  }

  const rawInitials = (user.name || user.email)
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  // For students whose name/email starts with a roll number (digits), show 'S'
  const initials = user.role === "student" && /^\d/.test(rawInitials) ? "S" : rawInitials;

  return (
    <PageWrapper>
      <ProfileHeader
        initials={initials}
        name={user.name || ""}
        email={user.email}
        role={user.role}
        department={user.department}
      />

      <AccountInfoCard
        name={user.name || ""}
        email={user.email}
        role={user.role}
        department={user.department}
      />

      {/* Role-specific sections */}
      {user.role === "admin" && <AdminProfile />}
      {user.role === "faculty" && <FacultyProfile name={user.name || ""} role={user.role} />}
      {user.role === "student" && <StudentProfileSection />}

      {/* Fallback for unknown roles: show project/publication list */}
      {user.role !== "admin" && user.role !== "faculty" && user.role !== "student" && (
        <FacultyProfile name={user.name || ""} role={user.role} />
      )}
    </PageWrapper>
  );
}
