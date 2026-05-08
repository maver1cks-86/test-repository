/* import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { researchApi, ResearchItem } from "@/services/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  BookOpen,
  FolderKanban,
  Activity,
  LayoutGrid,
  Search,
  SlidersHorizontal,
  Eye,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  X,
  Pencil,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

// ─── Status Badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status?: string | null }) {
  const key = (status || "").toLowerCase();
  const styles: Record<string, string> = {
    ongoing:   "bg-emerald-100 text-emerald-700 border-emerald-200",
    completed: "bg-blue-100 text-blue-700 border-blue-200",
    upcoming:  "bg-amber-100 text-amber-700 border-amber-200",
  };
  return (
    <Badge variant="outline" className={`capitalize font-semibold ${styles[key] || "bg-gray-100 text-gray-700 border-gray-200"}`}>
      {status || "—"}
    </Badge>
  );
}

// ─── Types ───────────────────────────────────────────────────────────────────
type ActiveTab = "all" | "publication" | "project";
const ITEMS_PER_PAGE = 12;

// ─── Stat Card ───────────────────────────────────────────────────────────────
function StatCard({
  label,
  value,
  icon: Icon,
  iconBg,
  iconColor,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl p-5 bg-white border border-border shadow-sm">
      <div
        className="flex items-center justify-center rounded-xl shrink-0"
        style={{ width: 48, height: 48, backgroundColor: iconBg }}
      >
        <Icon size={22} style={{ color: iconColor }} />
      </div>
      <div>
        <p className="text-2xl font-bold leading-tight text-foreground">{value}</p>
        <p className="text-xs mt-0.5 text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

// ─── Publication Card ────────────────────────────────────────────────────────
function PublicationCard({ item }: { item: ResearchItem }) {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const isAdmin = hasRole("admin");
  return (
    <div
      className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-3 shadow-sm transition-shadow hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-full"
      onClick={() => navigate(`/research/publication/${item.id}`)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span
              className="text-xs px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{ backgroundColor: "#EFF6FF", color: "#2563EB" }}
            >
              Publication
            </span>
            {item.year && (
              <span className="text-xs text-muted-foreground font-medium">
                {item.year}
              </span>
            )}
          </div>
          <h3 className="font-semibold text-sm line-clamp-2 leading-snug text-foreground">
            {item.title}
          </h3>
        </div>
      </div>

      <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
        {item.facultyName && (
          <p><span className="font-medium text-foreground">Faculty:</span> {item.facultyName}</p>
        )}
        {item.publicationType && (
          <p><span className="font-medium text-foreground">Type:</span> <span className="capitalize">{item.publicationType}</span></p>
        )}
        {item.indexing && item.indexing.length > 0 && (
          <p><span className="font-medium text-foreground">Indexing:</span> {item.indexing.join(", ")}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        {item.doi && (
          <a
            href={`https://doi.org/${item.doi}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            <ExternalLink className="h-3 w-3" /> DOI
          </a>
        )}
      </div>

      <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/60">
        <Button
          asChild
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <Link to={`/research/publication/${item.id}`}>
            <Eye size={12} /> View Details
          </Link>
        </Button>
        {isAdmin && (
          <>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-7 gap-1 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <Link to={`/publications/${item.id}/edit`}>
                <Pencil size={12} /> Edit
              </Link>
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="h-7 gap-1 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm("Are you sure you want to delete this publication?")) {
                  window.location.href = `/publications/${item.id}`;
                }
              }}
            >
              <Trash2 size={12} /> Delete
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Project Card ────────────────────────────────────────────────────────────
function ProjectCard({ item }: { item: ResearchItem }) {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const isAdmin = hasRole("admin");
  return (
    <div
      className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-3 shadow-sm transition-shadow hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-full"
      onClick={() => navigate(`/research-project/${item.id}`)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span
              className="text-xs px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{ backgroundColor: "#DCFCE7", color: "#16A34A" }}
            >
              Research Project
            </span>
            {item.status && (
              <StatusBadge status={item.status} />
            )}
          </div>
          <h3 className="font-semibold text-sm line-clamp-2 leading-snug text-foreground">
            {item.title}
          </h3>
        </div>
      </div>

      <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
        {item.agency && (
          <p><span className="font-medium text-foreground">Agency:</span> {item.agency}</p>
        )}
        {item.pi && (
          <p><span className="font-medium text-foreground">PI:</span> {item.pi}</p>
        )}
        {item.amount != null && (
          <p><span className="font-medium text-foreground">Amount:</span> ₹{item.amount.toLocaleString()}</p>
        )}
        {item.department && (
          <p><span className="font-medium text-foreground">Department:</span> {item.department}</p>
        )}
        {(item.startDate || item.endDate) && (
          <p>
            <span className="font-medium text-foreground">Duration:</span>{" "}
            {item.startDate ? new Date(item.startDate).getFullYear() : "?"}–
            {item.endDate ? new Date(item.endDate).getFullYear() : "?"}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/60">
        <Button
          asChild
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <Link to={`/research-project/${item.id}`}>
            <Eye size={12} /> View Details
          </Link>
        </Button>
        {isAdmin && (
          <>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-7 gap-1 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <Link to={`/research-project/${item.id}/edit`}>
                <Pencil size={12} /> Edit
              </Link>
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="h-7 gap-1 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm(`Are you sure you want to delete "${item.title}"?`)) {
                  window.location.href = `/research-project/${item.id}`;
                }
              }}
            >
              <Trash2 size={12} /> Delete
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Filter Panel ────────────────────────────────────────────────────────────
function FilterPanel({
  items,
  department,
  setDepartment,
  yearFilter,
  setYearFilter,
  statusFilter,
  setStatusFilter,
  indexingFilter,
  setIndexingFilter,
  onClear,
  onClose,
}: {
  items: ResearchItem[];
  department: string;
  setDepartment: (v: string) => void;
  yearFilter: string;
  setYearFilter: (v: string) => void;
  statusFilter: string;
  setStatusFilter: (v: string) => void;
  indexingFilter: string;
  setIndexingFilter: (v: string) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const departments = useMemo(() => {
    const s = new Set<string>();
    items.forEach((i) => { if (i.department) s.add(i.department); });
    return [...s].sort();
  }, [items]);

  const years = useMemo(() => {
    const s = new Set<number>();
    items.forEach((i) => { if (i.year) s.add(i.year); });
    return [...s].sort((a, b) => b - a);
  }, [items]);

  const indexingOptions = useMemo(() => {
    const s = new Set<string>();
    items.forEach((i) => i.indexing?.forEach((x) => s.add(x)));
    return [...s].sort();
  }, [items]);

  return (
    <Card className="sticky top-6 w-64 shrink-0">
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">Filters</h3>
          <button onClick={onClose}><X className="h-4 w-4 text-muted-foreground" /></button>
        </div>

        <FilterSection title="Department">
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full text-sm border rounded-md px-2 py-1.5 outline-none bg-white"
          >
            <option value="">All Departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </FilterSection>

        <FilterSection title="Year">
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="w-full text-sm border rounded-md px-2 py-1.5 outline-none bg-white"
          >
            <option value="">All Years</option>
            {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
          </select>
        </FilterSection>

        <FilterSection title="Project Status">
          {["ongoing", "completed", "upcoming"].map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm capitalize cursor-pointer">
              <input
                type="radio"
                name="status"
                value={s}
                checked={statusFilter === s}
                onChange={() => setStatusFilter(statusFilter === s ? "" : s)}
              />
              {s}
            </label>
          ))}
        </FilterSection>

        {indexingOptions.length > 0 && (
          <FilterSection title="Indexing">
            <select
              value={indexingFilter}
              onChange={(e) => setIndexingFilter(e.target.value)}
              className="w-full text-sm border rounded-md px-2 py-1.5 outline-none bg-white"
            >
              <option value="">All</option>
              {indexingOptions.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </FilterSection>
        )}

        <button className="text-xs text-primary hover:underline w-full text-left" onClick={onClear}>
          Clear Filters
        </button>
      </CardContent>
    </Card>
  );
}

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground mb-1.5 uppercase tracking-wider">{title}</p>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

// ─── Pagination ───────────────────────────────────────────────────────────────
function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const windowSize = 7;
  const half = Math.floor(windowSize / 2);
  let start = Math.max(1, page - half);
  let end = Math.min(totalPages, start + windowSize - 1);
  if (end - start < windowSize - 1) start = Math.max(1, end - windowSize + 1);
  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);

  return (
    <div className="flex items-center justify-center gap-1 py-4">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft className="h-4 w-4" />
      </Button>
      {start > 1 && <span className="px-2 text-muted-foreground">…</span>}
      {pages.map((p) => (
        <Button
          key={p}
          variant={page === p ? "default" : "outline"}
          size="icon"
          className="h-8 w-8 text-xs"
          onClick={() => onPage(p)}
        >
          {p}
        </Button>
      ))}
      {end < totalPages && <span className="px-2 text-muted-foreground">…</span>}
      <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ResearchDashboard() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("all");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [indexingFilter, setIndexingFilter] = useState("");
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const { data: statsResp } = useQuery({
    queryKey: ["research-stats"],
    queryFn: () => researchApi.getResearchStats(),
  });

  const stats = statsResp?.data;

  const { data: researchResp, isLoading } = useQuery({
    queryKey: ["research-all"],
    queryFn: () => researchApi.getResearch({ limit: 1000 }),
  });

  const allItems = researchResp?.data ?? [];

  const filtered = useMemo(() => {
    let items = [...allItems];
    if (activeTab !== "all") items = items.filter((i) => i.recordType === activeTab);
    if (search) {
      const s = search.toLowerCase();
      items = items.filter(
        (i) =>
          i.title?.toLowerCase().includes(s) ||
          i.facultyName?.toLowerCase().includes(s) ||
          i.authors?.toLowerCase().includes(s) ||
          i.journal?.toLowerCase().includes(s) ||
          i.abstract?.toLowerCase().includes(s) ||
          i.keywords?.toLowerCase().includes(s) ||
          i.pi?.toLowerCase().includes(s) ||
          i.agency?.toLowerCase().includes(s)
      );
    }
    if (department) items = items.filter((i) => i.department === department);
    if (yearFilter) items = items.filter((i) => String(i.year) === yearFilter);
    if (statusFilter) items = items.filter((i) => i.status === statusFilter);
    if (indexingFilter) items = items.filter((i) => i.indexing?.includes(indexingFilter));
    return items;
  }, [allItems, activeTab, search, department, yearFilter, statusFilter, indexingFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const clearFilters = () => {
    setDepartment("");
    setYearFilter("");
    setStatusFilter("");
    setIndexingFilter("");
    setPage(1);
  };

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    setPage(1);
  };

  const tabs: { key: ActiveTab; label: string; icon: React.ElementType; count?: number }[] = [
    { key: "all", label: "All Research", icon: LayoutGrid, count: allItems.length },
    { key: "publication", label: "Publications", icon: BookOpen, count: allItems.filter((i) => i.recordType === "publication").length },
    { key: "project", label: "Projects", icon: FolderKanban, count: allItems.filter((i) => i.recordType === "project").length },
  ];

  return (
    <div className="space-y-6">
      <div
        className="rounded-xl px-6 py-5 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 60%, #3B82F6 100%)" }}
      >
        <div
          className="absolute -right-8 -top-8 rounded-full opacity-10"
          style={{ width: 160, height: 160, backgroundColor: "white" }}
        />
        <div className="relative flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <FolderKanban className="h-7 w-7 text-white/90" />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-wide">Research Dashboard</h1>
              <p className="text-white/75 mt-0.5 text-sm">
                Unified view of Research Publications &amp; Projects
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard label="Total Publications" value={stats?.totalPublications ?? "—"} icon={BookOpen} iconBg="#DBEAFE" iconColor="#2563EB" />
        <StatCard label="Total Projects" value={stats?.totalProjects ?? "—"} icon={FolderKanban} iconBg="#DCFCE7" iconColor="#16A34A" />
        <StatCard label="Active Projects" value={stats?.activeProjects ?? "—"} icon={Activity} iconBg="#FEF3C7" iconColor="#F59E0B" />
        <StatCard label="Indexed Papers" value={stats?.indexedPublications ?? "—"} icon={BookOpen} iconBg="#EDE9FE" iconColor="#7C3AED" />
        <StatCard label="Departments" value={stats?.departments ?? "—"} icon={LayoutGrid} iconBg="#CFFAFE" iconColor="#0891B2" />
      </div>

      <div className="flex gap-1 p-1 rounded-xl bg-gray-200">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className="flex-1 flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-colors"
            style={{
              backgroundColor: activeTab === tab.key ? "#2563EB" : "transparent",
              color: activeTab === tab.key ? "#FFFFFF" : "#374151",
            }}
          >
            <tab.icon size={15} />
            {tab.label}
            {tab.count !== undefined && (
              <span
                className="text-xs px-1.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: activeTab === tab.key ? "rgba(255,255,255,0.25)" : "#D1D5DB",
                  color: activeTab === tab.key ? "#FFFFFF" : "#374151",
                }}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-52">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by title, faculty, journal, agency..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Button variant="outline" className="gap-2" onClick={() => setShowFilters(!showFilters)}>
          <SlidersHorizontal className="h-4 w-4" />
          Filters
        </Button>
      </div>

      <div className="flex gap-6 items-start">
        <div className="flex-1 min-w-0">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-52 rounded-2xl animate-pulse bg-muted/40" />
              ))}
            </div>
          ) : paginated.length === 0 ? (
            <div className="text-center py-16">
              <LayoutGrid size={40} className="mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground">No results found.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {paginated.map((item) =>
                item.recordType === "publication" ? (
                  <PublicationCard key={`pub-${item.id}`} item={item} />
                ) : (
                  <ProjectCard key={`proj-${item.id}`} item={item} />
                )
              )}
            </div>
          )}
          <Pagination page={page} totalPages={totalPages} onPage={(p) => setPage(p)} />
        </div>

        {showFilters && (
          <FilterPanel
            items={allItems}
            department={department}
            setDepartment={setDepartment}
            yearFilter={yearFilter}
            setYearFilter={setYearFilter}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            indexingFilter={indexingFilter}
            setIndexingFilter={setIndexingFilter}
            onClear={clearFilters}
            onClose={() => setShowFilters(false)}
          />
        )}
      </div>
    </div>
  );
}
