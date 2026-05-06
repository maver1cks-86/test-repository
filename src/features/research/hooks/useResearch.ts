import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { unifiedResearchApi, ResearchItem, ResearchStats } from '../services/researchApi';
import { researchApi } from '@/services/api';

const ITEMS_PER_PAGE = 12;

interface UseResearchResult {
  allItems: ResearchItem[];
  filteredItems: ResearchItem[];
  paginated: ResearchItem[];
  stats: ResearchStats | null;
  loading: boolean;
  statsLoading: boolean;
  error: string | null;
  search: string;
  setSearch: (s: string) => void;
  department: string;
  setDepartment: (d: string) => void;
  status: string;
  setStatus: (s: string) => void;
  year: string;
  setYear: (y: string) => void;
  faculty: string;
  setFaculty: (f: string) => void;
  page: number;
  setPage: (p: number) => void;
  totalPages: number;
  departments: string[];
  years: string[];
  topFaculty: { name: string; count: number }[];
}

export function useResearch(): UseResearchResult {
  const [searchParams] = useSearchParams();
  const [allItems, setAllItems] = useState<ResearchItem[]>([]);
  const [stats, setStats] = useState<ResearchStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearchState] = useState(() => searchParams.get('q') ?? '');

  // Keep search in sync when the URL ?q= param changes (e.g. browser back/forward
  // or navigating from the dashboard to /research?q=<name>).
  // Only update when the URL-driven value actually differs so that we don't
  // clobber a user-typed query that happens to match the current URL param.
  const urlQ = searchParams.get('q') ?? '';
  useEffect(() => {
    setSearchState((prev) => (prev !== urlQ ? urlQ : prev));
    setPageState(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQ]);
  const [department, setDepartmentState] = useState(() => searchParams.get('department') ?? '');
  const [status, setStatusState] = useState(() => searchParams.get('status') ?? '');
  const [year, setYearState] = useState('');
  const [faculty, setFacultyState] = useState(() => searchParams.get('faculty') ?? '');
  const [page, setPageState] = useState(1);

  // Sync status from URL param
  const urlStatus = searchParams.get('status') ?? '';
  useEffect(() => {
    setStatusState((prev) => (prev !== urlStatus ? urlStatus : prev));
    setPageState(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlStatus]);

  // Sync department from URL param
  const urlDept = searchParams.get('department') ?? '';
  useEffect(() => {
    setDepartmentState((prev) => (prev !== urlDept ? urlDept : prev));
    setPageState(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlDept]);

  // Sync faculty from URL param
  const urlFaculty = searchParams.get('faculty') ?? '';
  useEffect(() => {
    setFacultyState((prev) => (prev !== urlFaculty ? urlFaculty : prev));
    setPageState(1);
  }, [urlFaculty]);

  // Fetch research projects only (limit=1000 for client-side filtering)
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    unifiedResearchApi
      .getResearch({ type: 'project', limit: 1000 })
      .then((res) => {
        if (!cancelled) setAllItems(res.data ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load data');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  // Fetch stats
  useEffect(() => {
    let cancelled = false;
    setStatsLoading(true);
    researchApi
      .getResearchStats()
      .then((res) => {
        if (!cancelled) setStats(res.data);
      })
      .catch(() => {/* stats failure is non-critical */})
      .finally(() => {
        if (!cancelled) setStatsLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  // Dynamic department list from data
  const departments = useMemo(
    () => [...new Set(allItems.map((i) => i.department).filter((d): d is string => !!d))].sort(),
    [allItems]
  );

  // Dynamic year list from data
  const years = useMemo(
    () =>
      [...new Set(
        allItems
          .map((i) => (
            i.year != null
              ? String(i.year)
              : (i.startDate ? String(new Date(i.startDate).getFullYear()) : null)
          ))
          .filter((y): y is string => !!y)
      )].sort((a, b) => Number(b) - Number(a)),
    [allItems]
  );

  const topFaculty = useMemo(() => {
    const countByFaculty = new Map<string, { name: string; count: number }>();
    allItems.forEach((i) => {
      const uniqueContributors = new Set(
        [i.pi, i.coPi]
          .map((name) => String(name ?? '').trim())
          .filter(Boolean)
          .map((name) => name.toLowerCase())
      );

      uniqueContributors.forEach((normalizedName) => {
        const existing = countByFaculty.get(normalizedName);
        if (existing) {
          existing.count += 1;
          return;
        }
        const displayName =
          [i.pi, i.coPi]
            .map((name) => String(name ?? '').trim())
            .find((name) => name && name.toLowerCase() === normalizedName) ?? normalizedName;
        countByFaculty.set(normalizedName, { name: displayName, count: 1 });
      });
    });
    return [...countByFaculty.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [allItems]);

  // Apply filters client-side
  const filteredItems = useMemo(() => {
    let items = [...allItems];

    if (department) {
      items = items.filter((i) => i.department === department);
    }

    if (status) {
      items = items.filter((i) => i.status?.toLowerCase() === status.toLowerCase());
    }

    if (year) {
      items = items.filter((i) => {
        const itemYear = i.year != null
          ? String(i.year)
          : (i.startDate ? String(new Date(i.startDate).getFullYear()) : null);
        return itemYear === year;
      });
    }

    if (faculty) {
      const f = faculty.trim().toLowerCase();
      items = items.filter((i) => [i.pi, i.coPi].some((name) => String(name ?? '').trim().toLowerCase() === f));
    }

    if (search.trim()) {
      const s = search.toLowerCase();
      const formatDateForSearch = (value?: string | null) => {
        if (!value) return '';
        const raw = String(value);
        const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
        if (match?.[1]) return match[1].toLowerCase();
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return raw.toLowerCase();
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`.toLowerCase();
      };
      items = items.filter(
        (i) => {
          const startDateText = formatDateForSearch(i.startDate);
          const endDateText = formatDateForSearch(i.endDate);
          return (
          i.title?.toLowerCase().includes(s) ||
          i.pi?.toLowerCase().includes(s) ||
            i.coPi?.toLowerCase().includes(s) ||
            i.agency?.toLowerCase().includes(s) ||
            i.department?.toLowerCase().includes(s) ||
            i.status?.toLowerCase().includes(s) ||
            startDateText.includes(s) ||
            endDateText.includes(s) ||
            i.outcomes?.toLowerCase().includes(s) ||
          i.deliverables?.toLowerCase().includes(s) ||
          i.teamMembers?.some((m) =>
            `${m?.name ?? ''} ${m?.role ?? ''}`.toLowerCase().includes(s)
          )
          );
        }
      );
    }

    return items;
  }, [allItems, department, status, year, faculty, search]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));

  const paginated = useMemo(
    () => filteredItems.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE),
    [filteredItems, page]
  );

  const setSearch = (s: string) => { setSearchState(s); setPageState(1); };
  const setDepartment = (d: string) => { setDepartmentState(d); setPageState(1); };
  const setStatus = (s: string) => { setStatusState(s); setPageState(1); };
  const setYear = (y: string) => { setYearState(y); setPageState(1); };
  const setFaculty = (f: string) => { setFacultyState(f); setPageState(1); };

  return {
    allItems,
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
    setPage: setPageState,
    totalPages,
    departments,
    years,
    topFaculty,
  };
}
