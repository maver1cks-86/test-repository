import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FolderKanban,
  Activity,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  Loader2,
  SlidersHorizontal,
  RotateCcw,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import StatsCard from '../components/StatsCard';
import SearchBar from '../components/SearchBar';
import ResearchCard from '../components/ResearchCard';
import DepartmentFilter from '../components/DepartmentFilter';
import { useResearch } from '../hooks/useResearch';

const MAX_VISIBLE_PAGES = 7;

function PaginationButtons({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (p: number) => void;
}) {
  const visible = Math.min(MAX_VISIBLE_PAGES, totalPages);
  const half = Math.floor(visible / 2);
  let start = Math.max(1, page - half);
  const end = Math.min(totalPages, start + visible - 1);
  if (end - start < visible - 1) start = Math.max(1, end - visible + 1);
  const pages = Array.from({ length: end - start + 1 }, (_, i) => start + i);

  return (
    <>
      {pages.map((p) => (
        <Button
          key={p}
          variant={page === p ? 'default' : 'outline'}
          size="icon"
          className="h-8 w-8 text-xs"
          onClick={() => onPage(p)}
        >
          {p}
        </Button>
      ))}
    </>
  );
}

export default function ResearchDashboard() {
  const {
    filteredItems,
    paginated,
    stats,
    loading,
    statsLoading,
    error,
    search,
    setSearch,
    department,
    setDepartment,
    status,
    setStatus,
    year,
    setYear,
    faculty,
    setFaculty,
    page,
    setPage,
    totalPages,
    departments,
    years,
    topFaculty,
  } = useResearch();

  const { hasRole } = useAuth();
  const [showFilters, setShowFilters] = useState(false);

  const hasActiveFilters = !!department || !!status || !!year || !!faculty;

  const resetFilters = () => {
    setDepartment('');
    setStatus('');
    setYear('');
    setFaculty('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* ── 1. Hero Header ─────────────────────────────────────────────────── */}
      <div
        className="rounded-2xl px-6 py-8"
        style={{
          background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 60%, #3b82f6 100%)',
          boxShadow: '0 8px 32px rgba(37,99,235,0.25)',
        }}
      >
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight uppercase">
              Research Projects
            </h1>
            <div className="w-14 h-1 bg-white/50 mt-2 rounded-full" />
            <p className="text-blue-100 mt-2 text-sm">
              Manage and track all funded research projects
            </p>
          </div>
          {hasRole('admin') && (
            <Link
              to="/research-project/add"
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium no-underline bg-white/15 hover:bg-white/25 text-white transition-colors"
            >
              <Plus size={16} /> Add Research Project
            </Link>
          )}
        </div>
      </div>

      {/* ── 2. Stats Cards ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <StatsCard
          label="Total Projects"
          value={statsLoading ? '—' : (stats?.totalProjects ?? '—')}
          icon={FolderKanban}
          iconBg="#DCFCE7"
          iconColor="#16A34A"
        />
        <StatsCard
          label="Active Projects"
          value={statsLoading ? '—' : (stats?.activeProjects ?? '—')}
          icon={Activity}
          iconBg="#FEF3C7"
          iconColor="#F59E0B"
        />
        <StatsCard
          label="Departments"
          value={loading ? '—' : departments.length || '—'}
          icon={LayoutGrid}
          iconBg="#CFFAFE"
          iconColor="#0891B2"
        />
      </div>

      {/* ── Department filter ──────────────────────────────────────────────── */}
      <DepartmentFilter active={department} onChange={setDepartment} departments={departments} />

      {/* ── 4. Search & Filter ────────────────────────────────────────────── */}
      <SearchBar
        value={search}
        onChange={setSearch}
        onFiltersToggle={() => setShowFilters((v) => !v)}
        showFilters={showFilters}
      />

      {/* Advanced Filters */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            key="filters"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="flex gap-3 flex-wrap items-center pt-1 pb-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={14} className="text-gray-500" />
                <span className="text-sm font-medium text-gray-600">Filter by:</span>
              </div>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="text-sm border rounded-lg px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Status</option>
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
              </select>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="text-sm border rounded-lg px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Years</option>
                {years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <select
                value={faculty}
                onChange={(e) => setFaculty(e.target.value)}
                className="text-sm border rounded-lg px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500 max-w-[240px]"
              >
                <option value="">Top Faculty (All)</option>
                {topFaculty.map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.name} ({f.count})
                  </option>
                ))}
              </select>
              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="flex items-center gap-1.5 text-sm text-red-500 hover:text-red-700 px-3 py-2 rounded-lg border border-red-200 hover:bg-red-50 transition-colors"
                >
                  <RotateCcw size={13} /> Reset Filters
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results summary */}
      <p className="text-sm text-gray-500">
        Showing <strong>{filteredItems.length}</strong> result
        {filteredItems.length !== 1 ? 's' : ''}
        {department ? ` in ${department}` : ''}
      </p>

      {topFaculty.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm font-semibold text-foreground mb-2">Top Faculty Contributors</p>
          <div className="flex flex-wrap gap-2">
            {topFaculty.slice(0, 8).map((f) => (
              <button
                key={f.name}
                type="button"
                onClick={() => setFaculty(f.name)}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  faculty === f.name
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:bg-muted'
                }`}
              >
                {f.name} ({f.count})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── 5. Results ────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : error ? (
        <div className="text-center py-16 text-red-500">
          <p>{error}</p>
        </div>
      ) : paginated.length === 0 ? (
        <div className="text-center py-24 text-gray-400">
          <LayoutGrid size={40} className="mx-auto mb-3 opacity-40" />
          <p className="text-lg font-medium">No results found</p>
          <p className="text-sm mt-1">Try adjusting your filters or search term</p>
        </div>
      ) : (
        <>
          <motion.div
            layout
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            <AnimatePresence mode="popLayout">
              {paginated.map((item) => (
                <ResearchCard
                  key={`${item.recordType}-${item.id}`}
                  item={item}
                />
              ))}
            </AnimatePresence>
          </motion.div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 py-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <PaginationButtons page={page} totalPages={totalPages} onPage={setPage} />
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}
