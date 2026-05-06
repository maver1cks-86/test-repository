const prisma = require('../lib/prisma');

const DB_ALLOWED_STATUSES = ['ongoing', 'completed'];
const UI_ALLOWED_STATUSES = ['ongoing', 'in progress', 'active', 'completed', 'complete'];
const FACULTY_ID_LENGTH = 6;

function createValidationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function normaliseStatusKey(value) {
  return String(value).trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

function toDatabaseStatus(value, { throwOnInvalid = true } = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const key = normaliseStatusKey(value);
  // Persist lowercase values to match the existing researchprojects status check constraint.
  const map = {
    ongoing: 'ongoing',
    active: 'ongoing',
    'in progress': 'ongoing',
    completed: 'completed',
    complete: 'completed',
  };
  const normalised = map[key];
  if (!normalised && throwOnInvalid) {
    throw createValidationError(`Invalid status. Allowed values: ${UI_ALLOWED_STATUSES.join(', ')}`);
  }
  return normalised;
}

// Helper: compute UI status from stored status field
function normaliseStatus(status) {
  if (!status) return null;
  const key = normaliseStatusKey(status);
  if (key === 'in progress' || key === 'ongoing' || key === 'active') return 'ongoing';
  if (key === 'completed' || key === 'complete') return 'completed';
  return key;
}

// Build a Prisma `where` clause from filter params
function buildWhere({ department, status, agency, year, search, minBudget }) {
  const where = {};

  if (department) {
    where.department = { contains: department, mode: 'insensitive' };
  }

  if (status) {
    const statusKey = normaliseStatusKey(status);
    if (statusKey === 'upcoming') {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { status: null },
            { NOT: { status: { in: DB_ALLOWED_STATUSES } } },
          ],
        },
      ];
    } else {
      const mapped = toDatabaseStatus(status, { throwOnInvalid: false });
      if (mapped) {
        where.status = { equals: mapped, mode: 'insensitive' };
      } else {
        where.AND = [...(where.AND || []), { id: { in: [] } }];
      }
    }
  }

  if (agency) {
    where.fundingAgency = { contains: agency, mode: 'insensitive' };
  }

  if (year) {
    const y = Number(year);
    if (!isNaN(y)) {
      const from = new Date(`${y}-01-01T00:00:00.000Z`);
      const to   = new Date(`${y}-12-31T23:59:59.999Z`);
      where.startDate = { gte: from, lte: to };
    }
  }

  if (search) {
    where.OR = [
      { title:                 { contains: search, mode: 'insensitive' } },
      { principalInvestigator: { contains: search, mode: 'insensitive' } },
      { department:            { contains: search, mode: 'insensitive' } },
      { fundingAgency:         { contains: search, mode: 'insensitive' } },
    ];
  }

  if (minBudget) {
    const mb = Number(minBudget);
    if (!isNaN(mb)) {
      where.sanctionedAmount = { gte: mb };
    }
  }

  return where;
}

const findAll = async ({
  page = 1,
  limit = 12,
  department,
  status,
  agency,
  year,
  search,
  minBudget,
  sortBy = 'createdAt',
  sortOrder = 'desc',
} = {}) => {
  const skip = (Number(page) - 1) * Number(limit);
  const where = buildWhere({ department, status, agency, year, search, minBudget });

  const allowedSortFields = ['createdAt', 'title', 'startDate', 'sanctionedAmount'];
  const orderField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
  const order = sortOrder === 'asc' ? 'asc' : 'desc';

  const [total, projects] = await Promise.all([
    prisma.researchProject.count({ where }),
    prisma.researchProject.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { [orderField]: order },
    }),
  ]);

  return {
    projects: projects.map((p) => ({ ...p, status: normaliseStatus(p.status) })),
    total,
  };
};

const findById = async (id) => {
  const project = await prisma.researchProject.findUnique({
    where: { id: Number(id) },
  });
  if (!project) return null;
  return { ...project, status: normaliseStatus(project.status) };
};

const create = async (data) => {
  const payload = { ...data };
  if (Object.prototype.hasOwnProperty.call(payload, 'status')) {
    payload.status = toDatabaseStatus(payload.status);
  }
  const project = await prisma.researchProject.create({ data: payload });
  return { ...project, status: normaliseStatus(project.status) };
};

const update = async (id, data) => {
  const payload = { ...data };
  if (Object.prototype.hasOwnProperty.call(payload, 'status')) {
    payload.status = toDatabaseStatus(payload.status);
  }
  const project = await prisma.researchProject.update({
    where: { id: Number(id) },
    data: payload,
  });
  return { ...project, status: normaliseStatus(project.status) };
};

const softDelete = async (id) => {
  await prisma.researchProject.delete({ where: { id: Number(id) } });
};

const getDashboardStats = async () => {
  const [total, projects] = await Promise.all([
    prisma.researchProject.count(),
    prisma.researchProject.findMany({
      select: {
        fundingAgency: true,
        principalInvestigator: true,
        coPrincipalInvestigator: true,
        sanctionedAmount: true,
        startDate: true,
        status: true,
        department: true,
      },
    }),
  ]);
  const ongoingCount = projects.filter((p) => normaliseStatus(p.status) === 'ongoing').length;
  const completedCount = projects.filter((p) => normaliseStatus(p.status) === 'completed').length;

  // Total funding
  const totalFunding = projects.reduce((sum, p) => {
    if (p.sanctionedAmount === null || p.sanctionedAmount === undefined) return sum;
    return sum + (parseFloat(String(p.sanctionedAmount)) || 0);
  }, 0);

  // Unique agencies
  const agencySet = new Set(projects.map((p) => p.fundingAgency).filter(Boolean));
  const uniqueAgencies = agencySet.size;

  // Invalid/non-name tokens to filter out (role labels, branch codes, empty strings)
  const INVALID_NAMES = new Set([
    'principal investigator', 'co - principal', 'co-principal', 'co principal',
    'dept', 'h&s', 'cse', 'ece', 'eee', 'me', 'it', 'ce', 'mba', 'mca',
    'na', 'n/a', '-', '--', 'nil', 'none', 'tbd',
  ]);

  const PI_DELIMITER = /[,;]+/;

  // Extract and count principal investigator names from researchProject
  // Use a normalized key (lowercase, no dots) to deduplicate name variants like "Dr. Smith" vs "Dr Smith"
  const normalizeNameKey = (n) => n.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
  // Map: normalizedKey → { count, displayName }
  const facultyMap = new Map();
  const facultyIdFromName = (name) => {
    const normalized = normalizeNameKey(name);
    let hash = 0;
    for (let i = 0; i < normalized.length; i += 1) {
      hash = ((hash * 31) + normalized.charCodeAt(i)) >>> 0;
    }
    return `FAC-${hash.toString(36).toUpperCase().padStart(FACULTY_ID_LENGTH, '0').slice(-FACULTY_ID_LENGTH)}`;
  };
  projects.forEach((p) => {
    const fields = [p.principalInvestigator].filter(Boolean);
    // Collect unique normalized keys per project to avoid double-counting the same person
    const projectKeys = new Map(); // normalizedKey → displayName
    fields.forEach((field) => {
      field.split(PI_DELIMITER)
        .map((n) => n.trim())
        .filter((n) => n && !INVALID_NAMES.has(n.toLowerCase()))
        .forEach((name) => {
          const key = normalizeNameKey(name);
          if (key && !projectKeys.has(key)) {
            projectKeys.set(key, name);
          }
        });
    });
    projectKeys.forEach((displayName, key) => {
      const existing = facultyMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        facultyMap.set(key, { count: 1, displayName });
      }
    });
  });
  const uniqueFaculty = facultyMap.size;
  const topFaculty = Array.from(facultyMap.values())
    .map(({ displayName, count }) => ({ name: displayName, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 10);
  const topFacultyWithIds = topFaculty.map((f) => ({
    id: facultyIdFromName(f.name),
    name: f.name,
    count: f.count,
  }));

  // Projects by year (from sanction_date)
  const yearMap = {};
  projects.forEach((p) => {
    if (p.startDate) {
      const y = new Date(p.startDate).getFullYear();
      yearMap[y] = (yearMap[y] || 0) + 1;
    }
  });
  const projectsByYear = Object.entries(yearMap)
    .map(([year, count]) => ({ year: Number(year), count }))
    .sort((a, b) => a.year - b.year);

  // Department chart
  const deptMap = {};
  projects.forEach((p) => {
    if (p.department) {
      deptMap[p.department] = (deptMap[p.department] || 0) + 1;
    }
  });
  const departmentChart = Object.entries(deptMap)
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count);

  // Unique departments
  const uniqueDeptSet = new Set(projects.map((p) => p.department).filter(Boolean));
  const totalDepartments = uniqueDeptSet.size;

  const upcoming = total - ongoingCount - completedCount;

  return {
    total,
    ongoing: ongoingCount,
    completed: completedCount,
    totalFunding,
    uniqueAgencies,
    uniqueFaculty,
    totalDepartments,
    topFaculty: topFacultyWithIds,
    projectsByYear,
    departmentChart,
    statusDistribution: [
      { name: 'Ongoing',   value: ongoingCount,   color: '#3B82F6' },
      { name: 'Completed', value: completedCount,  color: '#10B981' },
      { name: 'Upcoming',  value: Math.max(0, upcoming), color: '#A855F7' },
    ],
  };
};

module.exports = { findAll, findById, create, update, softDelete, getDashboardStats };
