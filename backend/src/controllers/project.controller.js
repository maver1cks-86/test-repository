const service = require('../services/project.service');
const { z } = require('zod');

// Simple in-memory cache to reduce repeated DB calls for stable stats
const statsCache = { data: null, expiresAt: 0 };
const STATS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const getValidationMessage = (error) => {
  const first = error?.errors?.[0];
  if (!first) return 'Invalid request payload';
  const path = Array.isArray(first.path) ? first.path.join('.') : '';
  if (path === 'startDate') return 'Invalid sanction date';
  if (path === 'sanctionedAmount') return 'Invalid sanctioned amount';
  return first.message || 'Invalid request payload';
};

const projectSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  principalInvestigator: z.string().optional().nullable(),
  coPrincipalInvestigator: z.string().optional().nullable(),
  department: z.string().optional().nullable(),
  fundingAgency: z.string().optional().nullable(),
  startDate: z.preprocess((value) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? value : d;
  }, z.date({ invalid_type_error: 'Invalid sanction date' }).optional().nullable()),
  sanctionedAmount: z.preprocess((value) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : value;
  }, z.number({ invalid_type_error: 'Invalid sanctioned amount' }).optional().nullable()),
  duration: z.string().optional().nullable(),
  status: z.preprocess((value) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    return value;
  }, z.string().optional().nullable()),
});

const getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 12, department, status, agency, year, search, minBudget, sortBy, sortOrder } = req.query;
    const result = await service.getAllProjects({
      page: Number(page), limit: Number(limit),
      department, status, agency, year, search, minBudget, sortBy, sortOrder,
    });
    res.json({
      success: true,
      data: result.projects,
      meta: { page: Number(page), limit: Number(limit), total: result.total },
    });
  } catch (err) { next(err); }
};

const getOne = async (req, res, next) => {
  try {
    const project = await service.getProjectById(req.params.id);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
    res.json({ success: true, data: project });
  } catch (err) { next(err); }
};

const create = async (req, res, next) => {
  try {
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: getValidationMessage(parsed.error) });
    const project = await service.createProject(parsed.data);
    // Invalidate stats cache on mutation
    statsCache.expiresAt = 0;
    res.status(201).json({ success: true, data: project });
  } catch (err) { next(err); }
};

const update = async (req, res, next) => {
  try {
    const parsed = projectSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: getValidationMessage(parsed.error) });
    const project = await service.updateProject(req.params.id, parsed.data);
    // Invalidate stats cache on mutation
    statsCache.expiresAt = 0;
    res.json({ success: true, data: project });
  } catch (err) { next(err); }
};

const remove = async (req, res, next) => {
  try {
    await service.deleteProject(req.params.id);
    // Invalidate stats cache on mutation
    statsCache.expiresAt = 0;
    res.json({ success: true, message: 'Project deleted successfully' });
  } catch (err) { next(err); }
};

const dashboard = async (req, res, next) => {
  try {
    const now = Date.now();
    if (statsCache.data && now < statsCache.expiresAt) {
      return res.json({ success: true, data: statsCache.data });
    }
    const stats = await service.getDashboardStats();
    statsCache.data = stats;
    statsCache.expiresAt = now + STATS_CACHE_TTL_MS;
    res.json({ success: true, data: stats });
  } catch (err) { next(err); }
};

module.exports = { getAll, getOne, create, update, remove, dashboard };
