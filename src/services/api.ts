import axios from 'axios';

const configuredApiBaseUrl = import.meta.env.VITE_API_URL?.trim();
let API_BASE_URL = '/api';

if (configuredApiBaseUrl) {
  API_BASE_URL = configuredApiBaseUrl.replace(/\/+$/, '');
}

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// Unauthenticated instance for public endpoints
const publicAxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor to add auth token
axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
axiosInstance.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // Auto-logout when the server rejects the token (expired or invalid)
    if (error.response?.status === 401 && window.location.pathname !== '/login') {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      window.location.href = '/login';
    }
    const message = error.response?.data?.message || error.message || 'Network error';
    return Promise.reject(new Error(message));
  }
);

export interface User {
  id: number;
  email: string;
  name?: string;
  role: string;
  department?: string;
}

export const getCurrentUser = (): User | null => {
  const userStr = localStorage.getItem('auth_user');
  return userStr ? JSON.parse(userStr) : null;
};

export const api = {
  get: <T>(endpoint: string, requiresAuth = true): Promise<T> => {
    if (!requiresAuth) {
      return publicAxiosInstance.get<T>(endpoint).then(r => r.data);
    }
    return axiosInstance.get(endpoint) as unknown as Promise<T>;
  },
  post: <T>(endpoint: string, data?: unknown): Promise<T> =>
    axiosInstance.post(endpoint, data) as unknown as Promise<T>,
  put: <T>(endpoint: string, data?: unknown): Promise<T> =>
    axiosInstance.put(endpoint, data) as unknown as Promise<T>,
  delete: <T>(endpoint: string): Promise<T> =>
    axiosInstance.delete(endpoint) as unknown as Promise<T>,
};

// ─── Project API ─────────────────────────────────────────────────────────────

export interface Project {
  id: number;
  title: string;
  department?: string;
  fundingAgency?: string;
  sanctionedAmount?: number;
  startDate?: string;
  principalInvestigator?: string;
  coPrincipalInvestigator?: string;
  duration?: string;
  status?: string;
  createdAt?: string;
}

export interface ProjectListParams {
  page?: number;
  limit?: number;
  search?: string;
  department?: string;
  status?: string;
  agency?: string;
  year?: string | number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ProjectListResponse {
  success: boolean;
  data: Project[];
  meta: { page: number; limit: number; total: number };
}

export interface ProjectStatsResponse {
  success: boolean;
  data: {
    total: number;
    ongoing: number;
    completed: number;
    totalFunding: number;
    uniqueAgencies: number;
    uniqueFaculty: number;
    totalDepartments: number;
    topFaculty: { id?: string; name: string; count: number }[];
    projectsByYear: { year: number; count: number }[];
    departmentChart: { department: string; count: number }[];
    statusDistribution: { name: string; value: number; color: string }[];
  };
}

// ─── Research Project API (/api/v1/research-projects) ────────────────────────

export const RESEARCH_PROJECT_BRANCHES = ['EIE', 'CSE', 'ME', 'EEE', 'CE', 'IT', 'ECE'] as const;
export type ResearchProjectBranch = typeof RESEARCH_PROJECT_BRANCHES[number];

export interface ResearchProjectRecord {
  id: number;
  branch?: string | null;
  academic_year?: string | null;
  project_title: string;
  funding_agency?: string | null;
  principal_investigator?: string | null;
  co_investigator?: string | null;
  mou_date?: string | null;
  sanctioned_amount_lakhs?: number | null;
  duration?: string | null;
  status?: string | null;
  created_at?: string | null;
}

export interface ResearchProjectListResponse {
  success: boolean;
  data: ResearchProjectRecord[];
  meta: { page: number; limit: number; total: number };
}

export interface ResearchProjectStatsResponse {
  success: boolean;
  data: {
    total: number;
    ongoing: number;
    completed: number;
    totalFunding: number;
    uniqueBranches: number;
  };
}

export const researchProjectApi = {
  getStats: (): Promise<ResearchProjectStatsResponse> =>
    axiosInstance.get('/v1/research-projects/stats') as unknown as Promise<ResearchProjectStatsResponse>,
  getBranches: (): Promise<{ success: boolean; data: string[] }> =>
    axiosInstance.get('/v1/research-projects/branches') as unknown as Promise<{ success: boolean; data: string[] }>,
  getAll: (params?: {
    branch?: string;
    academic_year?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ResearchProjectListResponse> => {
    const qs = params
      ? new URLSearchParams(
          Object.fromEntries(
            Object.entries(params)
              .filter(([, v]) => v !== undefined && v !== '')
              .map(([k, v]) => [k, String(v)])
          )
        ).toString()
      : '';
    return axiosInstance.get(`/v1/research-projects${qs ? '?' + qs : ''}`) as unknown as Promise<ResearchProjectListResponse>;
  },
  getById: (id: number | string): Promise<{ success: boolean; data: ResearchProjectRecord }> =>
    axiosInstance.get(`/v1/research-projects/${id}`) as unknown as Promise<{ success: boolean; data: ResearchProjectRecord }>,
  create: (data: Omit<ResearchProjectRecord, 'id' | 'created_at'>): Promise<{ success: boolean; data: ResearchProjectRecord }> =>
    axiosInstance.post('/v1/research-projects', data) as unknown as Promise<{ success: boolean; data: ResearchProjectRecord }>,
  update: (id: number | string, data: Partial<Omit<ResearchProjectRecord, 'id' | 'created_at'>>): Promise<{ success: boolean; data: ResearchProjectRecord }> =>
    axiosInstance.put(`/v1/research-projects/${id}`, data) as unknown as Promise<{ success: boolean; data: ResearchProjectRecord }>,
  delete: (id: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/research-projects/${id}`) as unknown as Promise<{ success: boolean }>,
};

// ─── Research API (merged Publications + Projects) ───────────────────────────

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

export interface ResearchListResponse {
  success: boolean;
  data: ResearchItem[];
  meta: { page: number; limit: number; total: number };
}

export interface ResearchStatsResponse {
  success: boolean;
  data: {
    totalPublications: number;
    indexedPublications: number;
    totalProjects: number;
    activeProjects: number;
    departments: number;
  };
}

export const researchApi = {
  getResearch: (params?: ResearchListParams): Promise<ResearchListResponse> => {
    const qs = params
      ? new URLSearchParams(
          Object.fromEntries(
            Object.entries(params)
              .filter(([, v]) => v !== undefined && v !== '')
              .map(([k, v]) => [k, String(v)])
          )
        ).toString()
      : '';
    return axiosInstance.get(`/v1/research${qs ? '?' + qs : ''}`) as unknown as Promise<ResearchListResponse>;
  },
  getResearchStats: (): Promise<ResearchStatsResponse> =>
    axiosInstance.get('/v1/research/stats') as unknown as Promise<ResearchStatsResponse>,
};

export const projectsApi = {
  getProjects: (params?: ProjectListParams): Promise<ProjectListResponse> => {
    const qs = params
      ? new URLSearchParams(
          Object.fromEntries(
            Object.entries(params)
              .filter(([, v]) => v !== undefined && v !== '')
              .map(([k, v]) => [k, String(v)])
          )
        ).toString()
      : '';
    return axiosInstance.get(`/v1/projects${qs ? '?' + qs : ''}`) as unknown as Promise<ProjectListResponse>;
  },
  getProjectById: (id: number | string): Promise<{ success: boolean; data: Project }> =>
    axiosInstance.get(`/v1/projects/${id}`) as unknown as Promise<{ success: boolean; data: Project }>,
  getProjectStats: (): Promise<ProjectStatsResponse> =>
    axiosInstance.get('/v1/projects/dashboard') as unknown as Promise<ProjectStatsResponse>,
  deleteProject: (id: number | string): Promise<{ success: boolean; message: string }> =>
    axiosInstance.delete(`/v1/projects/${id}`) as unknown as Promise<{ success: boolean; message: string }>,
};

// ─── Consultancy API ──────────────────────────────────────────────────────────

export interface ConsultancyRecord {
  id: number;
  project_title: string;
  principal_investigator?: string | null;
  co_investigators?: string | null;
  department?: string | null;
  institute_level?: string | null;
  estimated_amount_lakhs?: number | null;
  received_amount_lakhs?: number | null;
  remarks?: string | null;
  status?: string | null;
  created_at?: string | null;
}

export interface ConsultancyMetrics {
  totalProjects: number;
  totalEstimated: number;
  totalReceived: number;
  activeProjects: number;
  completedProjects: number;
  pendingProjects: number;
}

export interface ConsultancyListResponse {
  success: boolean;
  data: ConsultancyRecord[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export const consultancyApi = {
  getMetrics: (): Promise<{ success: boolean; data: ConsultancyMetrics }> =>
    axiosInstance.get('/consultancy/metrics') as unknown as Promise<{ success: boolean; data: ConsultancyMetrics }>,
  getAll: (params?: { department?: string; status?: string; search?: string; page?: number; limit?: number }): Promise<ConsultancyListResponse> => {
    const qs = params
      ? new URLSearchParams(
          Object.fromEntries(
            Object.entries(params)
              .filter(([, v]) => v !== undefined && v !== '')
              .map(([k, v]) => [k, String(v)])
          )
        ).toString()
      : '';
    return axiosInstance.get(`/consultancy${qs ? '?' + qs : ''}`) as unknown as Promise<ConsultancyListResponse>;
  },
  getById: (id: number | string): Promise<{ success: boolean; data: ConsultancyRecord }> =>
    axiosInstance.get(`/consultancy/${id}`) as unknown as Promise<{ success: boolean; data: ConsultancyRecord }>,
  create: (data: Omit<ConsultancyRecord, 'id' | 'created_at'>): Promise<{ success: boolean; data: ConsultancyRecord }> =>
    axiosInstance.post('/consultancy', data) as unknown as Promise<{ success: boolean; data: ConsultancyRecord }>,
  update: (id: number | string, data: Partial<ConsultancyRecord>): Promise<{ success: boolean; data: ConsultancyRecord }> =>
    axiosInstance.put(`/consultancy/${id}`, data) as unknown as Promise<{ success: boolean; data: ConsultancyRecord }>,
  delete: (id: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/consultancy/${id}`) as unknown as Promise<{ success: boolean }>,
};

// ─── Publications Table API (/api/v1/publications) ───────────────────────────

export interface PublicationRecord {
  id: number;
  title: string;
  authors?: string | null;
  journal_name?: string | null;
  year?: number | null;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  doi?: string | null;
  indexed_in?: string | null;
  created_at?: string | null;
}

export interface PublicationListResponse {
  success: boolean;
  data: PublicationRecord[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export const publicationsTableApi = {
  getAll: (params?: { search?: string; year?: number; indexed_in?: string; page?: number; limit?: number }): Promise<PublicationListResponse> => {
    const qs = params
      ? new URLSearchParams(
          Object.fromEntries(
            Object.entries(params)
              .filter(([, v]) => v !== undefined && v !== '')
              .map(([k, v]) => [k, String(v)])
          )
        ).toString()
      : '';
    return axiosInstance.get(`/v1/publications${qs ? '?' + qs : ''}`) as unknown as Promise<PublicationListResponse>;
  },
  getById: (id: number | string): Promise<{ success: boolean; data: PublicationRecord }> =>
    axiosInstance.get(`/v1/publications/${id}`) as unknown as Promise<{ success: boolean; data: PublicationRecord }>,
  create: (data: Omit<PublicationRecord, 'id' | 'created_at'>): Promise<{ success: boolean; data: PublicationRecord }> =>
    axiosInstance.post('/v1/publications', data) as unknown as Promise<{ success: boolean; data: PublicationRecord }>,
  update: (id: number | string, data: Partial<Omit<PublicationRecord, 'id' | 'created_at'>>): Promise<{ success: boolean; data: PublicationRecord }> =>
    axiosInstance.put(`/v1/publications/${id}`, data) as unknown as Promise<{ success: boolean; data: PublicationRecord }>,
  delete: (id: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/publications/${id}`) as unknown as Promise<{ success: boolean }>,
  deleteByCompositeId: (id: string): Promise<{ success: boolean }> => {
    if (id.startsWith('journal-')) {
      const sno = id.slice('journal-'.length);
      return axiosInstance.delete(`/v1/journals/${sno}`) as unknown as Promise<{ success: boolean }>;
    }
    if (id.startsWith('conference-')) {
      const sno = id.slice('conference-'.length);
      return axiosInstance.delete(`/v1/conferences/${sno}`) as unknown as Promise<{ success: boolean }>;
    }
    if (id.startsWith('bookchapter-')) {
      const sno = id.slice('bookchapter-'.length);
      return axiosInstance.delete(`/v1/bookchapters/${sno}`) as unknown as Promise<{ success: boolean }>;
    }
    return axiosInstance.delete(`/v1/publications/${id}`) as unknown as Promise<{ success: boolean }>;
  },
};

// ─── IPR API (/api/v1/ipr) ────────────────────────────────────────────────────

export interface IPRRecord {
  id: number;
  branch?: string | null;
  academic_year?: string | null;
  inventors?: string | null;
  title_of_invention?: string | null;
  ipr_file_number?: string | null;
  filing_date?: string | null;
  publication_date?: string | null;
  patent_number?: string | null;
  status?: string | null;
  created_at?: string | null;
}

export interface IPRListResponse {
  success: boolean;
  data: IPRRecord[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export interface IPRStatsResponse {
  success: boolean;
  data: { total: number; filed: number; published: number; granted: number };
}

export const iprApi = {
  getStats: (): Promise<IPRStatsResponse> =>
    axiosInstance.get('/v1/ipr/stats') as unknown as Promise<IPRStatsResponse>,
  getAll: (params?: {
    branch?: string;
    academic_year?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<IPRListResponse> => {
    const qs = params
      ? new URLSearchParams(
          Object.fromEntries(
            Object.entries(params)
              .filter(([, v]) => v !== undefined && v !== '')
              .map(([k, v]) => [k, String(v)])
          )
        ).toString()
      : '';
    return axiosInstance.get(`/v1/ipr${qs ? '?' + qs : ''}`) as unknown as Promise<IPRListResponse>;
  },
  getById: (id: number | string): Promise<{ success: boolean; data: IPRRecord }> =>
    axiosInstance.get(`/v1/ipr/${id}`) as unknown as Promise<{ success: boolean; data: IPRRecord }>,
  create: (data: Omit<IPRRecord, 'id' | 'created_at'>): Promise<{ success: boolean; data: IPRRecord }> =>
    axiosInstance.post('/v1/ipr', data) as unknown as Promise<{ success: boolean; data: IPRRecord }>,
  update: (id: number | string, data: Partial<Omit<IPRRecord, 'id' | 'created_at'>>): Promise<{ success: boolean; data: IPRRecord }> =>
    axiosInstance.put(`/v1/ipr/${id}`, data) as unknown as Promise<{ success: boolean; data: IPRRecord }>,
  delete: (id: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/ipr/${id}`) as unknown as Promise<{ success: boolean }>,
};

// ─── Achievements API (/api/v1/achievements) ──────────────────────────────────

export interface AchievementPerson {
  person_id: number;
  person_name: string;
  roll_number?: string | null;
  record_type: string;
  dept_id?: number | null;
  branch?: string | null;
  year_of_study?: string | null;
  department?: { dept_id: number; dept_code: string; dept_name: string } | null;
}

export interface AchievementDepartment {
  dept_id: number;
  dept_code: string;
  dept_name: string;
}

export interface AchievementCategory {
  category_id: number;
  category_name: string;
}

export interface Achievement {
  achievement_id: string;
  person_id?: number | null;
  dept_id?: number | null;
  category_id?: number | null;
  achievement_type?: string | null;
  academic_year?: string | null;
  achievement_title: string;
  competition_event?: string | null;
  awarding_org_event?: string | null;
  date_period?: string | null;
  prize_award?: string | null;
  research_topic?: string | null;
  guide_coguide?: string | null;
  notes?: string | null;
  source_file?: string | null;
  person?: AchievementPerson | null;
  department?: AchievementDepartment | null;
  category?: AchievementCategory | null;
}

export interface AchievementsListResponse {
  success: boolean;
  data: Achievement[];
  total: number;
  page: number;
  totalPages: number;
}

export interface AchievementsStatsResponse {
  success: boolean;
  data: {
    total: number;
    faculty: number;
    student: number;
    departments: number;
    thisYear: number;
    latestYear: string | null;
    byCategory: { category_name: string; count: number }[];
    byDepartment: { dept_code: string; count: number }[];
  };
}

export interface AchievementsFiltersResponse {
  success: boolean;
  data: {
    departments: { dept_id: number; dept_code: string; dept_name: string }[];
    categories: { category_id: number; category_name: string }[];
    academic_years: string[];
    record_types: string[];
  };
}

function buildQS(params: Record<string, string | number | undefined | null>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (!entries.length) return '';
  return '?' + new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
}

export const achievementsApi = {
  getAll: (params?: {
    search?: string;
    department?: string;
    record_type?: string;
    category?: string;
    academic_year?: string;
    from_year?: string;
    to_year?: string;
    page?: number;
    limit?: number;
  }): Promise<AchievementsListResponse> =>
    axiosInstance.get(`/v1/achievements${buildQS(params ?? {})}`) as unknown as Promise<AchievementsListResponse>,

  getStats: (): Promise<AchievementsStatsResponse> =>
    axiosInstance.get('/v1/achievements/stats') as unknown as Promise<AchievementsStatsResponse>,

  getFilters: (): Promise<AchievementsFiltersResponse> =>
    axiosInstance.get('/v1/achievements/filters') as unknown as Promise<AchievementsFiltersResponse>,

  getById: (id: string | number): Promise<{ success: boolean; data: Achievement }> =>
    axiosInstance.get(`/v1/achievements/${id}`) as unknown as Promise<{ success: boolean; data: Achievement }>,

  create: (data: Omit<Achievement, 'achievement_id' | 'person' | 'department' | 'category'> & { achievement_id?: string }): Promise<{ success: boolean; data: Achievement }> =>
    axiosInstance.post('/v1/achievements', data) as unknown as Promise<{ success: boolean; data: Achievement }>,

  update: (id: string | number, data: Partial<Omit<Achievement, 'achievement_id' | 'person' | 'department' | 'category'>>): Promise<{ success: boolean; data: Achievement }> =>
    axiosInstance.put(`/v1/achievements/${id}`, data) as unknown as Promise<{ success: boolean; data: Achievement }>,

  delete: (id: string | number): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/achievements/${id}`) as unknown as Promise<{ success: boolean }>,

  getPersons: (search?: string): Promise<{ success: boolean; data: AchievementPerson[] }> =>
    axiosInstance.get(`/v1/persons${search ? `?search=${encodeURIComponent(search)}` : ''}`) as unknown as Promise<{ success: boolean; data: AchievementPerson[] }>,
};

// ─── Enhanced Research Projects (RP) API (/api/v1/rp) ────────────────────────

export interface RpProject {
  id: number;
  title: string;
  department?: string | null;
  abstract?: string | null;
  funding_agency?: string | null;
  agency_scientist?: string | null;
  agency_scientist_email?: string | null;
  file_number?: string | null;
  sanction_date?: string | null;
  sanctioned_amount_lakhs?: number | null;
  funds_per_year?: Record<string, number> | null;
  start_date?: string | null;
  end_date?: string | null;
  duration_months?: number | null;
  objectives?: string | null;
  deliverables?: string | null;
  outcomes?: string | null;
  status?: string | null;
  tranches_total?: number | null;
  tranches_received?: number | null;
  sanction_letter_url?: string | null;
  is_public_visible?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
  created_by?: number | null;
  members?: RpMember[];
  research_areas?: RpResearchArea[];
  milestones?: RpMilestone[];
  links_from?: RpProjectLink[];
}

export interface RpMember {
  id: number;
  project_id: number;
  faculty_id?: number | null;
  name: string;
  designation?: string | null;
  email?: string | null;
  phone?: string | null;
  role: string;
  is_current: boolean;
  from_date?: string | null;
  to_date?: string | null;
  created_at?: string | null;
}

export interface RpPurchaseOrder {
  id: number;
  project_id: number;
  vendor_name?: string | null;
  item_description: string;
  quantity?: string | null;
  amount?: number | null;
  budget_head?: string | null;
  order_date?: string | null;
  received_date?: string | null;
  status?: string | null;
  invoice_url?: string | null;
  notes?: string | null;
  audit_status?: string | null;
  audit_required?: boolean | null;
  validated_by?: number | null;
  validated_at?: string | null;
  validation_notes?: string | null;
  created_at?: string | null;
}

export interface RpStatement {
  id: number;
  project_id: number;
  statement_type: string;
  tranche_number?: number | null;
  period_from?: string | null;
  period_to?: string | null;
  total_expenditure?: number | null;
  cumulative_expenditure?: number | null;
  submitted_date?: string | null;
  accepted_date?: string | null;
  status?: string | null;
  document_url?: string | null;
  remarks?: string | null;
  audit_required?: boolean | null;
  validated_by?: number | null;
  validated_at?: string | null;
  validation_notes?: string | null;
  created_at?: string | null;
}

export interface RpMilestone {
  id: number;
  project_id: number;
  title: string;
  description?: string | null;
  target_date?: string | null;
  completed_date?: string | null;
  status?: string | null;
  sort_order?: number | null;
  progress_updates?: RpProgressUpdate[];
}

export interface RpProgressUpdate {
  id: number;
  project_id: number;
  milestone_id?: number | null;
  update_text: string;
  update_type?: string | null;
  attachment_url?: string | null;
  created_at?: string | null;
  created_by?: number | null;
  milestone?: { id: number; title: string } | null;
}

export interface RpResearchArea {
  id: number;
  project_id: number;
  title: string;
  description?: string | null;
  trl_level?: number | null;
  trl_note?: string | null;
  is_critical?: boolean | null;
  sort_order?: number | null;
}

export interface RpProjectLink {
  id: number;
  project_id: number;
  linked_project_id: number;
  relationship?: string | null;
  notes?: string | null;
  linked_project?: Partial<RpProject> | null;
}

export interface RpLesson {
  id: number;
  project_id: number;
  category: string;
  title: string;
  description: string;
  recommendation?: string | null;
  severity?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RpReview {
  id: number;
  project_id: number;
  review_quarter: string;
  review_year: number;
  due_date?: string | null;
  scheduled_date?: string | null;
  actual_date?: string | null;
  agenda?: string | null;
  progress_summary?: string | null;
  challenges?: string | null;
  next_steps?: string | null;
  meeting_minutes?: string | null;
  attendees?: string | null;
  reviewed_by?: string | null;
  status?: string | null;
  cancellation_reason?: string | null;
  document_url?: string | null;
  action_items?: RpActionItem[];
}

export interface RpActionItem {
  id: number;
  review_id: number;
  project_id: number;
  description: string;
  assigned_to?: string | null;
  due_date?: string | null;
  status?: string | null;
  resolution_notes?: string | null;
  resolved_at?: string | null;
}

export interface RpFundReceived {
  id: number;
  project_id: number;
  amount?: number | null;
  amount_lakhs?: number | null;
  received_date: string;
  tranche_number?: number | null;
  payment_reference?: string | null;
  notes?: string | null;
  audit_required?: boolean | null;
  validated_by?: number | null;
  validated_at?: string | null;
  validation_notes?: string | null;
  related_statement?: { id: number; statement_type: string; tranche_number?: number | null } | null;
  created_at?: string | null;
}

export interface RpNotification {
  id: number;
  user_id: number;
  project_id?: number | null;
  type: string;
  title: string;
  message?: string | null;
  is_read?: boolean | null;
  read_at?: string | null;
  reference_id?: number | null;
  created_at?: string | null;
  project?: { id: number; title: string } | null;
}

export interface RpAuditEntry {
  id: number;
  project_id?: number | null;
  entity_type: string;
  entity_id: number;
  action: string;
  notes: string;
  audited_by: number;
  created_at?: string | null;
}

export interface RpStats {
  total: number;
  ongoing: number;
  completed: number;
  totalFundingLakhs: number;
  uniqueAgencies: number;
  uniqueDepartments: number;
}

export const rpApi = {
  // ── Projects ──────────────────────────────────────────────────────────────
  getAll: (params?: {
    status?: string; department?: string; funding_agency?: string;
    search?: string; audit_required?: boolean; page?: number; limit?: number;
  }): Promise<{ success: boolean; data: RpProject[]; meta: { page: number; limit: number; total: number } }> =>
    axiosInstance.get(`/v1/rp${buildQS(params ?? {})}`) as unknown as Promise<{ success: boolean; data: RpProject[]; meta: { page: number; limit: number; total: number } }>,

  getOne: (id: number | string): Promise<{ success: boolean; data: RpProject }> =>
    axiosInstance.get(`/v1/rp/${id}`) as unknown as Promise<{ success: boolean; data: RpProject }>,

  create: (data: Partial<RpProject>): Promise<{ success: boolean; data: RpProject }> =>
    axiosInstance.post('/v1/rp', data) as unknown as Promise<{ success: boolean; data: RpProject }>,

  update: (id: number | string, data: Partial<RpProject>): Promise<{ success: boolean; data: RpProject }> =>
    axiosInstance.put(`/v1/rp/${id}`, data) as unknown as Promise<{ success: boolean; data: RpProject }>,

  delete: (id: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/rp/${id}`) as unknown as Promise<{ success: boolean }>,

  getStats: (): Promise<{ success: boolean; data: RpStats }> =>
    axiosInstance.get('/v1/rp/stats') as unknown as Promise<{ success: boolean; data: RpStats }>,

  // ── Members ───────────────────────────────────────────────────────────────
  getMembers: (projectId: number | string): Promise<{ success: boolean; data: RpMember[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/members`) as unknown as Promise<{ success: boolean; data: RpMember[] }>,

  addMember: (projectId: number | string, data: Partial<RpMember>): Promise<{ success: boolean; data: RpMember }> =>
    axiosInstance.post(`/v1/rp/${projectId}/members`, data) as unknown as Promise<{ success: boolean; data: RpMember }>,

  updateMember: (projectId: number | string, memberId: number | string, data: Partial<RpMember>): Promise<{ success: boolean; data: RpMember }> =>
    axiosInstance.put(`/v1/rp/${projectId}/members/${memberId}`, data) as unknown as Promise<{ success: boolean; data: RpMember }>,

  removeMember: (projectId: number | string, memberId: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/rp/${projectId}/members/${memberId}`) as unknown as Promise<{ success: boolean }>,

  // ── Purchase Orders ───────────────────────────────────────────────────────
  getPOs: (projectId: number | string): Promise<{ success: boolean; data: RpPurchaseOrder[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/purchase-orders`) as unknown as Promise<{ success: boolean; data: RpPurchaseOrder[] }>,

  createPO: (projectId: number | string, data: Partial<RpPurchaseOrder>): Promise<{ success: boolean; data: RpPurchaseOrder }> =>
    axiosInstance.post(`/v1/rp/${projectId}/purchase-orders`, data) as unknown as Promise<{ success: boolean; data: RpPurchaseOrder }>,

  updatePO: (projectId: number | string, poId: number | string, data: Partial<RpPurchaseOrder>): Promise<{ success: boolean; data: RpPurchaseOrder }> =>
    axiosInstance.put(`/v1/rp/${projectId}/purchase-orders/${poId}`, data) as unknown as Promise<{ success: boolean; data: RpPurchaseOrder }>,

  deletePO: (projectId: number | string, poId: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/rp/${projectId}/purchase-orders/${poId}`) as unknown as Promise<{ success: boolean }>,

  auditPO: (projectId: number | string, poId: number | string, data: { validated: boolean; notes?: string }): Promise<{ success: boolean; data: RpPurchaseOrder }> =>
    (axiosInstance as unknown as { patch: <T>(url: string, data: unknown) => Promise<T> }).patch(`/v1/rp/${projectId}/purchase-orders/${poId}/audit`, data) as unknown as Promise<{ success: boolean; data: RpPurchaseOrder }>,

  // ── Statements ────────────────────────────────────────────────────────────
  getStatements: (projectId: number | string): Promise<{ success: boolean; data: RpStatement[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/statements`) as unknown as Promise<{ success: boolean; data: RpStatement[] }>,

  createStatement: (projectId: number | string, data: Partial<RpStatement>): Promise<{ success: boolean; data: RpStatement }> =>
    axiosInstance.post(`/v1/rp/${projectId}/statements`, data) as unknown as Promise<{ success: boolean; data: RpStatement }>,

  updateStatement: (projectId: number | string, stmtId: number | string, data: Partial<RpStatement>): Promise<{ success: boolean; data: RpStatement }> =>
    axiosInstance.put(`/v1/rp/${projectId}/statements/${stmtId}`, data) as unknown as Promise<{ success: boolean; data: RpStatement }>,

  auditStatement: (projectId: number | string, stmtId: number | string, data: { validated: boolean; notes?: string }): Promise<{ success: boolean; data: RpStatement }> =>
    (axiosInstance as unknown as { patch: <T>(url: string, data: unknown) => Promise<T> }).patch(`/v1/rp/${projectId}/statements/${stmtId}/audit`, data) as unknown as Promise<{ success: boolean; data: RpStatement }>,

  // ── Milestones ────────────────────────────────────────────────────────────
  getMilestones: (projectId: number | string): Promise<{ success: boolean; data: RpMilestone[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/milestones`) as unknown as Promise<{ success: boolean; data: RpMilestone[] }>,

  createMilestone: (projectId: number | string, data: Partial<RpMilestone>): Promise<{ success: boolean; data: RpMilestone }> =>
    axiosInstance.post(`/v1/rp/${projectId}/milestones`, data) as unknown as Promise<{ success: boolean; data: RpMilestone }>,

  updateMilestone: (projectId: number | string, milestoneId: number | string, data: Partial<RpMilestone>): Promise<{ success: boolean; data: RpMilestone }> =>
    axiosInstance.put(`/v1/rp/${projectId}/milestones/${milestoneId}`, data) as unknown as Promise<{ success: boolean; data: RpMilestone }>,

  // ── Progress Updates ──────────────────────────────────────────────────────
  getProgressUpdates: (projectId: number | string): Promise<{ success: boolean; data: RpProgressUpdate[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/progress-updates`) as unknown as Promise<{ success: boolean; data: RpProgressUpdate[] }>,

  createProgressUpdate: (projectId: number | string, data: Partial<RpProgressUpdate>): Promise<{ success: boolean; data: RpProgressUpdate }> =>
    axiosInstance.post(`/v1/rp/${projectId}/progress-updates`, data) as unknown as Promise<{ success: boolean; data: RpProgressUpdate }>,

  // ── Research Areas ────────────────────────────────────────────────────────
  getResearchAreas: (projectId: number | string): Promise<{ success: boolean; data: RpResearchArea[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/research-areas`) as unknown as Promise<{ success: boolean; data: RpResearchArea[] }>,

  createResearchArea: (projectId: number | string, data: Partial<RpResearchArea>): Promise<{ success: boolean; data: RpResearchArea }> =>
    axiosInstance.post(`/v1/rp/${projectId}/research-areas`, data) as unknown as Promise<{ success: boolean; data: RpResearchArea }>,

  updateResearchArea: (projectId: number | string, areaId: number | string, data: Partial<RpResearchArea>): Promise<{ success: boolean; data: RpResearchArea }> =>
    axiosInstance.put(`/v1/rp/${projectId}/research-areas/${areaId}`, data) as unknown as Promise<{ success: boolean; data: RpResearchArea }>,

  deleteResearchArea: (projectId: number | string, areaId: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/rp/${projectId}/research-areas/${areaId}`) as unknown as Promise<{ success: boolean }>,

  // ── Project Links ─────────────────────────────────────────────────────────
  getLinks: (projectId: number | string): Promise<{ success: boolean; data: RpProjectLink[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/links`) as unknown as Promise<{ success: boolean; data: RpProjectLink[] }>,

  createLink: (projectId: number | string, data: { linked_project_id: number; relationship?: string; notes?: string }): Promise<{ success: boolean; data: RpProjectLink }> =>
    axiosInstance.post(`/v1/rp/${projectId}/links`, data) as unknown as Promise<{ success: boolean; data: RpProjectLink }>,

  deleteLink: (projectId: number | string, linkId: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/rp/${projectId}/links/${linkId}`) as unknown as Promise<{ success: boolean }>,

  // ── Lessons Learned ───────────────────────────────────────────────────────
  getLessons: (projectId: number | string): Promise<{ success: boolean; data: RpLesson[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/lessons`) as unknown as Promise<{ success: boolean; data: RpLesson[] }>,

  createLesson: (projectId: number | string, data: Partial<RpLesson>): Promise<{ success: boolean; data: RpLesson }> =>
    axiosInstance.post(`/v1/rp/${projectId}/lessons`, data) as unknown as Promise<{ success: boolean; data: RpLesson }>,

  updateLesson: (projectId: number | string, lessonId: number | string, data: Partial<RpLesson>): Promise<{ success: boolean; data: RpLesson }> =>
    axiosInstance.put(`/v1/rp/${projectId}/lessons/${lessonId}`, data) as unknown as Promise<{ success: boolean; data: RpLesson }>,

  deleteLesson: (projectId: number | string, lessonId: number | string): Promise<{ success: boolean }> =>
    axiosInstance.delete(`/v1/rp/${projectId}/lessons/${lessonId}`) as unknown as Promise<{ success: boolean }>,

  // ── Reviews ───────────────────────────────────────────────────────────────
  getReviews: (projectId: number | string): Promise<{ success: boolean; data: RpReview[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/reviews`) as unknown as Promise<{ success: boolean; data: RpReview[] }>,

  updateReview: (projectId: number | string, reviewId: number | string, data: Partial<RpReview>): Promise<{ success: boolean; data: RpReview }> =>
    axiosInstance.put(`/v1/rp/${projectId}/reviews/${reviewId}`, data) as unknown as Promise<{ success: boolean; data: RpReview }>,

  cancelReview: (projectId: number | string, reviewId: number | string, data: { reason: string }): Promise<{ success: boolean; data: RpReview }> =>
    (axiosInstance as unknown as { patch: <T>(url: string, data: unknown) => Promise<T> }).patch(`/v1/rp/${projectId}/reviews/${reviewId}/cancel`, data) as unknown as Promise<{ success: boolean; data: RpReview }>,

  generateYearSlots: (projectId: number | string, year: number): Promise<{ success: boolean; data: RpReview[] }> =>
    axiosInstance.post(`/v1/rp/${projectId}/reviews/generate`, { year }) as unknown as Promise<{ success: boolean; data: RpReview[] }>,

  // Action Items
  getActionItems: (projectId: number | string, reviewId: number | string): Promise<{ success: boolean; data: RpActionItem[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/reviews/${reviewId}/actions`) as unknown as Promise<{ success: boolean; data: RpActionItem[] }>,

  createActionItem: (projectId: number | string, reviewId: number | string, data: Partial<RpActionItem>): Promise<{ success: boolean; data: RpActionItem }> =>
    axiosInstance.post(`/v1/rp/${projectId}/reviews/${reviewId}/actions`, data) as unknown as Promise<{ success: boolean; data: RpActionItem }>,

  updateActionItem: (projectId: number | string, reviewId: number | string, actionId: number | string, data: Partial<RpActionItem>): Promise<{ success: boolean; data: RpActionItem }> =>
    axiosInstance.put(`/v1/rp/${projectId}/reviews/${reviewId}/actions/${actionId}`, data) as unknown as Promise<{ success: boolean; data: RpActionItem }>,

  // ── Funds Received ────────────────────────────────────────────────────────
  getFunds: (projectId: number | string): Promise<{ success: boolean; data: RpFundReceived[] }> =>
    axiosInstance.get(`/v1/rp/${projectId}/funds`) as unknown as Promise<{ success: boolean; data: RpFundReceived[] }>,

  createFund: (projectId: number | string, data: Partial<RpFundReceived>): Promise<{ success: boolean; data: RpFundReceived }> =>
    axiosInstance.post(`/v1/rp/${projectId}/funds`, data) as unknown as Promise<{ success: boolean; data: RpFundReceived }>,

  validateFund: (projectId: number | string, fundId: number | string, data: { validated: boolean; notes?: string }): Promise<{ success: boolean; data: RpFundReceived }> =>
    (axiosInstance as unknown as { patch: <T>(url: string, data: unknown) => Promise<T> }).patch(`/v1/rp/${projectId}/funds/${fundId}/validate`, data) as unknown as Promise<{ success: boolean; data: RpFundReceived }>,

  // ── Audit Log ─────────────────────────────────────────────────────────────
  getAuditLog: (projectId: number | string, params?: { entity_type?: string; page?: number; limit?: number }): Promise<{ success: boolean; data: RpAuditEntry[]; meta: { total: number; page: number; limit: number } }> =>
    axiosInstance.get(`/v1/rp/${projectId}/audit${buildQS(params ?? {})}`) as unknown as Promise<{ success: boolean; data: RpAuditEntry[]; meta: { total: number; page: number; limit: number } }>,

  getAuditSummary: (projectId: number | string): Promise<{ success: boolean; data: { pending_funds: number; flagged_purchase_orders: number; flagged_statements: number } }> =>
    axiosInstance.get(`/v1/rp/${projectId}/audit/summary`) as unknown as Promise<{ success: boolean; data: { pending_funds: number; flagged_purchase_orders: number; flagged_statements: number } }>,

  // ── Notifications ─────────────────────────────────────────────────────────
  getNotifications: (params?: { unread_only?: boolean; page?: number; limit?: number }): Promise<{ success: boolean; data: RpNotification[]; meta: { total: number; page: number; limit: number } }> =>
    axiosInstance.get(`/v1/rp/notifications${buildQS(params ?? {})}`) as unknown as Promise<{ success: boolean; data: RpNotification[]; meta: { total: number; page: number; limit: number } }>,

  getUnreadCount: (): Promise<{ success: boolean; data: { count: number } }> =>
    axiosInstance.get('/v1/rp/notifications/count') as unknown as Promise<{ success: boolean; data: { count: number } }>,

  markRead: (notifId: number | string): Promise<{ success: boolean; data: RpNotification }> =>
    (axiosInstance as unknown as { patch: <T>(url: string, data?: unknown) => Promise<T> }).patch(`/v1/rp/notifications/${notifId}/read`) as unknown as Promise<{ success: boolean; data: RpNotification }>,

  markAllRead: (): Promise<{ success: boolean; data: { updated: number } }> =>
    (axiosInstance as unknown as { patch: <T>(url: string, data?: unknown) => Promise<T> }).patch('/v1/rp/notifications/read-all') as unknown as Promise<{ success: boolean; data: { updated: number } }>,
};

export default axiosInstance;
