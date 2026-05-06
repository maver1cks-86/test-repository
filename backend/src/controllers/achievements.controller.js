const prisma = require('../lib/prisma');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function normalizeAchievementId(id) {
  const raw = String(id ?? '').trim();
  if (!raw) return raw;

  const match = raw.match(/^(?:ACH)?0*(\d+)$/i);
  if (!match) return raw;

  return `ACH${match[1].padStart(4, '0')}`;
}

async function findAchievementByRouteId(id, include = INCLUDE_ALL) {
  const raw = String(id ?? '').trim();
  const normalized = normalizeAchievementId(raw);

  const where = raw && raw !== normalized
    ? { OR: [{ achievement_id: raw }, { achievement_id: normalized }] }
    : { achievement_id: normalized || raw };

  return prisma.achievements.findFirst({ where, include });
}

/**
 * Build a Prisma WHERE clause from query params.
 */
function buildWhere({ search, department, record_type, category, academic_year, from_year, to_year }) {
  const conditions = [];

  if (search && search.trim()) {
    const s = search.trim();
    conditions.push({
      OR: [
        { achievement_title: { contains: s, mode: 'insensitive' } },
        { person: { person_name: { contains: s, mode: 'insensitive' } } },
        { awarding_org_event: { contains: s, mode: 'insensitive' } },
      ],
    });
  }

  if (department) conditions.push({ department: { dept_code: department } });
  if (record_type) conditions.push({ person: { record_type: record_type } });
  if (category) conditions.push({ category: { category_name: category } });

  // Support exact academic_year OR from_year/to_year range
  if (academic_year) {
    conditions.push({ academic_year: academic_year });
  } else {
    if (from_year) conditions.push({ academic_year: { gte: from_year } });
    if (to_year) conditions.push({ academic_year: { lte: to_year } });
  }

  return conditions.length > 0 ? { AND: conditions } : {};
}

const INCLUDE_ALL = { person: true, department: true, category: true };

// ─── GET /api/v1/achievements ─────────────────────────────────────────────────

const getAllAchievements = async (req, res, next) => {
  try {
    const {
      search,
      department,
      record_type,
      category,
      academic_year,
      from_year,
      to_year,
      page = 1,
      limit = 20,
    } = req.query;

    const take = Math.min(Math.max(1, parseInt(limit, 10) || 20), 100);
    const skip = (Math.max(1, parseInt(page, 10) || 1) - 1) * take;
    const where = buildWhere({ search, department, record_type, category, academic_year, from_year, to_year });

    const [total, data] = await Promise.all([
      prisma.achievements.count({ where }),
      prisma.achievements.findMany({
        where,
        include: INCLUDE_ALL,
        skip,
        take,
        orderBy: { academic_year: 'desc' },
      }),
    ]);

    res.json({
      success: true,
      data,
      total,
      page: parseInt(page, 10) || 1,
      totalPages: Math.ceil(total / take),
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/v1/achievements/stats ──────────────────────────────────────────

const getStats = async (req, res, next) => {
  try {
    const [
      total,
      faculty,
      student,
      deptCount,
      byCategory,
      byDepartment,
    ] = await Promise.all([
      prisma.achievements.count(),
      prisma.achievements.count({ where: { person: { record_type: 'Faculty' } } }),
      prisma.achievements.count({ where: { person: { record_type: 'Student' } } }),
      prisma.achievements.findMany({
        where: { dept_id: { not: null } },
        select: { dept_id: true },
        distinct: ['dept_id'],
      }).then((rows) => rows.length),
      prisma.achievements.groupBy({
        by: ['category_id'],
        _count: { achievement_id: true },
        orderBy: { _count: { achievement_id: 'desc' } },
        take: 5,
        where: { category_id: { not: null } },
      }),
      prisma.achievements.groupBy({
        by: ['dept_id'],
        _count: { achievement_id: true },
        orderBy: { _count: { achievement_id: 'desc' } },
        where: { dept_id: { not: null } },
      }),
    ]);

    // Resolve category names
    const categoryIds = byCategory.map((r) => r.category_id).filter(Boolean);
    const categories = categoryIds.length
      ? await prisma.achievement_categories.findMany({
          where: { category_id: { in: categoryIds } },
        })
      : [];
    const catMap = Object.fromEntries(categories.map((c) => [c.category_id, c.category_name]));

    // Resolve department codes
    const deptIds = byDepartment.map((r) => r.dept_id).filter(Boolean);
    const departments = deptIds.length
      ? await prisma.departments.findMany({
          where: { dept_id: { in: deptIds } },
        })
      : [];
    const deptMap = Object.fromEntries(departments.map((d) => [d.dept_id, d.dept_code]));

    // Latest academic year count
    const latestYear = await prisma.achievements.findFirst({
      select: { academic_year: true },
      where: { academic_year: { not: null } },
      orderBy: { academic_year: 'desc' },
    });
    const thisYear = latestYear?.academic_year
      ? await prisma.achievements.count({ where: { academic_year: latestYear.academic_year } })
      : 0;

    res.json({
      success: true,
      data: {
        total,
        faculty,
        student,
        departments: deptCount,
        thisYear,
        latestYear: latestYear?.academic_year ?? null,
        byCategory: byCategory.map((r) => ({
          category_name: catMap[r.category_id] ?? 'Unknown',
          count: r._count.achievement_id,
        })),
        byDepartment: byDepartment.map((r) => ({
          dept_code: deptMap[r.dept_id] ?? 'Unknown',
          count: r._count.achievement_id,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/v1/achievements/filters ────────────────────────────────────────

const getFilters = async (req, res, next) => {
  try {
    const [departments, categories, yearsRaw] = await Promise.all([
      prisma.departments.findMany({ orderBy: { dept_code: 'asc' } }),
      prisma.achievement_categories.findMany({ orderBy: { category_name: 'asc' } }),
      prisma.achievements.findMany({
        select: { academic_year: true },
        where: { academic_year: { not: null } },
        distinct: ['academic_year'],
        orderBy: { academic_year: 'desc' },
      }),
    ]);

    res.json({
      success: true,
      data: {
        departments: departments.map((d) => ({ dept_id: d.dept_id, dept_code: d.dept_code, dept_name: d.dept_name })),
        categories: categories.map((c) => ({ category_id: c.category_id, category_name: c.category_name })),
        academic_years: yearsRaw.map((r) => r.academic_year).filter(Boolean),
        record_types: ['Faculty', 'Student', 'Alumni'],
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/v1/achievements/export ─────────────────────────────────────────

const exportAchievements = async (req, res, next) => {
  try {
    const { search, department, record_type, category, academic_year, from_year, to_year } = req.query;
    const where = buildWhere({ search, department, record_type, category, academic_year, from_year, to_year });

    const data = await prisma.achievements.findMany({
      where,
      include: INCLUDE_ALL,
      orderBy: { academic_year: 'desc' },
    });

    const headers = [
      'achievement_id', 'person_name', 'record_type', 'dept_code',
      'category_name', 'achievement_type', 'academic_year',
      'achievement_title', 'competition_event', 'awarding_org_event',
      'date_period', 'prize_award', 'research_topic', 'guide_coguide', 'notes',
    ];

    const escape = (v) => {
      if (v == null) return '';
      const s = String(v).replace(/"/g, '""');
      return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s}"` : s;
    };

    const rows = data.map((a) => [
      a.achievement_id,
      a.person?.person_name ?? '',
      a.person?.record_type ?? '',
      a.department?.dept_code ?? '',
      a.category?.category_name ?? '',
      a.achievement_type ?? '',
      a.academic_year ?? '',
      a.achievement_title,
      a.competition_event ?? '',
      a.awarding_org_event ?? '',
      a.date_period ?? '',
      a.prize_award ?? '',
      a.research_topic ?? '',
      a.guide_coguide ?? '',
      a.notes ?? '',
    ].map(escape).join(','));

    const csv = [headers.join(','), ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="achievements.csv"');
    res.send(csv);
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/v1/achievements/:id ────────────────────────────────────────────

const getAchievementById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const record = await findAchievementByRouteId(id, INCLUDE_ALL);

    if (!record) {
      return res.status(404).json({ success: false, error: 'Achievement not found' });
    }

    res.json({ success: true, data: record });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/v1/achievements ────────────────────────────────────────────────

const createAchievement = async (req, res, next) => {
  try {
    const {
      achievement_id,
      achievement_title,
      person_id,
      dept_id,
      category_id,
      achievement_type,
      academic_year,
      competition_event,
      awarding_org_event,
      date_period,
      prize_award,
      research_topic,
      guide_coguide,
      notes,
      source_file,
    } = req.body;

    if (!achievement_title) {
      return res.status(400).json({ success: false, error: 'achievement_title is required' });
    }

    // Auto-generate achievement_id if not provided
    let ach_id = achievement_id;
    if (!ach_id) {
      const count = await prisma.achievements.count();
      ach_id = `ACH${String(count + 1).padStart(4, '0')}`;
    }

    const record = await prisma.achievements.create({
      data: {
        achievement_id: ach_id,
        achievement_title,
        person_id: person_id ? parseInt(person_id, 10) : null,
        dept_id: dept_id ? parseInt(dept_id, 10) : null,
        category_id: category_id ? parseInt(category_id, 10) : null,
        achievement_type: achievement_type || null,
        academic_year: academic_year || null,
        competition_event: competition_event || null,
        awarding_org_event: awarding_org_event || null,
        date_period: date_period || null,
        prize_award: prize_award || null,
        research_topic: research_topic || null,
        guide_coguide: guide_coguide || null,
        notes: notes || null,
        source_file: source_file || null,
      },
      include: INCLUDE_ALL,
    });

    res.status(201).json({ success: true, data: record });
  } catch (error) {
    next(error);
  }
};

// ─── PUT /api/v1/achievements/:id ────────────────────────────────────────────

const updateAchievement = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existing = await findAchievementByRouteId(id, undefined);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Achievement not found' });
    }

    const {
      achievement_title,
      person_id,
      dept_id,
      category_id,
      achievement_type,
      academic_year,
      competition_event,
      awarding_org_event,
      date_period,
      prize_award,
      research_topic,
      guide_coguide,
      notes,
      source_file,
    } = req.body;

    const record = await prisma.achievements.update({
      where: { achievement_id: existing.achievement_id },
      data: {
        ...(achievement_title !== undefined && { achievement_title }),
        ...(person_id !== undefined && { person_id: person_id ? parseInt(person_id, 10) : null }),
        ...(dept_id !== undefined && { dept_id: dept_id ? parseInt(dept_id, 10) : null }),
        ...(category_id !== undefined && { category_id: category_id ? parseInt(category_id, 10) : null }),
        ...(achievement_type !== undefined && { achievement_type }),
        ...(academic_year !== undefined && { academic_year }),
        ...(competition_event !== undefined && { competition_event }),
        ...(awarding_org_event !== undefined && { awarding_org_event }),
        ...(date_period !== undefined && { date_period }),
        ...(prize_award !== undefined && { prize_award }),
        ...(research_topic !== undefined && { research_topic }),
        ...(guide_coguide !== undefined && { guide_coguide }),
        ...(notes !== undefined && { notes }),
        ...(source_file !== undefined && { source_file }),
      },
      include: INCLUDE_ALL,
    });

    res.json({ success: true, data: record });
  } catch (error) {
    next(error);
  }
};

// ─── DELETE /api/v1/achievements/:id ─────────────────────────────────────────

const deleteAchievement = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existing = await findAchievementByRouteId(id, undefined);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Achievement not found' });
    }

    await prisma.achievements.delete({ where: { achievement_id: existing.achievement_id } });
    res.json({ success: true, message: 'Achievement deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/v1/persons (for person search in modal) ────────────────────────

const getPersons = async (req, res, next) => {
  try {
    const { search } = req.query;
    const where = search
      ? { person_name: { contains: search.trim(), mode: 'insensitive' } }
      : {};

    const persons = await prisma.persons.findMany({
      where,
      include: { department: true },
      orderBy: { person_name: 'asc' },
      take: 50,
    });

    res.json({ success: true, data: persons });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/v1/persons/:id ──────────────────────────────────────────────────

const getPersonById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, error: 'Invalid person id' });
    }

    const person = await prisma.persons.findUnique({
      where: { person_id: id },
      include: { department: true },
    });

    if (!person) {
      return res.status(404).json({ success: false, error: 'Person not found' });
    }

    // Fetch their achievements
    const achievements = await prisma.achievements.findMany({
      where: { person_id: id },
      include: { category: true, department: true },
      orderBy: { academic_year: 'desc' },
    });

    res.json({ success: true, data: { ...person, achievements } });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllAchievements,
  getStats,
  getFilters,
  exportAchievements,
  getAchievementById,
  createAchievement,
  updateAchievement,
  deleteAchievement,
  getPersons,
  getPersonById,
};
