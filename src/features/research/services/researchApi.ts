import axiosInstance from '@/services/api';

// ── Types shared across the feature ─────────────────────────────────────────

export interface ResearchProject {
  id: number;
  title: string;
  principalInvestigator: string | null;
  coPrincipalInvestigator: string | null;
  department: string | null;
  fundingAgency: string | null;
  startDate: string | null;
  sanctionedAmount: number | null;
  duration: string | null;
  status: string;
  createdAt: string | null;
}

export interface ResearchItem {
  recordType: 'publication' | 'project';
  id: string | number;
  title: string;
  department?: string | null;
  year?: number | null;
  // Publication fields
  authors?: string | null;
  journal?: string | null;
  publicationType?: string | null;
  indexing?: string[];
  doi?: string | null;
  abstract?: string | null;
  keywords?: string | null;
  scope?: string | null;
  facultyName?: string | null;
  pdfUrl?: string | null;
  // Project fields
  agency?: string | null;
  pi?: string | null;
  coPi?: string | null;
  amount?: number | null;
  status?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  outcomes?: string | null;
  deliverables?: string | null;
  teamMembers?: { name?: string; role?: string }[] | null;
  createdAt?: string | null;
}

export interface ResearchStats {
  totalPublications: number;
  indexedPublications: number;
  totalProjects: number;
  activeProjects: number;
  departments: number;
}

export interface ProjectsResponse {
  total: number;
  page: number;
  totalPages: number;
  data: ResearchProject[];
}

export interface DashboardStats {
  totalProjects: number;
  totalFunding: number;
  activeProjects: number;
  completedProjects: number;
  fundingAgencyCount: number;
  facultyCount: number;
}

export interface ProjectsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'ONGOING' | 'COMPLETED' | '';
  sort?: 'newest' | 'oldest';
}

// ── Unified Research API (v1) ────────────────────────────────────────────────

export interface ResearchListParams {
  type?: 'all' | 'publication' | 'project';
  department?: string;
  year?: number | string;
  status?: string;
  indexing?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const unifiedResearchApi = {
  /** GET /api/v1/research — combined publications + projects */
  getResearch: (params?: ResearchListParams): Promise<{ success: boolean; data: ResearchItem[]; meta: { page: number; limit: number; total: number } }> => {
    const qs = params
      ? new URLSearchParams(
          Object.fromEntries(
            Object.entries(params)
              .filter(([, v]) => v !== undefined && v !== '')
              .map(([k, v]) => [k, String(v)])
          )
        ).toString()
      : '';
    return axiosInstance.get(`/v1/research${qs ? '?' + qs : ''}`) as unknown as ReturnType<typeof unifiedResearchApi.getResearch>;
  },

  /** GET /api/v1/research/stats */
  getResearchStats: (): Promise<{ success: boolean; data: ResearchStats }> =>
    axiosInstance.get('/v1/research/stats') as unknown as Promise<{ success: boolean; data: ResearchStats }>,
};

// ── Projects CRUD API ────────────────────────────────────────────────────────

export const researchProjectsApi = {
  getProjects: async (params?: ProjectsQueryParams): Promise<ProjectsResponse> => {
    // Map legacy 'sort' param to v1 sortBy/sortOrder
    const { sort, ...rest } = params ?? {};
    const v1Params: Record<string, string> = {};
    Object.entries(rest).forEach(([k, v]) => {
      if (v !== undefined && v !== '') v1Params[k] = String(v);
    });
    if (sort === 'oldest') {
      v1Params.sortBy = 'createdAt';
      v1Params.sortOrder = 'asc';
    } else {
      v1Params.sortBy = 'createdAt';
      v1Params.sortOrder = 'desc';
    }
    const qs = new URLSearchParams(v1Params).toString();
    const resp = await axiosInstance.get<unknown, { success: boolean; data: ResearchProject[]; meta: { page: number; limit: number; total: number } }>(
      `/v1/projects${qs ? '?' + qs : ''}`
    );
    const meta = resp?.meta ?? { page: 1, limit: 12, total: 0 };
    return {
      data: resp?.data ?? [],
      total: meta.total,
      page: meta.page,
      totalPages: Math.max(1, Math.ceil(meta.total / meta.limit)),
    };
  },

  getProjectById: (id: number): Promise<{ success: boolean; data: ResearchProject }> =>
    axiosInstance.get(`/v1/projects/${id}`) as unknown as Promise<{ success: boolean; data: ResearchProject }>,

  deleteProject: (id: number): Promise<{ success: boolean; message: string }> =>
    axiosInstance.delete(`/v1/projects/${id}`) as unknown as Promise<{ success: boolean; message: string }>,

  getDashboardStats: (): Promise<DashboardStats> =>
    axiosInstance.get('/v1/projects/dashboard') as unknown as Promise<DashboardStats>,
};
