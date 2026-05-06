'use strict';
const prisma = require('../lib/prisma');

const VALID_STATUSES = ['ongoing', 'completed', 'terminated', 'suspended', 'upcoming'];

function parseId(val) {
  const n = parseInt(val, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function stripSensitive(member) {
  // Remove confidential contact fields for non-privileged calls
  const { email, phone, ...safe } = member;
  return safe;
}

/**
 * Generates 4 quarterly review slots for the current calendar year of the project.
 * Due dates are set to the last day of each quarter.
 */
function generateReviewSlots(projectId, year) {
  const quarterEnds = [
    { q: 'Q1', month: 2,  day: 31 },
    { q: 'Q2', month: 5,  day: 30 },
    { q: 'Q3', month: 8,  day: 30 },
    { q: 'Q4', month: 11, day: 31 },
  ];
  return quarterEnds.map(({ q, month, day }) => ({
    project_id:     projectId,
    review_quarter: q,
    review_year:    year,
    due_date:       new Date(year, month, day),
    status:         'pending',
  }));
}

// ── Helper: check if logged-in user is PI of a project ──────────────────────
async function isProjectPI(userId, projectId) {
  const member = await prisma.rp_members.findFirst({
    where: { project_id: projectId, role: 'PI', created_by: userId, is_current: true },
  });
  // Also allow if the user created_by field matches project created_by
  if (member) return true;
  const project = await prisma.research_projects.findUnique({
    where: { id: projectId }, select: { created_by: true },
  });
  return project?.created_by === userId;
}

// ── GET /api/v1/rp  (list) ──────────────────────────────────────────────────
const getAll = async (req, res, next) => {
  try {
    const {
      status, department, funding_agency, search,
      audit_required,   // accounts role filter
      page = 1, limit = 12,
    } = req.query;

    const take = Math.min(Math.max(1, parseInt(limit) || 12), 100);
    const skip = (Math.max(1, parseInt(page) || 1) - 1) * take;
    const role = req.user?.role;

    const where = {};
    if (status)          where.status        = { contains: status,          mode: 'insensitive' };
    if (department)      where.department    = { contains: department,      mode: 'insensitive' };
    if (funding_agency)  where.funding_agency= { contains: funding_agency,  mode: 'insensitive' };
    if (search) {
      const s = search.trim();
      where.OR = [
        { title:             { contains: s, mode: 'insensitive' } },
        { funding_agency:    { contains: s, mode: 'insensitive' } },
        { department:        { contains: s, mode: 'insensitive' } },
        { agency_scientist:  { contains: s, mode: 'insensitive' } },
      ];
    }

    // For non-authenticated / public users, show only public-visible projects
    if (!role || role === 'public' || role === 'student') {
      where.is_public_visible = true;
    }

    // Accounts role: filter projects that have any pending audit items
    if (audit_required === 'true' && (role === 'accounts' || role === 'admin')) {
      where.OR = [
        { purchase_orders: { some: { audit_status: 'pending' } } },
        { statements:      { some: { audit_status: 'pending' } } },
        { funds_received:  { some: { audit_status: 'pending' } } },
      ];
    }

    const [total, records] = await Promise.all([
      prisma.research_projects.count({ where }),
      prisma.research_projects.findMany({
        where,
        orderBy: [{ created_at: 'desc' }],
        skip,
        take,
        select: buildSelectMap(role),
      }),
    ]);

    res.json({ success: true, data: records, meta: { page: parseInt(page) || 1, limit: take, total } });
  } catch (err) { next(err); }
};

// ── GET /api/v1/rp/:id ──────────────────────────────────────────────────────
const getOne = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid ID' });

    const role = req.user?.role;

    const project = await prisma.research_projects.findUnique({
      where: { id },
      include: {
        members:          { orderBy: [{ is_current: 'desc' }, { from_date: 'asc' }] },
        research_areas:   { orderBy: [{ sort_order: 'asc' }] },
        milestones:       { orderBy: [{ sort_order: 'asc' }, { target_date: 'asc' }] },
        links_from: {
          include: { linked_project: { select: { id: true, title: true, status: true, department: true } } },
        },
      },
    });

    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    // Public visibility gate
    if (!role || role === 'public' || role === 'student') {
      if (!project.is_public_visible) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      return res.json({ success: true, data: publicView(project) });
    }

    // Internal roles: sanitize member contact details from public exposure
    const data = { ...project };
    if (role !== 'admin' && role !== 'accounts') {
      data.members = project.members.map(stripSensitive);
    }

    res.json({ success: true, data });
  } catch (err) { next(err); }
};

// ── POST /api/v1/rp ─────────────────────────────────────────────────────────
const create = async (req, res, next) => {
  try {
    const {
      title, department, abstract, funding_agency, agency_scientist,
      agency_scientist_email, file_number, sanction_date, sanctioned_amount_lakhs,
      funds_per_year, start_date, end_date, duration_months,
      objectives, deliverables, outcomes, status, tranches_total,
      sanction_letter_url, is_public_visible,
    } = req.body;

    if (!title?.trim()) {
      return res.status(400).json({ success: false, message: 'Title is required' });
    }
    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
    }

    const project = await prisma.research_projects.create({
      data: {
        title:                   title.trim(),
        department:              department || null,
        abstract:                abstract || null,
        funding_agency:          funding_agency || null,
        agency_scientist:        agency_scientist || null,
        agency_scientist_email:  agency_scientist_email || null,
        file_number:             file_number || null,
        sanction_date:           sanction_date ? new Date(sanction_date) : null,
        sanctioned_amount_lakhs: sanctioned_amount_lakhs ? parseFloat(sanctioned_amount_lakhs) : null,
        funds_per_year:          funds_per_year || null,
        start_date:              start_date ? new Date(start_date) : null,
        end_date:                end_date   ? new Date(end_date)   : null,
        duration_months:         duration_months ? parseInt(duration_months) : null,
        objectives:              objectives || null,
        deliverables:            deliverables || null,
        outcomes:                outcomes || null,
        status:                  status || 'ongoing',
        tranches_total:          tranches_total ? parseInt(tranches_total) : 1,
        sanction_letter_url:     sanction_letter_url || null,
        is_public_visible:       is_public_visible !== undefined ? Boolean(is_public_visible) : true,
        created_by:              req.user.id,
      },
    });

    // Auto-generate review slots for current year
    const currentYear = new Date().getFullYear();
    const slots = generateReviewSlots(project.id, currentYear);
    await prisma.rp_reviews.createMany({ data: slots, skipDuplicates: true });

    res.status(201).json({ success: true, data: project });
  } catch (err) { next(err); }
};

// ── PUT /api/v1/rp/:id ──────────────────────────────────────────────────────
const update = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid ID' });

    const role = req.user?.role;
    if (role !== 'admin') {
      const isPI = await isProjectPI(req.user.id, id);
      if (!isPI) return res.status(403).json({ success: false, message: 'Only the PI or admin can edit this project' });
    }

    const {
      title, department, abstract, funding_agency, agency_scientist,
      agency_scientist_email, file_number, sanction_date, sanctioned_amount_lakhs,
      funds_per_year, start_date, end_date, duration_months,
      objectives, deliverables, outcomes, status, tranches_total, tranches_received,
      sanction_letter_url, is_public_visible,
    } = req.body;

    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
    }

    const data = { updated_at: new Date() };
    if (title              !== undefined) data.title                   = title.trim();
    if (department         !== undefined) data.department              = department || null;
    if (abstract           !== undefined) data.abstract                = abstract || null;
    if (funding_agency     !== undefined) data.funding_agency          = funding_agency || null;
    if (agency_scientist   !== undefined) data.agency_scientist        = agency_scientist || null;
    if (agency_scientist_email !== undefined) data.agency_scientist_email = agency_scientist_email || null;
    if (file_number        !== undefined) data.file_number             = file_number || null;
    if (sanction_date      !== undefined) data.sanction_date           = sanction_date ? new Date(sanction_date) : null;
    if (sanctioned_amount_lakhs !== undefined) data.sanctioned_amount_lakhs = sanctioned_amount_lakhs ? parseFloat(sanctioned_amount_lakhs) : null;
    if (funds_per_year     !== undefined) data.funds_per_year          = funds_per_year || null;
    if (start_date         !== undefined) data.start_date              = start_date ? new Date(start_date) : null;
    if (end_date           !== undefined) data.end_date                = end_date   ? new Date(end_date)   : null;
    if (duration_months    !== undefined) data.duration_months         = duration_months ? parseInt(duration_months) : null;
    if (objectives         !== undefined) data.objectives              = objectives || null;
    if (deliverables       !== undefined) data.deliverables            = deliverables || null;
    if (outcomes           !== undefined) data.outcomes                = outcomes || null;
    if (status             !== undefined) data.status                  = status;
    if (tranches_total     !== undefined) data.tranches_total          = parseInt(tranches_total);
    if (tranches_received  !== undefined) data.tranches_received       = parseInt(tranches_received);
    if (sanction_letter_url !== undefined) data.sanction_letter_url   = sanction_letter_url || null;
    if (is_public_visible  !== undefined) data.is_public_visible       = Boolean(is_public_visible);

    const updated = await prisma.research_projects.update({ where: { id }, data });
    res.json({ success: true, data: updated });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Project not found' });
    next(err);
  }
};

// ── DELETE /api/v1/rp/:id ───────────────────────────────────────────────────
const remove = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid ID' });
    await prisma.research_projects.delete({ where: { id } });
    res.json({ success: true, message: 'Project deleted' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Project not found' });
    next(err);
  }
};

// ── GET /api/v1/rp/stats ────────────────────────────────────────────────────
const getStats = async (req, res, next) => {
  try {
    const projects = await prisma.research_projects.findMany({
      select: { status: true, sanctioned_amount_lakhs: true, department: true, funding_agency: true },
    });
    const total     = projects.length;
    const ongoing   = projects.filter(p => p.status?.toLowerCase() === 'ongoing').length;
    const completed = projects.filter(p => p.status?.toLowerCase() === 'completed').length;
    const totalFundingLakhs = projects.reduce((s, p) => s + (Number(p.sanctioned_amount_lakhs) || 0), 0);
    const totalDepartments = new Set(projects.map(p => p.department).filter(Boolean)).size;
    const uniqueAgencies = new Set(projects.map(p => p.funding_agency).filter(Boolean)).size;
    res.json({ success: true, data: { total, ongoing, completed, totalFundingLakhs, totalDepartments, uniqueAgencies } });
  } catch (err) { next(err); }
};

// ── Helpers ─────────────────────────────────────────────────────────────────
function publicView(p) {
  return {
    id: p.id,
    title: p.title,
    department: p.department,
    funding_agency: p.funding_agency,
    sanctioned_amount_lakhs: p.sanctioned_amount_lakhs,
    sanction_date: p.sanction_date,
    start_date: p.start_date,
    end_date: p.end_date,
    duration_months: p.duration_months,
    status: p.status,
    // Brief summary of objectives only
    objectives: p.objectives ? p.objectives.substring(0, 300) : null,
    research_areas: (p.research_areas || []).map(a => ({
      id: a.id, title: a.title, trl_level: a.trl_level, is_critical: a.is_critical,
    })),
  };
}

function buildSelectMap(role) {
  const base = {
    id: true, title: true, department: true, funding_agency: true,
    sanctioned_amount_lakhs: true, sanction_date: true, start_date: true,
    end_date: true, duration_months: true, status: true, is_public_visible: true,
    created_at: true,
  };
  if (!role || role === 'public' || role === 'student') return base;
  // Internal: add financial + operational fields
  return {
    ...base,
    abstract: true, agency_scientist: true, agency_scientist_email: true,
    file_number: true, funds_per_year: true, objectives: true,
    deliverables: true, outcomes: true, tranches_total: true,
    tranches_received: true, sanction_letter_url: true, updated_at: true, created_by: true,
  };
}

module.exports = { getAll, getOne, create, update, remove, getStats, isProjectPI, generateReviewSlots };
