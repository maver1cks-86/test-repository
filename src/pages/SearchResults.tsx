import { useState, useEffect, useRef } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  Search,
  BookOpen,
  User,
  Briefcase,
  Loader2,
  ArrowRight,
  X,
  ShieldCheck,
  Trophy,
  GraduationCap,
  FlaskConical,
  Banknote,
  Users,
  CalendarDays,
  UserCircle,
  LayoutList,
  Layers,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import axiosInstance from "@/services/api";

interface SearchResult {
  category: string;
  id: string | number;
  title: string;
  subtitle?: string;
  url: string;
}

const CATEGORIES = [
  "Journal Publication",
  "Conference Publication",
  "Book Chapter",
  "Research Project",
  "Funded Project",
  "Faculty",
  "Consultancy",
  "IPR",
  "Award",
  "Academic Project",
  "Student",
  "Club",
  "Club Event",
];

const categoryIcon: Record<string, React.ElementType> = {
  "Journal Publication": BookOpen,
  "Conference Publication": BookOpen,
  "Book Chapter": BookOpen,
  "Research Project": FlaskConical,
  "Funded Project": Banknote,
  Faculty: User,
  Consultancy: Briefcase,
  IPR: ShieldCheck,
  Award: Trophy,
  "Academic Project": GraduationCap,
  Student: UserCircle,
  Club: Users,
  "Club Event": CalendarDays,
};

const categoryColor: Record<string, { bg: string; text: string; border: string }> = {
  "Journal Publication":    { bg: "#DBEAFE", text: "#2563EB", border: "#93C5FD" },
  "Conference Publication": { bg: "#EDE9FE", text: "#7C3AED", border: "#C4B5FD" },
  "Book Chapter":           { bg: "#FEF3C7", text: "#D97706", border: "#FCD34D" },
  "Research Project":       { bg: "#DCFCE7", text: "#16A34A", border: "#86EFAC" },
  "Funded Project":         { bg: "#FFF7ED", text: "#C2410C", border: "#FDBA74" },
  Faculty:                  { bg: "#FCE7F3", text: "#BE185D", border: "#F9A8D4" },
  Consultancy:              { bg: "#FFEDD5", text: "#EA580C", border: "#FDBA74" },
  IPR:                      { bg: "#ECFDF5", text: "#059669", border: "#6EE7B7" },
  Award:                    { bg: "#FFF7ED", text: "#B45309", border: "#FCD34D" },
  "Academic Project":       { bg: "#F0FDF4", text: "#15803D", border: "#86EFAC" },
  Student:                  { bg: "#EFF6FF", text: "#1D4ED8", border: "#BFDBFE" },
  Club:                     { bg: "#F5F3FF", text: "#6D28D9", border: "#DDD6FE" },
  "Club Event":             { bg: "#FDF4FF", text: "#9333EA", border: "#E9D5FF" },
};

const SUGGESTIONS = [
  "machine learning", "neural networks", "deep learning",
  "Dr. Kumar", "CSE department", "IOT project",
  "patent filed", "award 2024", "funded project",
];

export default function SearchResults() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"ranked" | "grouped">("ranked");
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync from URL params on mount/navigation
  useEffect(() => {
    const q = searchParams.get("q") ?? "";
    setQuery(q);
    setActiveCategory(null);
    if (!q.trim()) {
      setResults([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    axiosInstance
      .get<unknown, { success: boolean; data: SearchResult[]; total: number }>(
        `/v1/search?q=${encodeURIComponent(q.trim())}&limit=60`
      )
      .then((resp) => {
        setResults(resp?.data ?? []);
        setTotal(resp?.total ?? 0);
      })
      .catch(() => {
        setResults([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  // Live debounced search as user types
  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!val.trim()) {
      setResults([]);
      setTotal(0);
      return;
    }
    debounceRef.current = setTimeout(() => {
      setSearchParams({ q: val.trim() }, { replace: true });
    }, 350);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim()) setSearchParams({ q: query.trim() });
  };

  // Group results by category
  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    (acc[r.category] = acc[r.category] ?? []).push(r);
    return acc;
  }, {});

  const filteredResults = activeCategory
    ? results.filter((r) => r.category === activeCategory)
    : results;

  const currentQuery = searchParams.get("q");
  const hasQuery = !!currentQuery;
  const hasResults = results.length > 0;
  const resultCategories = Object.keys(grouped);

  return (
    <div className="max-w-3xl mx-auto space-y-0">

      {/* ── Search bar ─────────────────────────────────────────────── */}
      <div className="pt-6 pb-4">
        <form onSubmit={handleSearch}>
          <div className="relative flex items-center gap-2">
            <div className="relative flex-1">
              {loading ? (
                <Loader2 className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 animate-spin text-blue-500 pointer-events-none" />
              ) : (
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" />
              )}
              <input
                ref={inputRef}
                type="text"
                placeholder="Search faculty, publications, projects, students, awards…"
                className="w-full h-12 pl-11 pr-10 rounded-xl text-sm border bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-shadow"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                autoFocus
              />
              {query && (
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  onClick={() => {
                    handleQueryChange("");
                    setSearchParams({}, { replace: true });
                    inputRef.current?.focus();
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-12 px-5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors active:scale-95 shrink-0"
            >
              Search
            </button>
          </div>
        </form>

        {/* Subtitle / hint */}
        <p className="mt-2 text-xs text-muted-foreground pl-1">
          {hasQuery && !loading
            ? total > 0
              ? `${total} result${total !== 1 ? "s" : ""} across all databases${viewMode === "ranked" ? " — ranked by relevance" : ""}`
              : `No results for "${currentQuery}"`
            : "Searches across publications, faculty, projects, awards, clubs and more"}
        </p>
      </div>

      {/* ── Toolbar: category chips + view toggle ─────────────────── */}
      {hasResults && (
        <div className="flex flex-wrap items-center gap-1.5 pb-3">
          <button
            onClick={() => setActiveCategory(null)}
            className="text-xs px-3 py-1 rounded-full border font-medium transition-all"
            style={
              activeCategory === null
                ? { backgroundColor: "#1D4ED8", color: "#FFF", borderColor: "#1D4ED8" }
                : { backgroundColor: "#F9FAFB", color: "#374151", borderColor: "#E5E7EB" }
            }
          >
            All&nbsp;<span className="opacity-70">({total})</span>
          </button>
          {resultCategories.map((cat) => {
            const colors = categoryColor[cat] ?? { bg: "#F3F4F6", text: "#374151", border: "#D1D5DB" };
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(isActive ? null : cat)}
                className="text-xs px-3 py-1 rounded-full border font-medium transition-all"
                style={{
                  backgroundColor: isActive ? colors.text : colors.bg,
                  color: isActive ? "#FFF" : colors.text,
                  borderColor: isActive ? colors.text : colors.border,
                }}
              >
                {cat}&nbsp;<span className="opacity-70">({grouped[cat].length})</span>
              </button>
            );
          })}

          {/* View toggle */}
          <div className="ml-auto flex items-center gap-1 rounded-lg border bg-white p-0.5 shrink-0">
            <button
              title="Ranked list"
              onClick={() => setViewMode("ranked")}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all"
              style={viewMode === "ranked"
                ? { backgroundColor: "#1D4ED8", color: "#fff" }
                : { color: "#6B7280" }}
            >
              <LayoutList size={12} /> Ranked
            </button>
            <button
              title="Grouped by type"
              onClick={() => setViewMode("grouped")}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all"
              style={viewMode === "grouped"
                ? { backgroundColor: "#1D4ED8", color: "#fff" }
                : { color: "#6B7280" }}
            >
              <Layers size={12} /> Grouped
            </button>
          </div>
        </div>
      )}

      {/* ── No results ────────────────────────────────────────────── */}
      {!loading && hasQuery && !hasResults && (
        <div className="py-20 text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-gray-100 mb-3">
            <Search size={24} className="text-gray-400" />
          </div>
          <p className="font-semibold text-gray-800">No results found</p>
          <p className="text-sm text-gray-500 mt-1">
            No matches for <em>"{currentQuery}"</em> — try different keywords
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => handleQueryChange(s)}
                className="text-xs px-3 py-1.5 rounded-full border border-blue-200 text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Results ───────────────────────────────────────────────── */}
      {!loading && hasResults && (
        <AnimatePresence mode="wait">
          {viewMode === "ranked" ? (
            /* ── Ranked flat list ── */
            <motion.div
              key={`ranked-${activeCategory ?? "all"}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="rounded-xl overflow-hidden border border-gray-100 bg-white shadow-sm divide-y divide-gray-50"
            >
              {filteredResults.map((item, i) => {
                const Icon = categoryIcon[item.category] ?? Search;
                const colors = categoryColor[item.category] ?? { bg: "#F3F4F6", text: "#374151", border: "#D1D5DB" };
                return (
                  <motion.div
                    key={`${item.category}-${item.id}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.14, delay: i * 0.015 }}
                  >
                    <Link
                      to={item.url}
                      className="group flex items-center gap-3 px-4 py-3 no-underline hover:bg-gray-50 transition-colors"
                      style={{ borderLeft: `3px solid ${colors.text}` }}
                    >
                      {/* Rank badge */}
                      <span
                        className="shrink-0 text-[10px] font-bold w-5 text-center tabular-nums"
                        style={{ color: i < 3 ? "#F59E0B" : "#D1D5DB" }}
                      >
                        {i + 1}
                      </span>
                      <div
                        className="shrink-0 flex items-center justify-center rounded-md"
                        style={{ width: 30, height: 30, backgroundColor: colors.bg }}
                      >
                        <Icon size={14} style={{ color: colors.text }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-700 transition-colors">
                          {item.title}
                        </p>
                        {item.subtitle && (
                          <p className="text-xs text-gray-500 truncate mt-0.5">{item.subtitle}</p>
                        )}
                      </div>
                      {/* Category pill */}
                      <span
                        className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-full hidden sm:block"
                        style={{ backgroundColor: colors.bg, color: colors.text }}
                      >
                        {item.category}
                      </span>
                      <ArrowRight
                        size={14}
                        className="shrink-0 text-gray-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all"
                      />
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>
          ) : (
            /* ── Grouped view ── */
            <motion.div
              key={`grouped-${activeCategory ?? "all"}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              {Object.entries(
                activeCategory
                  ? { [activeCategory]: grouped[activeCategory] ?? [] }
                  : grouped
              ).map(([category, items], catIdx) => {
                const Icon = categoryIcon[category] ?? Search;
                const colors = categoryColor[category] ?? { bg: "#F3F4F6", text: "#374151", border: "#D1D5DB" };
                return (
                  <motion.section
                    key={category}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, delay: catIdx * 0.04 }}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-md"
                        style={{ backgroundColor: colors.bg, color: colors.text }}
                      >
                        <Icon size={11} />
                        {category}
                      </span>
                      <span className="text-xs text-muted-foreground">{items.length} match{items.length !== 1 ? "es" : ""}</span>
                    </div>
                    <div className="rounded-xl overflow-hidden border border-gray-100 divide-y divide-gray-50 bg-white shadow-sm">
                      {items.map((item, i) => (
                        <motion.div
                          key={`${category}-${item.id}`}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.14, delay: catIdx * 0.04 + i * 0.025 }}
                        >
                          <Link
                            to={item.url}
                            className="group flex items-center gap-3 px-4 py-3 no-underline hover:bg-gray-50 transition-colors"
                            style={{ borderLeft: `3px solid ${colors.text}` }}
                          >
                            <div
                              className="shrink-0 flex items-center justify-center rounded-md"
                              style={{ width: 30, height: 30, backgroundColor: colors.bg }}
                            >
                              <Icon size={14} style={{ color: colors.text }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-700 transition-colors">
                                {item.title}
                              </p>
                              {item.subtitle && (
                                <p className="text-xs text-gray-500 truncate mt-0.5">{item.subtitle}</p>
                              )}
                            </div>
                            <ArrowRight
                              size={14}
                              className="shrink-0 text-gray-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all"
                            />
                          </Link>
                        </motion.div>
                      ))}
                    </div>
                  </motion.section>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* ── Empty / landing state ──────────────────────────────────── */}
      {!loading && !hasQuery && (
        <div className="py-16 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-50 mb-4">
            <Search size={26} className="text-blue-500" />
          </div>
          <p className="text-lg font-semibold text-gray-800">Search everything</p>
          <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
            Publications, faculty, projects, IPR, awards, clubs, students — ranked by relevance
          </p>
          {/* Category chips */}
          <div className="flex flex-wrap justify-center gap-2 mt-6">
            {CATEGORIES.map((cat) => {
              const colors = categoryColor[cat] ?? { bg: "#F3F4F6", text: "#374151", border: "#D1D5DB" };
              const Icon = categoryIcon[cat] ?? Search;
              return (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border"
                  style={{ backgroundColor: colors.bg, color: colors.text, borderColor: colors.border }}
                >
                  <Icon size={10} />
                  {cat}
                </span>
              );
            })}
          </div>
          {/* Quick suggestions */}
          <div className="mt-6">
            <p className="text-xs text-gray-400 mb-2">Try searching for</p>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => handleQueryChange(s)}
                  className="text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-600 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
