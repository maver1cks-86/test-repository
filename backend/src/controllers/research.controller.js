const prisma = require('../lib/prisma');
const { extractYear } = require('../lib/dateUtils');
const pool = require('../../config/db');

/**
 * Build a lowercase faculty-name → department map from the faculty table.
 * Falls back to an empty map if the faculty table is unavailable.
 */
async function buildFacultyDeptMap() {
  try {
    const result = await pool.query('SELECT name, department FROM faculty');
    const map = {};
    result.rows.forEach((r) => {
      if (r.name) map[r.name.toLowerCase().trim()] = r.department || null;
    });
    return map;
  } catch {
    return {};
  }
}

/**
 * GET /api/v1/research
 * Returns combined publications (journal, conference, bookchapter) and
 * researchProject records.
 * Query params: type (all|publication|journal|conference|bookchapter|project),
 *               search, page, limit
 */
const getResearch = async (req, res, next) => {
  try {
    const {
      type = 'all',
      search,
      page = 1,
      limit = 20,
    } = req.query;

    const items = [];

    const journalSearchWhere = search
      ? {
          OR: [
            { Title_of_the_paper: { contains: search, mode: 'insensitive' } },
            { Name_of_authors: { contains: search, mode: 'insensitive' } },
            { Faculty_name: { contains: search, mode: 'insensitive' } },
            { Name_of_the_Journal: { contains: search, mode: 'insensitive' } },
            { keywords: { contains: search, mode: 'insensitive' } },
            { abstract: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const conferenceSearchWhere = search
      ? {
          OR: [
            { Title_of_the_paper: { contains: search, mode: 'insensitive' } },
            { Name_of_authors: { contains: search, mode: 'insensitive' } },
            { Faculty_name: { contains: search, mode: 'insensitive' } },
            { Name_of_the_Conference: { contains: search, mode: 'insensitive' } },
            { keywords: { contains: search, mode: 'insensitive' } },
            { abstract: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const bookchapterSearchWhere = search
      ? {
          OR: [
            { Title_of_the_paper: { contains: search, mode: 'insensitive' } },
            { Name_of_authors: { contains: search, mode: 'insensitive' } },
            { Faculty_name: { contains: search, mode: 'insensitive' } },
            { Name_of_the_Journal_Conference: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const includePublications = type === 'all' || type === 'publication';
    const includeProjects = type === 'all' || type === 'project';

    // Pre-fetch faculty department map for publication items
    const deptMap = (includePublications || type === 'journal' || type === 'conference' || type === 'bookchapter')
      ? await buildFacultyDeptMap()
      : {};

    if (includePublications || type === 'journal') {
      const journals = await prisma.journal.findMany({ where: journalSearchWhere });
      journals.forEach((j) =>
        items.push({
          recordType: 'publication',
          id: `journal-${j.S_No}`,
          title: j.Title_of_the_paper || null,
          year: extractYear(j.Date_of_Publication),
          authors: j.Name_of_authors || null,
          journal: j.Name_of_the_Journal || null,
          publicationType: 'journal',
          indexing: j.Indexing ? [j.Indexing] : [],
          doi: j.DOI_of_paper || null,
          scope: j.National_International || null,
          facultyName: j.Faculty_name || null,
          abstract: j.abstract || null,
          keywords: j.keywords || null,
          department: deptMap[j.Faculty_name?.toLowerCase()?.trim()] ?? null,
        })
      );
    }

    if (includePublications || type === 'conference') {
      const conferences = await prisma.conference.findMany({ where: conferenceSearchWhere });
      conferences.forEach((c) =>
        items.push({
          recordType: 'publication',
          id: `conference-${c.S_No}`,
          title: c.Title_of_the_paper || null,
          year: extractYear(c.Date_of_Publication),
          authors: c.Name_of_authors || null,
          journal: c.Name_of_the_Conference || null,
          publicationType: 'conference',
          indexing: c.Indexing ? [c.Indexing] : [],
          doi: c.DOI_of_paper || null,
          scope: c.National_International || null,
          facultyName: c.Faculty_name || null,
          abstract: c.abstract || null,
          keywords: c.keywords || null,
          department: deptMap[c.Faculty_name?.toLowerCase()?.trim()] ?? null,
        })
      );
    }

    if (includePublications || type === 'bookchapter') {
      const bookchapters = await prisma.bookchapter.findMany({ where: bookchapterSearchWhere });
      bookchapters.forEach((b) =>
        items.push({
          recordType: 'publication',
          id: `bookchapter-${b.S_No}`,
          title: b.Title_of_the_paper || null,
          year: extractYear(b.Date_of_Publication),
          authors: b.Name_of_authors || null,
          journal: b.Name_of_the_Journal_Conference || null,
          publicationType: 'bookchapter',
          indexing: b.Indexing ? [b.Indexing] : [],
          doi: b.DOI_of_paper || null,
          scope: b.National_International || null,
          facultyName: b.Faculty_name || null,
          abstract: null,
          keywords: null,
          department: deptMap[b.Faculty_name?.toLowerCase()?.trim()] ?? null,
        })
      );
    }

    if (includeProjects) {
      try {
        const projSearchWhere = search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { principalInvestigator: { contains: search, mode: 'insensitive' } },
                { fundingAgency: { contains: search, mode: 'insensitive' } },
                { department: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {};

        const projects = await prisma.researchProject.findMany({ where: projSearchWhere });
        projects.forEach((p) =>
          items.push({
            recordType: 'project',
            id: p.id,
            title: p.title || null,
            year: p.startDate ? p.startDate.getFullYear() : null,
            department: p.department || null,
            agency: p.fundingAgency || null,
            pi: p.principalInvestigator || null,
            coPi: p.coPrincipalInvestigator || null,
            amount: p.sanctionedAmount != null ? Number(p.sanctionedAmount) : null,
            status: p.status ? p.status.toLowerCase() : null,
            startDate: p.startDate ? p.startDate.toISOString() : null,
            createdAt: p.createdAt ? p.createdAt.toISOString() : null,
          })
        );
      } catch (projectErr) {
        console.warn('[research] Failed to load research projects:', projectErr);
      }
    }

    // Sort by year desc
    items.sort((a, b) => {
      const ya = a.year ?? 0;
      const yb = b.year ?? 0;
      return yb - ya;
    });

    const total = items.length;
    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(1000, Math.max(1, Number(limit)));
    const paginated = items.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    res.json({
      success: true,
      data: paginated,
      meta: { page: pageNum, limit: limitNum, total },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/research/stats
 * Returns aggregate counts across journal, conference, bookchapter and
 * researchProject tables.
 */
const getResearchStats = async (req, res, next) => {
  try {
    const publicationResults = await Promise.allSettled([
      prisma.journal.count(),
      prisma.conference.count(),
      prisma.bookchapter.count(),
      prisma.journal.count({ where: { Indexing: { not: null } } }),
      prisma.conference.count({ where: { Indexing: { not: null } } }),
      prisma.bookchapter.count({ where: { Indexing: { not: null } } }),
      prisma.journal.findMany({
        where: { Faculty_name: { not: null } },
        select: { Faculty_name: true },
        distinct: ['Faculty_name'],
      }),
      prisma.conference.findMany({
        where: { Faculty_name: { not: null } },
        select: { Faculty_name: true },
        distinct: ['Faculty_name'],
      }),
      prisma.bookchapter.findMany({
        where: { Faculty_name: { not: null } },
        select: { Faculty_name: true },
        distinct: ['Faculty_name'],
      }),
    ]);

    const valueOr = (result, fallback) => (result && result.status === 'fulfilled' ? result.value : fallback);

    const jCount = valueOr(publicationResults[0], 0);
    const cCount = valueOr(publicationResults[1], 0);
    const bCount = valueOr(publicationResults[2], 0);
    const jIndexed = valueOr(publicationResults[3], 0);
    const cIndexed = valueOr(publicationResults[4], 0);
    const bIndexed = valueOr(publicationResults[5], 0);
    const journals = valueOr(publicationResults[6], []);
    const conferences = valueOr(publicationResults[7], []);
    const bookchapters = valueOr(publicationResults[8], []);

    const projectResults = await Promise.allSettled([
      prisma.researchProject.count(),
      prisma.researchProject.count({
        where: { status: { equals: 'ONGOING', mode: 'insensitive' } },
      }),
      prisma.researchProject.findMany({
        where: { department: { not: null } },
        select: { department: true },
        distinct: ['department'],
      }),
    ]);

    const totalProjects = valueOr(projectResults[0], 0);
    const activeProjects = valueOr(projectResults[1], 0);
    const projectDepartments = valueOr(projectResults[2], []);

    const departments = new Set(
      projectDepartments
        .map((project) => String(project.department || '').trim())
        .filter(Boolean)
    );

    const deptMap = await buildFacultyDeptMap();
    const publicationFaculty = [
      ...journals.map((j) => j.Faculty_name),
      ...conferences.map((c) => c.Faculty_name),
      ...bookchapters.map((b) => b.Faculty_name),
    ];
    publicationFaculty.forEach((name) => {
      const key = String(name || '').toLowerCase().trim();
      const department = key ? deptMap[key] : null;
      if (department) departments.add(String(department).trim());
    });

    res.json({
      success: true,
      data: {
        totalPublications: jCount + cCount + bCount,
        indexedPublications: jIndexed + cIndexed + bIndexed,
        totalProjects,
        activeProjects,
        departments: departments.size,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/research/:id
 * Returns a single publication or project by its ID.
 * Publication IDs use compound format: journal-N, conference-N, bookchapter-N
 */
const getResearchById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const journalMatch = id.match(/^journal-(\d+)$/);
    const conferenceMatch = id.match(/^conference-(\d+)$/);
    const bookchapterMatch = id.match(/^bookchapter-(\d+)$/);

    if (journalMatch) {
      const sno = parseInt(journalMatch[1], 10);
      const j = await prisma.journal.findUnique({ where: { S_No: sno } });
      if (!j) return res.status(404).json({ success: false, message: 'Publication not found' });
      return res.json({
        success: true,
        data: {
          id,
          recordType: 'publication',
          publicationType: 'journal',
          title: j.Title_of_the_paper || null,
          authors: j.Name_of_authors || null,
          facultyName: j.Faculty_name || null,
          journal: j.Name_of_the_Journal || null,
          scope: j.National_International || null,
          year: extractYear(j.Date_of_Publication),
          indexing: j.Indexing ? [j.Indexing] : [],
          publisher: j.Name_of_the_publisher || null,
          doi: j.DOI_of_paper || null,
          abstract: j.abstract || null,
          keywords: j.keywords || null,
        },
      });
    }

    if (conferenceMatch) {
      const sno = parseInt(conferenceMatch[1], 10);
      const c = await prisma.conference.findUnique({ where: { S_No: sno } });
      if (!c) return res.status(404).json({ success: false, message: 'Publication not found' });
      return res.json({
        success: true,
        data: {
          id,
          recordType: 'publication',
          publicationType: 'conference',
          title: c.Title_of_the_paper || null,
          authors: c.Name_of_authors || null,
          facultyName: c.Faculty_name || null,
          journal: c.Name_of_the_Conference || null,
          scope: c.National_International || null,
          year: extractYear(c.Date_of_Publication),
          indexing: c.Indexing ? [c.Indexing] : [],
          publisher: c.Name_of_the_publisher || null,
          doi: c.DOI_of_paper || null,
          abstract: c.abstract || null,
          keywords: c.keywords || null,
        },
      });
    }

    if (bookchapterMatch) {
      const sno = parseInt(bookchapterMatch[1], 10);
      const b = await prisma.bookchapter.findUnique({ where: { S_No: sno } });
      if (!b) return res.status(404).json({ success: false, message: 'Publication not found' });
      return res.json({
        success: true,
        data: {
          id,
          recordType: 'publication',
          publicationType: 'bookchapter',
          title: b.Title_of_the_paper || null,
          authors: b.Name_of_authors || null,
          facultyName: b.Faculty_name || null,
          journal: b.Name_of_the_Journal_Conference || null,
          scope: b.National_International || null,
          year: extractYear(b.Date_of_Publication),
          indexing: b.Indexing ? [b.Indexing] : [],
          publisher: b.Name_of_the_publisher || null,
          doi: b.DOI_of_paper || null,
        },
      });
    }

    return res.status(400).json({ success: false, message: 'Invalid research item ID format' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getResearch, getResearchStats, getResearchById };
