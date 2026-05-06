import { useState, useEffect, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { achievementsApi, Achievement, AchievementPerson } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { awardDetailPath, awardEditPath } from "@/lib/routeConstants";
import {
  Trophy, Award, GraduationCap, Users, Building2, Calendar,
  Plus, Search, RotateCcw, Download, LayoutList, LayoutGrid,
  Eye, Pencil, Trash2, X, ChevronLeft, ChevronRight,
  User, MapPin, BookOpen, Star, FileText, Filter,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface FilterState {
  search: string;
  department: string;
  record_type: string;
  category: string;
  year: string;
}
type ViewMode = "table" | "cards";
type FormData = {
  achievement_title: string; person_id: string; dept_id: string; category_id: string;
  achievement_type: string; academic_year: string; competition_event: string;
  awarding_org_event: string; date_period: string; prize_award: string;
  research_topic: string; guide_coguide: string; notes: string;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const EMPTY_FILTERS: FilterState = {
  search: "", department: "", record_type: "", category: "", year: "",
};
const EMPTY_FORM: FormData = {
  achievement_title: "", person_id: "", dept_id: "", category_id: "", achievement_type: "",
  academic_year: "", competition_event: "", awarding_org_event: "", date_period: "",
  prize_award: "", research_topic: "", guide_coguide: "", notes: "",
};
const PAGE_SIZES = [10, 20, 50];

// Static academic year range 2009-10 → 2025-26 (newest first)
const ACADEMIC_YEAR_OPTIONS: string[] = Array.from({ length: 17 }, (_, i) => {
  const start = 2025 - i;
  const end = (start + 1).toString().slice(-2);
  return `${start}-${end}`;
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function recordTypeBadge(type?: string | null): string {
  const map: Record<string, string> = {
    Faculty: "bg-purple-100 text-purple-700",
    Student: "bg-blue-100 text-blue-700",
    Alumni: "bg-green-100 text-green-700",
  };
  return map[type ?? ""] ?? "bg-gray-100 text-gray-600";
}

function RecordTypeDot({ type }: { type?: string | null }) {
  const c: Record<string, string> = { Faculty: "#9333EA", Student: "#2563EB", Alumni: "#16A34A" };
  return <span className="inline-block w-2 h-2 rounded-full mr-1.5 shrink-0" style={{ backgroundColor: c[type ?? ""] ?? "#6B7280" }} />;
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <tr className="border-b animate-pulse">
      {[20, 35, 15, 25, 45, 12, 18, 20].map((w, i) => (
        <td key={i} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded" style={{ width: `${w}%` }} /></td>
      ))}
    </tr>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-2xl border bg-white p-5 animate-pulse">
      <div className="flex justify-between mb-3">
        <div className="flex gap-2"><div className="h-5 w-16 bg-gray-100 rounded-full" /><div className="h-5 w-16 bg-gray-100 rounded-full" /></div>
        <div className="h-4 w-14 bg-gray-100 rounded" />
      </div>
      <div className="h-5 w-3/4 bg-gray-100 rounded mb-2" />
      <div className="h-4 w-1/2 bg-gray-100 rounded mb-3" />
      <div className="h-10 w-full bg-yellow-50 rounded mt-3" />
    </div>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon, label, value, color, bg, iconBg,
}: {
  icon: React.ElementType; label: string; value: number | string;
  color: string; bg: string; iconBg: string;
}) {
  return (
    <div className="rounded-2xl p-5 shadow-sm flex items-center gap-4 border" style={{ backgroundColor: bg }}>
      <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: iconBg }}>
        <Icon size={22} style={{ color }} />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900 leading-tight">{value}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

// ─── Pagination ───────────────────────────────────────────────────────────────

function PaginationBar({
  page, totalPages, total, pageSize, onPage, onPageSize,
}: {
  page: number; totalPages: number; total: number;
  pageSize: number; onPage: (p: number) => void; onPageSize: (s: number) => void;
}) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
    .reduce<(number | "...")[]>((acc, p, idx, arr) => {
      if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("...");
      acc.push(p);
      return acc;
    }, []);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <button className="h-8 w-8 rounded-lg border flex items-center justify-center disabled:opacity-40 hover:bg-gray-50 transition" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft className="h-4 w-4" />
      </button>
      {pages.map((p, idx) =>
        p === "..." ? (
          <span key={`e${idx}`} className="text-xs text-gray-400 px-1">…</span>
        ) : (
          <button key={p} onClick={() => onPage(p as number)}
            className={`h-8 w-8 rounded-lg text-xs font-medium transition ${p === page ? "bg-blue-600 text-white shadow-sm" : "border hover:bg-gray-50"}`}>
            {p}
          </button>
        )
      )}
      <button className="h-8 w-8 rounded-lg border flex items-center justify-center disabled:opacity-40 hover:bg-gray-50 transition" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        <ChevronRight className="h-4 w-4" />
      </button>
      <span className="text-xs text-gray-500">Page {page} of {totalPages} | {total} results</span>
      <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} className="h-8 px-2 rounded-lg border text-xs">
        {PAGE_SIZES.map((s) => <option key={s} value={s}>{s} / page</option>)}
      </select>
    </div>
  );
}

// ─── Achievement Card ─────────────────────────────────────────────────────────

function AchievementCard({
  a, onView, onEdit, onDelete, isAdmin,
}: {
  a: Achievement;
  onView: (a: Achievement) => void;
  onEdit: (a: Achievement) => void; onDelete: (a: Achievement) => void; isAdmin: boolean;
}) {
  return (
    <div
      className="rounded-2xl border bg-white shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col gap-2 cursor-pointer"
      onClick={() => onView(a)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {a.department?.dept_code && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 font-medium">{a.department.dept_code}</span>
          )}
          {a.person?.record_type && (
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${recordTypeBadge(a.person.record_type)}`}>{a.person.record_type}</span>
          )}
        </div>
        <span className="text-xs text-gray-400 shrink-0">{a.academic_year ?? "—"}</span>
      </div>
      <h3 className="font-semibold text-foreground text-sm line-clamp-2 leading-snug">{a.achievement_title}</h3>
      <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
        {a.person?.person_name && (
          <p><span className="font-medium text-foreground">Recipient:</span> {a.person.person_name}</p>
        )}
        {a.category?.category_name && (
          <p><span className="font-medium text-foreground">Category:</span> {a.category.category_name}</p>
        )}
        {a.awarding_org_event && (
          <p><span className="font-medium text-foreground">Organization/Event:</span> {a.awarding_org_event}</p>
        )}
        {a.prize_award && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 px-3 py-2 rounded-r-lg mt-1">
            <span className="text-xs font-semibold text-amber-700">🏆 {a.prize_award}</span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 mt-auto pt-3 border-t border-border/60">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={(e) => { e.stopPropagation(); onView(a); }}
          className="h-7 gap-1 text-xs"
        >
          <Eye size={12} /> View Details
        </Button>
        {isAdmin && (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={(e) => { e.stopPropagation(); onEdit(a); }}
              className="h-7 gap-1 text-xs"
            >
              <Pencil size={12} /> Edit
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={(e) => { e.stopPropagation(); onDelete(a); }}
              className="h-7 gap-1 text-xs"
            >
              <Trash2 size={12} /> Delete
            </Button>
          </>
        )}
      </div>
    </div>
  );
}


// ─── Delete Confirm ───────────────────────────────────────────────────────────

function DeleteConfirm({
  achievement, onConfirm, onCancel, isPending,
}: {
  achievement: Achievement; onConfirm: () => void; onCancel: () => void; isPending: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
            <Trash2 className="h-5 w-5 text-red-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Delete Achievement</h3>
            <p className="text-xs text-gray-500 mt-0.5">This action cannot be undone.</p>
          </div>
        </div>
        <p className="text-sm text-gray-600 mb-5 line-clamp-2">"{achievement.achievement_title}"</p>
        <div className="flex gap-2 justify-end">
          <button onClick={onCancel} disabled={isPending} className="px-4 py-2 text-sm rounded-lg border hover:bg-gray-50 transition">Cancel</button>
          <button onClick={onConfirm} disabled={isPending}
            className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition font-semibold flex items-center gap-1.5">
            {isPending ? <span className="h-3.5 w-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Awards() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("admin") || hasRole("faculty");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // State
  const [filters, setFilters] = useState<FilterState>({
    search: searchParams.get("search") ?? "",
    department: searchParams.get("department") ?? "",
    record_type: searchParams.get("record_type") ?? "",
    category: searchParams.get("category") ?? "",
    year: searchParams.get("year") ?? "",
  });
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);
  const [page, setPage] = useState(Number(searchParams.get("page")) || 1);
  const [pageSize, setPageSize] = useState(Number(searchParams.get("limit")) || 20);
  const [view, setView] = useState<ViewMode>(() => {
    const v = searchParams.get("view");
    return v === "table" ? "table" : "cards";
  });
  const [deleteTarget, setDeleteTarget] = useState<Achievement | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Debounce search
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => { setDebouncedSearch(filters.search.trim()); setPage(1); }, 300);
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [filters.search]);

  // Sync URL params
  useEffect(() => {
    const params: Record<string, string> = {};
    if (debouncedSearch) params.search = debouncedSearch;
    if (filters.department) params.department = filters.department;
    if (filters.record_type) params.record_type = filters.record_type;
    if (filters.category) params.category = filters.category;
    if (filters.year) params.year = filters.year;
    if (page > 1) params.page = String(page);
    if (pageSize !== 20) params.limit = String(pageSize);
    if (view !== "cards") params.view = view;
    setSearchParams(params, { replace: true });
  }, [debouncedSearch, filters.department, filters.record_type, filters.category, filters.year, page, pageSize, view, setSearchParams]);

  // Queries
  const { data: statsResp } = useQuery({ queryKey: ["ach-stats"], queryFn: () => achievementsApi.getStats(), retry: 1 });
  const { data: filtersResp } = useQuery({ queryKey: ["ach-filters"], queryFn: () => achievementsApi.getFilters(), retry: 1 });
  const { data: listResp, isLoading, isError, refetch } = useQuery({
    queryKey: ["ach-list", debouncedSearch, filters.department, filters.record_type, filters.category, filters.year, page, pageSize],
    queryFn: () => achievementsApi.getAll({
      search: debouncedSearch || undefined, department: filters.department || undefined,
      record_type: filters.record_type || undefined, category: filters.category || undefined,
      academic_year: filters.year || undefined,
      page, limit: pageSize,
    }),
    retry: 1,
  });

  const stats = statsResp?.data;
  const filterOptions = filtersResp?.data ?? { departments: [], categories: [], academic_years: [], record_types: [] as string[] };
  const records = listResp?.data ?? [];
  const total = listResp?.total ?? 0;
  const totalPages = listResp?.totalPages ?? 1;

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => achievementsApi.delete(id),
    onSuccess: (_, deletedId) => {
      // Optimistically remove the item so the list updates immediately
      queryClient.setQueriesData<any>({ queryKey: ["ach-list"] }, (prev: any) => {
        if (!prev?.data) return prev;
        return { ...prev, data: prev.data.filter((a: any) => String(a.achievement_id) !== String(deletedId)), total: Math.max(0, (prev.total ?? 1) - 1) };
      });
      queryClient.invalidateQueries({ queryKey: ["ach-list"] });
      queryClient.invalidateQueries({ queryKey: ["ach-stats"] });
      toast({ title: "Achievement deleted successfully" });
      setDeleteTarget(null);
    },
    onError: (err: Error) => toast({ title: "Delete failed", description: err?.message, variant: "destructive" }),
  });

  const setFilter = useCallback((key: keyof FilterState, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value })); setPage(1);
  }, []);
  const resetFilters = useCallback(() => { setFilters(EMPTY_FILTERS); setPage(1); }, []);
  const handleExportCSV = () => {
    const qs = new URLSearchParams();
    if (debouncedSearch) qs.set("search", debouncedSearch);
    if (filters.department) qs.set("department", filters.department);
    if (filters.record_type) qs.set("record_type", filters.record_type);
    if (filters.category) qs.set("category", filters.category);
    if (filters.year) qs.set("academic_year", filters.year);
    const base = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    window.open(`${base}/v1/achievements/export?${qs.toString()}`, "_blank");
    setShowExportMenu(false);
  };
  const hasActiveFilters = !!(debouncedSearch || filters.department || filters.record_type || filters.category || filters.year);

  return (
    <PageWrapper>
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="rounded-2xl px-6 py-5 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1e3a8a 0%, #2563eb 70%, #3b82f6 100%)" }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10" />
        <div className="absolute right-20 -bottom-8 w-24 h-24 rounded-full bg-white/5" />
        <div className="relative flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
              <Trophy className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-wide">Awards &amp; Achievements</h1>
              <p className="text-white/75 mt-0.5 text-sm">VNRVJIET — Faculty, Student &amp; Alumni Recognitions</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowExportMenu((v) => !v)}
                className="bg-white/10 hover:bg-white/20 text-white border-white/30 gap-1.5 transition"
              >
                <Download className="h-4 w-4" /> Export
              </Button>
              <AnimatePresence>
                {showExportMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-1 bg-white rounded-xl shadow-xl border w-40 z-10 overflow-hidden"
                  >
                    <button onClick={handleExportCSV}
                      className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5" /> Export CSV
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            {isAdmin && (
              <Button
                asChild
                size="sm"
                className="bg-white text-blue-700 hover:bg-blue-50 font-semibold gap-1.5 transition shadow-sm"
              >
                <Link to="/awards/add">
                  <Plus className="h-4 w-4" /> Add Achievement
                </Link>
              </Button>
            )}
          </div>
        </div>
      </motion.div>

      {/* ── Stats ───────────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.08 }}
        className="grid grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <StatCard icon={Award} label="Total Achievements" value={stats?.total ?? "—"} color="#2563EB" bg="white" iconBg="#DBEAFE" />
        <StatCard icon={GraduationCap} label="Faculty Achievements" value={stats?.faculty ?? "—"} color="#9333EA" bg="#FAF5FF" iconBg="#EDE9FE" />
        <StatCard icon={Users} label="Student Achievements" value={stats?.student ?? "—"} color="#2563EB" bg="#EFF6FF" iconBg="#BFDBFE" />
        <StatCard icon={Building2} label="Departments" value={stats?.departments ?? "—"} color="#D97706" bg="#FFFBEB" iconBg="#FDE68A" />
        <StatCard icon={Calendar} label={stats?.latestYear ?? "This Year"} value={stats?.thisYear ?? "—"} color="#16A34A" bg="#F0FDF4" iconBg="#BBF7D0" />
      </motion.div>

      {/* ── Filters ─────────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.15 }}
        className="bg-white rounded-2xl border shadow-sm p-4 space-y-3"
      >
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input type="text"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition"
            placeholder="Search achievements, people, organisations..."
            value={filters.search} onChange={(e) => setFilter("search", e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Filter className="h-4 w-4 text-gray-400 shrink-0" />
          <select value={filters.department} onChange={(e) => setFilter("department", e.target.value)}
            className="px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-blue-200 transition bg-white appearance-none" style={{ minWidth: 155 }}>
            <option value="">All Departments</option>
            {filterOptions.departments.map((d) => <option key={d.dept_code} value={d.dept_code}>{d.dept_code}</option>)}
          </select>
          <select value={filters.record_type} onChange={(e) => setFilter("record_type", e.target.value)}
            className="px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-blue-200 transition bg-white appearance-none" style={{ minWidth: 140 }}>
            <option value="">All Types</option>
            {(filterOptions.record_types.length ? filterOptions.record_types : ["Faculty", "Student", "Alumni"]).map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select value={filters.category} onChange={(e) => setFilter("category", e.target.value)}
            className="px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-blue-200 transition bg-white appearance-none" style={{ minWidth: 180 }}>
            <option value="">All Categories</option>
            {filterOptions.categories.map((c) => <option key={c.category_id} value={c.category_name}>{c.category_name}</option>)}
          </select>
          {/* Year filter: static 2009-2026 academic years */}
          <div className="flex items-center gap-1.5 rounded-lg border bg-white px-2 py-1.5" style={{ minWidth: 180 }}>
            <Calendar className="h-3.5 w-3.5 text-gray-400 shrink-0" />
            <span className="text-xs text-gray-500 shrink-0">Year</span>
            <select value={filters.year} onChange={(e) => setFilter("year", e.target.value)}
              className="text-sm outline-none bg-transparent focus:outline-none" style={{ minWidth: 100 }}>
              <option value="">All Years</option>
              {ACADEMIC_YEAR_OPTIONS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          {hasActiveFilters && (
            <button onClick={resetFilters} className="px-3 py-2 rounded-lg border text-sm text-gray-600 hover:bg-gray-50 transition flex items-center gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          )}
        </div>
      </motion.div>

      {/* ── Results + view toggle ────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-gray-500">
          {isLoading ? <span className="animate-pulse">Loading…</span> : (
            <><strong className="text-gray-900">{records.length}</strong> of <strong className="text-gray-900">{total}</strong> achievements</>
          )}
        </p>
        <div className="flex items-center rounded-lg border overflow-hidden">
          <button onClick={() => setView("table")}
            className={`px-3 py-1.5 text-sm flex items-center gap-1.5 transition ${view === "table" ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
            <LayoutList className="h-3.5 w-3.5" /> Table
          </button>
          <button onClick={() => setView("cards")}
            className={`px-3 py-1.5 text-sm flex items-center gap-1.5 transition ${view === "cards" ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
            <LayoutGrid className="h-3.5 w-3.5" /> Cards
          </button>
        </div>
      </div>

      {/* ── Error ───────────────────────────────────────────────────────────── */}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <X className="h-4 w-4 shrink-0" />
            Unable to load achievements. Please check your connection or try again.
          </div>
          <button
            onClick={() => refetch()}
            className="shrink-0 text-xs px-3 py-1.5 rounded-lg border border-red-300 hover:bg-red-100 transition font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Table view (desktop) ─────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {!isError && view === "table" && (
          <motion.div
            key="table"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="bg-white rounded-2xl border shadow-sm overflow-hidden hidden sm:block"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-50 border-b z-10">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider w-20">#</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Person</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">Dept</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden lg:table-cell">Category</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider" style={{ minWidth: 260 }}>Achievement</th>
                    <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Year</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden xl:table-cell">Type</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading && Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)}
                  {!isLoading && records.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-16 text-center">
                        <div className="flex flex-col items-center gap-3 text-gray-400">
                          <Trophy className="h-12 w-12 text-gray-200" />
                          <p className="font-medium text-gray-600">No achievements found</p>
                          <p className="text-xs">Try adjusting your filters or add a new achievement</p>
                          {hasActiveFilters && (
                            <button onClick={resetFilters} className="mt-1 px-4 py-1.5 rounded-lg border text-xs text-blue-600 border-blue-200 hover:bg-blue-50 transition">
                              Clear Filters
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                  {!isLoading && records.map((a) => (
                    <tr key={a.achievement_id} className="border-b last:border-0 hover:bg-blue-50/30 transition-colors cursor-pointer" onClick={() => navigate(awardDetailPath(a.achievement_id))}>
                      <td className="px-4 py-3"><span className="text-xs text-gray-400 font-mono">{a.achievement_id}</span></td>
                      <td className="px-4 py-3 min-w-[150px]">
                        {a.person ? (
                          <div>
                            <p className="font-medium text-gray-900 leading-snug line-clamp-1 max-w-[200px]" title={a.person.person_name}>{a.person.person_name}</p>
                            <span className={`inline-flex items-center text-xs px-1.5 py-0.5 rounded-full mt-0.5 ${recordTypeBadge(a.person.record_type)}`}>
                              <RecordTypeDot type={a.person.record_type} />{a.person.record_type}
                            </span>
                            {a.person.roll_number && <p className="text-xs text-gray-400 mt-0.5 font-mono">{a.person.roll_number}</p>}
                          </div>
                        ) : <span className="text-gray-400 text-xs">—</span>}
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        {a.department?.dept_code
                          ? <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600 font-medium">{a.department.dept_code}</span>
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell max-w-[140px]">
                        {a.category?.category_name
                          ? <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium line-clamp-1 block" title={a.category.category_name}>{a.category.category_name}</span>
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3" style={{ maxWidth: 320 }}>
                        <p className="font-semibold text-gray-900 text-sm line-clamp-2 leading-snug">{a.achievement_title}</p>
                        {a.competition_event && <p className="text-xs text-gray-400 italic mt-0.5 line-clamp-1">{a.competition_event}</p>}
                        {a.awarding_org_event && <p className="text-xs text-blue-500 mt-0.5 line-clamp-1">{a.awarding_org_event}</p>}
                        {a.prize_award && <p className="text-xs text-amber-600 font-bold mt-0.5">🏆 {a.prize_award}</p>}
                        {a.notes && <p className="text-xs text-gray-400 italic mt-0.5 line-clamp-1">{a.notes}</p>}
                      </td>
                      <td className="px-4 py-3 text-center text-xs text-gray-500 whitespace-nowrap">{a.academic_year ?? "—"}</td>
                      <td className="px-4 py-3 hidden xl:table-cell">
                        {a.achievement_type
                          ? <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 font-medium whitespace-nowrap">{a.achievement_type}</span>
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={(e) => { e.stopPropagation(); navigate(awardDetailPath(a.achievement_id)); }} className="h-7 px-2 text-xs rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50 transition flex items-center gap-1">
                            <Eye className="h-3 w-3" /> View
                          </button>
                          {isAdmin && (
                            <>
                              <button onClick={(e) => { e.stopPropagation(); navigate(awardEditPath(a.achievement_id)); }} className="h-7 w-7 flex items-center justify-center rounded-lg border border-amber-200 text-amber-600 hover:bg-amber-50 transition">
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); setDeleteTarget(a); }} className="h-7 w-7 flex items-center justify-center rounded-lg border border-red-200 text-red-500 hover:bg-red-50 transition">
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Mobile fallback (table → cards) ─────────────────────────────────── */}
      {!isError && view === "table" && (
        <div className="sm:hidden space-y-3">
          {isLoading && Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
          {!isLoading && records.length === 0 && (
            <div className="py-16 text-center flex flex-col items-center gap-3 text-gray-400">
              <Trophy className="h-12 w-12 text-gray-200" />
              <p className="font-medium text-gray-600">No achievements found</p>
              {hasActiveFilters && (
                <button onClick={resetFilters} className="px-4 py-1.5 rounded-lg border text-xs text-blue-600 border-blue-200 hover:bg-blue-50 transition">Clear Filters</button>
              )}
            </div>
          )}
          {!isLoading && records.map((a) => (
            <AchievementCard key={a.achievement_id} a={a} onView={(ac) => navigate(awardDetailPath(ac.achievement_id))} onEdit={(ac) => navigate(awardEditPath(ac.achievement_id))} onDelete={setDeleteTarget} isAdmin={isAdmin} />
          ))}
        </div>
      )}

      {/* ── Card view ───────────────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {!isError && view === "cards" && (
          <motion.div
            key="cards"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
          >
            {isLoading && Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
            {!isLoading && records.length === 0 && (
              <div className="col-span-full py-16 text-center flex flex-col items-center gap-3 text-gray-400">
                <Trophy className="h-12 w-12 text-gray-200" />
                <p className="font-medium text-gray-600">No achievements found</p>
                <p className="text-xs">Try adjusting your filters or add a new achievement</p>
                {hasActiveFilters && (
                  <button onClick={resetFilters} className="mt-1 px-4 py-1.5 rounded-lg border text-xs text-blue-600 border-blue-200 hover:bg-blue-50 transition">Clear Filters</button>
                )}
              </div>
            )}
            {!isLoading && records.map((a) => (
              <AchievementCard key={a.achievement_id} a={a} onView={(ac) => navigate(awardDetailPath(ac.achievement_id))} onEdit={(ac) => navigate(awardEditPath(ac.achievement_id))} onDelete={setDeleteTarget} isAdmin={isAdmin} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Pagination ──────────────────────────────────────────────────────── */}
      {!isLoading && totalPages > 1 && (
        <PaginationBar page={page} totalPages={totalPages} total={total}
          pageSize={pageSize} onPage={setPage} onPageSize={(s) => { setPageSize(s); setPage(1); }} />
      )}

      {/* ── Overlays ────────────────────────────────────────────────────────── */}
      {deleteTarget && (
        <DeleteConfirm achievement={deleteTarget}
          onConfirm={() => deleteMutation.mutate(deleteTarget.achievement_id)}
          onCancel={() => setDeleteTarget(null)} isPending={deleteMutation.isPending} />
      )}
    </PageWrapper>
  );
}
