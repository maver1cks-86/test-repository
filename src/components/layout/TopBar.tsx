import { Search, Loader2, ArrowRight, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useNavigate, useSearchParams, Link, useLocation } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axiosInstance from "@/services/api";

interface SearchResult {
  category: string;
  id: string | number;
  title: string;
  subtitle?: string;
  url: string;
}

const categoryColor: Record<string, string> = {
  "Journal Publication":    "#2563EB",
  "Conference Publication": "#7C3AED",
  "Book Chapter":           "#D97706",
  "Research Project":       "#16A34A",
  "Funded Project":         "#C2410C",
  Faculty:                  "#BE185D",
  Consultancy:              "#EA580C",
  IPR:                      "#059669",
  Award:                    "#B45309",
  "Academic Project":       "#15803D",
  Student:                  "#1D4ED8",
  Club:                     "#6D28D9",
  "Club Event":             "#9333EA",
};

export function TopBar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isSearchPage = location.pathname === "/search";
  const [search, setSearch] = useState("");
  const [dropResults, setDropResults] = useState<SearchResult[]>([]);
  const [showDrop, setShowDrop] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dropDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync input with URL on page change
  useEffect(() => {
    setSearch(searchParams.get("q") ?? "");
    setShowDrop(false);
  }, [searchParams]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDrop(false);
        setActiveIdx(-1);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Global keyboard shortcut: Ctrl+K / ⌘K focuses the search input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        if (search.trim()) setShowDrop(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [search]);

  const fetchDropdown = (val: string) => {
    if (dropDebounce.current) clearTimeout(dropDebounce.current);
    if (!val.trim()) {
      setDropResults([]);
      setShowDrop(false);
      return;
    }
    dropDebounce.current = setTimeout(() => {
      setDropping(true);
      axiosInstance
        .get<unknown, { success: boolean; data: SearchResult[]; total: number }>(
          `/v1/search?q=${encodeURIComponent(val.trim())}&limit=5`
        )
        .then((resp) => {
          setDropResults(resp?.data ?? []);
          setShowDrop(true);
        })
        .catch(() => setDropResults([]))
        .finally(() => setDropping(false));
    }, 300);
  };

  const handleChange = (val: string) => {
    setSearch(val);
    setActiveIdx(-1);
    fetchDropdown(val);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (dropDebounce.current) clearTimeout(dropDebounce.current);
    setShowDrop(false);
    if (search.trim()) navigate(`/search?q=${encodeURIComponent(search.trim())}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDrop) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, dropResults.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, -1));
    } else if (e.key === "Escape") {
      setShowDrop(false);
      setActiveIdx(-1);
    } else if (e.key === "Enter" && activeIdx >= 0 && dropResults[activeIdx]) {
      e.preventDefault();
      navigate(dropResults[activeIdx].url);
      setShowDrop(false);
      setActiveIdx(-1);
    }
  };

  const rawInitials = user?.name
    ? user.name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() ?? "?";
  // Students have roll-number emails (start with digits) — show 'S' instead of the digit
  const initials = user?.role === "student" && /^\d/.test(rawInitials) ? "S" : rawInitials;

  const displayName = user?.name || user?.email || "";

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-card px-4 shadow-sm">
      {/* Search with live dropdown */}
      <div ref={wrapperRef} className="flex-1 min-w-0 relative">
        {/* On /search we show a static read-only indicator so users don't see two search bars.
            The real <form> is rendered sr-only on that page so inputRef stays valid and
            ⌘K continues to work (focusing the hidden input submits to /search?q=...). */}
        {isSearchPage && (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex items-center gap-2 h-9 px-3 rounded-lg bg-muted/30 text-sm text-muted-foreground select-none z-10 pointer-events-none"
          >
            <Search size={14} className="shrink-0" />
            <span className="truncate">{search || "Search results"}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className={isSearchPage ? "sr-only" : ""}>
          <div className="relative group">
            {dropping ? (
              <Loader2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500 animate-spin" />
            ) : (
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" />
            )}
            <input
              ref={inputRef}
              placeholder="Search everything… (⌘K)"
              className="w-full h-9 pl-9 pr-20 rounded-lg bg-muted/50 border-0 ring-1 ring-transparent focus:ring-blue-400 focus:bg-background text-sm outline-none transition-all"
              value={search}
              onChange={(e) => handleChange(e.target.value)}
              onFocus={() => { if (search.trim() && dropResults.length) setShowDrop(true); }}
              onKeyDown={handleKeyDown}
              autoComplete="off"
            />
            {search ? (
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => { handleChange(""); inputRef.current?.focus(); }}
              >
                <X size={13} />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground opacity-70">
                <span className="text-[10px]">⌘</span>K
              </kbd>
            )}
          </div>
        </form>

        {/* Live-search dropdown — only shown outside the /search page */}
        <AnimatePresence>
          {!isSearchPage && showDrop && dropResults.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="absolute left-0 right-0 top-11 z-50 rounded-xl border bg-white shadow-xl overflow-hidden"
            >
              <ul>
                {dropResults.map((r, i) => {
                  const color = categoryColor[r.category] ?? "#374151";
                  const isActive = i === activeIdx;
                  return (
                    <li key={`${r.category}-${r.id}`}>
                      <Link
                        to={r.url}
                        className="flex items-center gap-3 px-3 py-2.5 no-underline transition-colors"
                        style={{
                          backgroundColor: isActive ? "#EFF6FF" : undefined,
                          borderLeft: `3px solid ${color}`,
                        }}
                        onClick={() => { setShowDrop(false); setActiveIdx(-1); }}
                        onMouseEnter={() => setActiveIdx(i)}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: `${color}18`, color }}
                            >
                              {r.category}
                            </span>
                            <p className="text-sm font-medium text-gray-900 truncate">{r.title}</p>
                          </div>
                          {r.subtitle && (
                            <p className="text-xs text-gray-400 truncate mt-0.5">{r.subtitle}</p>
                          )}
                        </div>
                        <ArrowRight size={13} className="shrink-0 text-gray-300" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {/* Footer */}
              <div className="px-3 py-2 border-t bg-gray-50 flex items-center justify-between">
                <p className="text-[10px] text-gray-400">
                  <kbd className="px-1 border rounded text-[9px]">↑↓</kbd> navigate &nbsp;
                  <kbd className="px-1 border rounded text-[9px]">↵</kbd> open
                </p>
                <Link
                  to={`/search?q=${encodeURIComponent(search.trim())}`}
                  className="text-[11px] text-blue-600 font-medium hover:underline flex items-center gap-1 no-underline"
                  onClick={() => setShowDrop(false)}
                >
                  All results <ArrowRight size={10} />
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* User avatar / name */}
      <div className="flex items-center gap-2 shrink-0">
        {user && (
          <Link to="/profile" className="flex items-center gap-2 no-underline group">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-medium leading-none group-hover:text-primary transition-colors" style={{ color: "#111827" }}>
                {displayName}
              </p>
              <p className="text-[10px] mt-0.5 capitalize" style={{ color: "#6B7280" }}>
                {user.role ?? "student"}
              </p>
            </div>
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </Link>
        )}
      </div>
    </header>
  );
}
