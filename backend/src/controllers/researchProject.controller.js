const prisma = require('../lib/prisma');

// Allowed branch values for create/update validation
const BRANCHES = ['EIE', 'CSE', 'ME', 'EEE', 'CE', 'IT', 'ECE'];
const STATUSES = ['ongoing', 'completed', 'upcoming'];

function parseOptionalAmount(value) {
  if (value === undefined) return { hasValue: false, value: undefined };
  if (value === null || value === '') return { hasValue: true, value: null };
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return { error: 'Sanctioned amount must be a valid number' };
  if (parsed < 0) return { error: 'Sanctioned amount must be a non-negative number' };
  return { hasValue: true, value: parsed };
}

function normalizeOptionalString(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const s = String(value).trim();
  return s === '' ? null : s;
}

function normalizeBranch(value) {
  const normalized = normalizeOptionalString(value);
  if (normalized === undefined || normalized === null) return normalized;
  return normalized.toUpperCase();
}

function normalizeStatus(value) {
  const normalized = normalizeOptionalString(value);
  if (normalized === undefined || normalized === null) return normalized;
  return normalized.toLowerCase();
}

function parseId(value) {
  const id = parseInt(value, 10);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

function isNotFoundPrismaError(err) {
  return err && typeof err === 'object' && err.code === 'P2025';
}

const getDistinctBranches = async (req, res, next) => {
  try {
    const rows = await prisma.funded_projects.findMany({
      select: { branch: true },
      distinct: ['branch'],
      where: { branch: { not: null } },
    });
    const branches = rows
      .map((r) => r.branch)
      .filter((b) => b && b.trim())
      .sort();
    res.json({ success: true, data: branches });
  } catch (err) { next(err); }
};

const getAll = async (req, res, next) => {
  try {
    const {
      branch,
      academic_year,
      status,
      search,
      page = 1,
      limit = 12,
    } = req.query;

    const take = Math.min(Math.max(1, parseInt(limit) || 12), 100);
    const skip = (Math.max(1, parseInt(page) || 1) - 1) * take;

    const where = {};

    if (branch) where.branch = { equals: branch, mode: 'insensitive' };
    if (academic_year) where.academic_year = { equals: academic_year, mode: 'insensitive' };
    if (status) where.status = { contains: status, mode: 'insensitive' };
    if (search) {
      const s = search.trim();
      where.OR = [
        { project_title: { contains: s, mode: 'insensitive' } },
        { principal_investigator: { contains: s, mode: 'insensitive' } },
        { co_investigator: { contains: s, mode: 'insensitive' } },
        { funding_agency: { contains: s, mode: 'insensitive' } },
        { branch: { contains: s, mode: 'insensitive' } },
        { academic_year: { contains: s, mode: 'insensitive' } },
        { duration: { contains: s, mode: 'insensitive' } },
        { status: { contains: s, mode: 'insensitive' } },
        { mou_date: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [total, records] = await Promise.all([
      prisma.funded_projects.count({ where }),
      prisma.funded_projects.findMany({
        where,
        orderBy: [{ created_at: 'desc' }],
        skip,
        take,
      }),
    ]);

    res.json({
      success: true,
      data: records,
      meta: { page: parseInt(page) || 1, limit: take, total },
    });
  } catch (err) { next(err); }
};

const getStats = async (req, res, next) => {
  try {
    const projects = await prisma.funded_projects.findMany({
      select: { branch: true, status: true, sanctioned_amount_lakhs: true },
    });

    const total = projects.length;
    const ongoing = projects.filter((p) => p.status?.toLowerCase().includes('ongoing')).length;
    const completed = projects.filter((p) => p.status?.toLowerCase().includes('completed')).length;
    const totalFunding = projects.reduce((sum, p) => sum + (Number(p.sanctioned_amount_lakhs) || 0), 0);
    const uniqueBranches = new Set(projects.map((p) => p.branch).filter(Boolean)).size;

    res.json({
      success: true,
      data: { total, ongoing, completed, totalFunding, uniqueBranches },
    });
  } catch (err) { next(err); }
};

const getOne = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid ID' });
    const project = await prisma.funded_projects.findUnique({ where: { id } });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
    res.json({ success: true, data: project });
  } catch (err) { next(err); }
};

const create = async (req, res, next) => {
  try {
    const {
      branch,
      academic_year,
      project_title,
      funding_agency,
      principal_investigator,
      co_investigator,
      mou_date,
      sanctioned_amount_lakhs,
      duration,
      status,
    } = req.body;

    const normalizedBranch = normalizeBranch(branch);
    const normalizedTitle = normalizeOptionalString(project_title);
    const normalizedStatus = normalizeStatus(status);

    if (!normalizedTitle) {
      return res.status(400).json({ success: false, message: 'Project title is required' });
    }
    if (normalizedBranch && !BRANCHES.includes(normalizedBranch)) {
      return res.status(400).json({ success: false, message: `Branch must be one of: ${BRANCHES.join(', ')}` });
    }
    if (normalizedStatus && !STATUSES.includes(normalizedStatus)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${STATUSES.join(', ')}` });
    }

    const amountParsed = parseOptionalAmount(sanctioned_amount_lakhs);
    if (amountParsed.error) {
      return res.status(400).json({ success: false, message: amountParsed.error });
    }

    const project = await prisma.funded_projects.create({
      data: {
        branch: normalizedBranch ?? null,
        academic_year: normalizeOptionalString(academic_year),
        project_title: normalizedTitle,
        funding_agency: normalizeOptionalString(funding_agency),
        principal_investigator: normalizeOptionalString(principal_investigator),
        co_investigator: normalizeOptionalString(co_investigator),
        mou_date: normalizeOptionalString(mou_date),
        sanctioned_amount_lakhs: amountParsed.value,
        duration: normalizeOptionalString(duration),
        status: normalizedStatus || 'ongoing',
      },
    });

    res.status(201).json({ success: true, data: project });
  } catch (err) { next(err); }
};

const update = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid ID' });

    const {
      branch,
      academic_year,
      project_title,
      funding_agency,
      principal_investigator,
      co_investigator,
      mou_date,
      sanctioned_amount_lakhs,
      duration,
      status,
    } = req.body;

    const normalizedBranch = normalizeBranch(branch);
    const normalizedTitle = normalizeOptionalString(project_title);
    const normalizedStatus = normalizeStatus(status);

    if (normalizedBranch !== undefined && normalizedBranch !== null && !BRANCHES.includes(normalizedBranch)) {
      return res.status(400).json({ success: false, message: `Branch must be one of: ${BRANCHES.join(', ')}` });
    }
    if (project_title !== undefined) {
      if (!normalizedTitle) {
        return res.status(400).json({ success: false, message: 'Project title is required' });
      }
    }
    if (normalizedStatus !== undefined && normalizedStatus !== null && !STATUSES.includes(normalizedStatus)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${STATUSES.join(', ')}` });
    }

    const amountParsed = parseOptionalAmount(sanctioned_amount_lakhs);
    if (amountParsed.error) {
      return res.status(400).json({ success: false, message: amountParsed.error });
    }

    const project = await prisma.funded_projects.update({
      where: { id },
      data: {
        ...(branch !== undefined && { branch: normalizedBranch }),
        ...(academic_year !== undefined && { academic_year: normalizeOptionalString(academic_year) }),
        ...(project_title !== undefined && { project_title: normalizedTitle }),
        ...(funding_agency !== undefined && { funding_agency: normalizeOptionalString(funding_agency) }),
        ...(principal_investigator !== undefined && { principal_investigator: normalizeOptionalString(principal_investigator) }),
        ...(co_investigator !== undefined && { co_investigator: normalizeOptionalString(co_investigator) }),
        ...(mou_date !== undefined && { mou_date: normalizeOptionalString(mou_date) }),
        ...(amountParsed.hasValue && { sanctioned_amount_lakhs: amountParsed.value }),
        ...(duration !== undefined && { duration: normalizeOptionalString(duration) }),
        ...(status !== undefined && { status: normalizedStatus }),
      },
    });

    res.json({ success: true, data: project });
  } catch (err) {
    if (isNotFoundPrismaError(err)) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid ID' });
    await prisma.funded_projects.delete({ where: { id } });
    res.json({ success: true, message: 'Project deleted successfully' });
  } catch (err) {
    if (isNotFoundPrismaError(err)) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }
    next(err);
  }
};

module.exports = { getAll, getStats, getOne, create, update, remove, getDistinctBranches };
