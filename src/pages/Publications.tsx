import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance, { publicationsTableApi as publicationsApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  BookOpen,
  Newspaper,
  BookMarked,
  Globe,
  Flag,
  Eye,
  ExternalLink,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { useToast } from "@/components/ui/use-toast";

const ITEMS_PER_PAGE = 12;
type TabKey = "all" | "journals" | "conferences" | "bookchapters";

const INDEXING_OPTIONS = ["SCI", "Scopus", "WoS", "UGC"];

/**
 * Score a publication against a set of query tokens for relevance ranking.
 * Higher score = more relevant match.
 */
function scorePublication(pub: any, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  let score = 0;
  tokens.forEach((token) => {
    if (pub.title?.toLowerCase().includes(token)) score += 3;
    if (pub.keywords?.toLowerCase().includes(token)) score += 3;
    if (pub.abstract?.toLowerCase().includes(token)) score += 2;
    if (pub.authors?.toLowerCase().includes(token)) score += 2;
    if (pub.journal?.toLowerCase().includes(token)) score += 2;
    if (pub.conference?.toLowerCase().includes(token)) score += 2;
    if (pub.bookchapter?.toLowerCase().includes(token)) score += 2;
    if (pub.faculty?.name?.toLowerCase().includes(token)) score += 1;
  });
  return score;
}

/**
 * Normalize a raw national_international DB value to a consistent display label.
 */
function normalizePublicationType(raw: string | null | undefined): string | null {
  const lower = (raw || "").toLowerCase().trim();
  if (lower.includes("international")) return "International";
  if (lower.includes("national") || lower.includes("natl") || lower === "n" || lower === "nat") return "National";
  return raw || null;
}

function PublicationMetricCard({
  label,
  value,
  icon: Icon,
  color = "#2563EB",
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  color?: string;
}) {
  return (
    <div className="rounded-xl border bg-card shadow-sm p-5 flex items-center gap-4">
      <div
        className="flex items-center justify-center rounded-lg shrink-0"
        style={{ width: 44, height: 44, backgroundColor: color + "20" }}
      >
        <Icon size={20} style={{ color }} />
      </div>
      <div>
        <p className="text-2xl font-bold text-foreground leading-none">
          {value}
        </p>
        <p className="text-xs text-muted-foreground mt-1.5">{label}</p>
      </div>
    </div>
  );
}

export default function Publications() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [sortYear, setSortYear] = useState("desc");
  const [activeTab, setActiveTab] = useState<TabKey>("all");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  // Single-select dropdown filters (empty string = "All")
  const [filterYear, setFilterYear] = useState("");
  const [filterIndexing, setFilterIndexing] = useState("");

  const deleteMutation = useMutation({
    mutationFn: (id: string) => publicationsApi.deleteByCompositeId(id),
    onSuccess: (_, deletedId) => {
      // Optimistically remove the item from cache immediately
      queryClient.setQueryData<any[]>(["publications"], (prev) =>
        prev ? prev.filter((p: any) => p.id !== deletedId) : prev
      );
      queryClient.invalidateQueries({ queryKey: ["publications"] });
      toast({ title: "Publication deleted successfully" });
      setDeleteTarget(null);
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err?.message, variant: "destructive" });
      setDeleteTarget(null);
    },
  });

  const { data: publications, isLoading } = useQuery({
    queryKey: ["publications"],
    queryFn: async () => {
      const batchSize = 1000;
      let currentPage = 1;
      let hasMore = true;
      const allPublications: any[] = [];

      while (hasMore) {
        const response = await axiosInstance.get<
          unknown,
          { success: boolean; data: any[]; pagination: { total: number; totalPages: number } }
        >(`/publications?page=${currentPage}&limit=${batchSize}`);

        const pageData = response?.data ?? [];
        allPublications.push(...pageData);

        const totalPages = response?.pagination?.totalPages ?? 1;
        if (currentPage >= totalPages || pageData.length < batchSize) {
          hasMore = false;
        } else {
          currentPage += 1;
        }
      }

      return allPublications.map((pub: any) => ({
        ...pub,
        authors: pub.authors || "—",
        journal: pub.publication_type === "journal" ? (pub.journal_name ?? "—") : null,
        conference: pub.publication_type === "conference" ? (pub.journal_name ?? "—") : null,
        bookchapter: pub.publication_type === "bookchapter" ? (pub.journal_name ?? "—") : null,
        publisher: pub.publisher || "—",
        doi: pub.doi || null,
        indexing: pub.indexing ? [pub.indexing] : [],
        pub_type: normalizePublicationType(pub.national_international),
        keywords: pub.keywords || null,
        faculty: {
          name: pub.faculty_name || "—",
          department: pub.department || null,
        },
      }));
    },
  });

  // Fetch accurate DB-level counts from the research stats endpoint
  const { data: researchStatsResp } = useQuery({
    queryKey: ["research-stats"],
    queryFn: () =>
      axiosInstance.get<
        unknown,
        { success: boolean; data: { totalPublications: number; indexedPublications: number } }
      >("/v1/research/stats"),
    staleTime: 5 * 60 * 1000,
  });

  const years = useMemo(() => {
    if (!publications) return [];
    return [...new Set(publications.map((p: any) => p.year))].filter(Boolean).sort((a, b) => b - a);
  }, [publications]);

  const stats = useMemo(() => {
    const dbTotal = researchStatsResp?.data?.totalPublications ?? null;
    const dbIndexed = researchStatsResp?.data?.indexedPublications ?? null;
    if (!publications) return { total: dbTotal ?? 0, journals: 0, conferences: 0, bookchapters: 0, international: 0, national: 0, indexed: dbIndexed ?? 0 };
    const journals = publications.filter((p: any) => p.publication_type === "journal").length;
    const conferences = publications.filter((p: any) => p.publication_type === "conference").length;
    const bookchapters = publications.filter((p: any) => p.publication_type === "bookchapter").length;
    const international = publications.filter((p: any) =>
      (p.pub_type || "").toLowerCase().includes("international")
    ).length;
    const national = publications.filter((p: any) => {
      const pt = (p.pub_type || "").toLowerCase();
      return (pt.includes("national") || pt.includes("natl") || pt === "n" || pt === "nat") &&
        !pt.includes("international") && !pt.includes("intl");
    }).length;
    return {
      total: dbTotal ?? publications.length,
      journals,
      conferences,
      bookchapters,
      international,
      national,
      indexed: dbIndexed ?? publications.filter((p: any) => (p.indexing?.length ?? 0) > 0).length,
    };
  }, [publications, researchStatsResp]);

  const filtered = useMemo(() => {
    if (!publications) return [];
    let result = [...publications];

    if (activeTab === "journals") result = result.filter((p: any) => p.publication_type === "journal");
    if (activeTab === "conferences") result = result.filter((p: any) => p.publication_type === "conference");
    if (activeTab === "bookchapters") result = result.filter((p: any) => p.publication_type === "bookchapter");

    if (search) {
      const tokens = search.toLowerCase().split(/\s+/).filter(Boolean);
      result = result
        .map((p: any) => ({ pub: p, score: scorePublication(p, tokens) }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score)
        .map(({ pub }) => pub);
    }

    if (filterYear) result = result.filter((p: any) => String(p.year) === filterYear);
    if (filterIndexing) result = result.filter((p: any) => p.indexing?.includes(filterIndexing));

    if (!search) {
      result.sort((a: any, b: any) => sortYear === "desc" ? b.year - a.year : a.year - b.year);
    }
    return result;
  }, [publications, activeTab, search, filterYear, filterIndexing, sortYear]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const clearFilters = () => {
    setFilterYear("");
    setFilterIndexing("");
    setPage(1);
  };

  const activeFilterCount = [filterYear, filterIndexing].filter(Boolean).length;

  return (
    <PageWrapper className="space-y-4">
      {/* Header */}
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
            <BookOpen className="h-7 w-7 text-white/90" />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-wide">Research Publications</h1>
              <p className="text-white/75 mt-0.5 text-sm">
                Journals, Conferences, and Book Chapters
              </p>
            </div>
          </div>
          {hasRole("admin") && (
            <Button
              asChild
              size="sm"
              className="bg-white text-blue-700 hover:bg-blue-50 font-semibold gap-1.5 shrink-0"
            >
              <Link to="/publications/add">
                <Plus className="h-4 w-4" /> Add Publication
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <PublicationMetricCard label="Total Publications" value={stats.total} icon={BookOpen} color="#2563EB" />
        <PublicationMetricCard label="Journals" value={stats.journals} icon={Newspaper} color="#16A34A" />
        <PublicationMetricCard label="Conferences" value={stats.conferences} icon={Globe} color="#9333EA" />
        <PublicationMetricCard label="Book Chapters" value={stats.bookchapters} icon={BookMarked} color="#EA580C" />
      </div>

      {/* Top Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by title, authors, journal / conference name, or keywords…"
          className="pl-10 h-10 text-sm"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        {search && (
          <button
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => { setSearch(""); setPage(1); }}
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Filter row */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={filterYear || "all-years"} onValueChange={(v) => { setFilterYear(v === "all-years" ? "" : v); setPage(1); }}>
          <SelectTrigger className="h-9 text-xs w-[120px]">
            <SelectValue placeholder="All Years" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all-years">All Years</SelectItem>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>{y}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterIndexing || "all-indexing"} onValueChange={(v) => { setFilterIndexing(v === "all-indexing" ? "" : v); setPage(1); }}>
          <SelectTrigger className="h-9 text-xs w-[130px]">
            <SelectValue placeholder="All Indexing" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all-indexing">All Indexing</SelectItem>
            {INDEXING_OPTIONS.map((idx) => (
              <SelectItem key={idx} value={idx}>{idx}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={sortYear} onValueChange={setSortYear}>
          <SelectTrigger className="h-9 text-xs w-[140px]">
            <SelectValue placeholder="Sort By" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">Newest First</SelectItem>
            <SelectItem value="asc">Oldest First</SelectItem>
          </SelectContent>
        </Select>

        {activeFilterCount > 0 && (
          <button onClick={clearFilters} className="h-9 px-3 text-xs text-primary border border-primary rounded-md hover:bg-primary/5 flex items-center gap-1">
            <X className="h-3 w-3" /> Clear ({activeFilterCount})
          </button>
        )}

        <div className="ml-auto hidden sm:flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" />{stats.indexed} Natl + Intl</span>
          <span className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" />{stats.international} Intl</span>
          <span className="flex items-center gap-1"><Flag className="h-3.5 w-3.5" />{stats.national} Natl</span>
        </div>
      </div>

      {/* Tabs row */}
      <div className="flex flex-wrap items-center gap-1 border-b pb-3">
        {([
          { key: "all" as TabKey, label: "All", count: stats.total },
          { key: "journals" as TabKey, label: "Journals", count: stats.journals },
          { key: "conferences" as TabKey, label: "Conferences", count: stats.conferences },
          { key: "bookchapters" as TabKey, label: "Book Chapters", count: stats.bookchapters },
        ]).map((t) => (
          <button
            key={t.key}
            onClick={() => { setActiveTab(t.key); setPage(1); }}
            className={cn(
              "px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5",
              activeTab === t.key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            {t.label}
            <span className={cn("text-xs px-1.5 py-0.5 rounded-full", activeTab === t.key ? "bg-primary-foreground/20" : "bg-muted")}>{t.count}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b bg-muted/30 flex justify-between items-center">
          <span className="text-sm font-semibold">
            Publications ({filtered.length})
          </span>
          <div className="text-xs text-muted-foreground">
            Showing {(page - 1) * ITEMS_PER_PAGE + 1} - {Math.min(page * ITEMS_PER_PAGE, filtered.length)} of {filtered.length}
          </div>
        </div>

        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 p-5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-52 rounded-2xl animate-pulse bg-muted/40" />
            ))}
          </div>
        )}

        {!isLoading && paginated.length === 0 && (
          <div className="py-16 text-center text-muted-foreground text-sm">
            No publications found
          </div>
        )}

        <AnimatePresence mode="wait">
          {!isLoading && paginated.length > 0 && (
            <motion.div
              key={`${activeTab}-${page}-${search}-${sortYear}-${filterYear}-${filterIndexing}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 p-5"
            >
              {paginated.map((pub: any, idx: number) => (
                <motion.div
                  key={pub.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: idx * 0.04, ease: "easeOut" }}
                  className="h-full"
                >
                  <PublicationItem
                    pub={pub}
                    index={(page - 1) * ITEMS_PER_PAGE + idx + 1}
                    isAdmin={hasRole("admin")}
                    onDelete={setDeleteTarget}
                    onView={(p) => navigate(`/publications/${p.id}`)}
                  />
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pagination Container */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-1 py-6 border-t bg-muted/5">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="h-8">
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <div className="flex items-center gap-1 mx-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || (p >= page - 2 && p <= page + 2))
                .map((p, i, arr) => (
                  <div key={p} className="flex items-center">
                    {i > 0 && arr[i-1] !== p - 1 && <span className="px-1 text-muted-foreground">...</span>}
                    <Button 
                      variant={page === p ? "default" : "outline"} 
                      size="icon" 
                      className="h-8 w-8 text-xs" 
                      onClick={() => setPage(p)}
                    >
                      {p}
                    </Button>
                  </div>
                ))
              }
            </div>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="h-8">
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      {deleteTarget !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-red-100">
                <Trash2 className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Delete Publication</h3>
                <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">"{deleteTarget.title}"</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-4">
              This action cannot be undone.
            </p>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)} disabled={deleteMutation.isPending}>
                Cancel
              </Button>
              <Button size="sm" variant="destructive" onClick={() => deleteMutation.mutate(deleteTarget.id)} disabled={deleteMutation.isPending}>
                {deleteMutation.isPending ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
}

function getVenueLabel(pub: any): string {
  if (pub.journal) return "Journal";
  if (pub.conference) return "Conference";
  return "Book Chapter";
}

function PublicationItem({ pub, index, isAdmin, onDelete, onView }: { pub: any; index: number; isAdmin?: boolean; onDelete?: (pub: any) => void; onView?: (pub: any) => void }) {
  return (
    <div
      className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-3 shadow-sm transition-shadow hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-full"
      role="button"
      tabIndex={0}
      aria-label={`Open publication ${pub.title}`}
      onClick={() => onView?.(pub)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onView?.(pub);
        }
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-sm line-clamp-2 leading-snug text-foreground" title={pub.title}>
          <span className="text-muted-foreground mr-1">{index}.</span> {pub.title}
        </h3>
        {pub.pub_type && (
          <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-foreground font-medium border border-border whitespace-nowrap capitalize">
            {pub.pub_type}
          </span>
        )}
      </div>

      <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
        <p><span className="font-medium text-foreground">Faculty:</span> {pub.faculty?.name ?? "—"}</p>
        <p className="line-clamp-1" title={pub.authors}><span className="font-medium text-foreground">Authors:</span> {pub.authors ?? "—"}</p>
        <p className="line-clamp-1" title={pub.journal || pub.conference || pub.bookchapter}><span className="font-medium text-foreground">{getVenueLabel(pub)}:</span> {pub.journal || pub.conference || pub.bookchapter || "—"}</p>
        <p><span className="font-medium text-foreground">Department:</span> {pub.faculty?.department ?? "—"}</p>
        <p className="flex items-center"><span className="font-medium text-foreground flex items-center mr-1"><Calendar className="h-3 w-3 mr-1" />Year:</span> {pub.year ?? "—"}</p>
      </div>

      <div className="flex items-center flex-wrap gap-2 mt-2">
        {pub.indexing?.map((tag: string) => (
          <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
        ))}
        {pub.doi && (
          <a
            href={`https://doi.org/${pub.doi}`}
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
          type="button"
          size="sm"
          variant="outline"
          onClick={(e) => { e.stopPropagation(); onView?.(pub); }}
          className="h-7 gap-1 text-xs"
        >
          <Eye size={12} /> View Details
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
              <Link to={`/publications/${pub.id}/edit`}>
                <Pencil size={12} /> Edit
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={(e) => { e.stopPropagation(); onDelete?.(pub); }}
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
