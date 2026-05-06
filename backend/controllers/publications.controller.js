const prisma = require('../src/lib/prisma');
const { extractYear } = require('../src/lib/dateUtils');
const pool = require('../config/db');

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
 * Map a raw journal row to the standard publication shape.
 */
const mapJournal = (j, deptMap = {}) => ({
  id: `journal-${j.S_No}`,
  title: j.Title_of_the_paper || null,
  authors: j.Name_of_authors || null,
  journal_name: j.Name_of_the_Journal || null,
  publication_type: 'journal',
  year: extractYear(j.Date_of_Publication),
  indexing: j.Indexing || null,
  national_international: j.National_International || null,
  doi: j.DOI_of_paper || null,
  faculty_name: j.Faculty_name || null,
  publisher: j.Name_of_the_publisher || null,
  vol_issue_pg: j.Vol__no____Issue_no___Pg__no__ISBN_ISSN_Nnmber || null,
  abstract: j.abstract || null,
  keywords: j.keywords || null,
  department: deptMap[j.Faculty_name?.toLowerCase()?.trim()] ?? null,
});

/**
 * Map a raw conference row to the standard publication shape.
 */
const mapConference = (c, deptMap = {}) => ({
  id: `conference-${c.S_No}`,
  title: c.Title_of_the_paper || null,
  authors: c.Name_of_authors || null,
  journal_name: c.Name_of_the_Conference || null,
  publication_type: 'conference',
  year: extractYear(c.Date_of_Publication),
  indexing: c.Indexing || null,
  national_international: c.National_International || null,
  doi: c.DOI_of_paper || null,
  faculty_name: c.Faculty_name || null,
  publisher: c.Name_of_the_publisher || null,
  vol_issue_pg: c.Vol__no____Issue_no___Pg__no__ISBN_ISSN_Number || null,
  abstract: c.abstract || null,
  keywords: c.keywords || null,
  department: deptMap[c.Faculty_name?.toLowerCase()?.trim()] ?? null,
});

/**
 * Map a raw bookchapter row to the standard publication shape.
 */
const mapBookchapter = (b, deptMap = {}) => ({
  id: `bookchapter-${b.S_No}`,
  title: b.Title_of_the_paper || null,
  authors: b.Name_of_authors || null,
  journal_name: b.Name_of_the_Journal_Conference || null,
  publication_type: 'bookchapter',
year: extractYear(b.Date_of_Publication),
  indexing: b.Indexing || null,
  national_international: b.National_International || null,
  doi: b.DOI_of_paper || null,
  faculty_name: b.Faculty_name || null,
  publisher: b.Name_of_the_publisher || null,
  vol_issue_pg: b.Vol_Issue_Pg_ISBN || null,
  abstract: null,
  keywords: null,
  department: deptMap[b.Faculty_name?.toLowerCase()?.trim()] ?? null,
});

// Get all publications with filters and pagination
const getAllPublications = async (req, res, next) => {
  try {
    const {
      year,
      publication_type,
      search,
      page = 1,
      limit = 10
    } = req.query;

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(1000, Math.max(1, parseInt(limit)));

    const journalSearchWhere = search
      ? {
          OR: [
            { Title_of_the_paper: { contains: search, mode: 'insensitive' } },
            { Name_of_authors: { contains: search, mode: 'insensitive' } },
            { Faculty_name: { contains: search, mode: 'insensitive' } },
            { Name_of_the_Journal: { contains: search, mode: 'insensitive' } },
            { keywords: { contains: search, mode: 'insensitive' } },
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

    const items = [];

    const [journals, conferences, bookchapters, deptMap] = await Promise.all([
      (!publication_type || publication_type === 'journal')
        ? prisma.journal.findMany({ where: journalSearchWhere })
        : Promise.resolve([]),
      (!publication_type || publication_type === 'conference')
        ? prisma.conference.findMany({ where: conferenceSearchWhere })
        : Promise.resolve([]),
      (!publication_type || publication_type === 'bookchapter')
        ? prisma.bookchapter.findMany({ where: bookchapterSearchWhere })
        : Promise.resolve([]),
      buildFacultyDeptMap(),
    ]);

    journals.forEach((r) => items.push(mapJournal(r, deptMap)));
    conferences.forEach((r) => items.push(mapConference(r, deptMap)));
    bookchapters.forEach((r) => items.push(mapBookchapter(r, deptMap)));

    // Filter by year if specified
    const filtered = year
      ? items.filter((i) => i.year === parseInt(year))
      : items;

    // Sort by year desc
    filtered.sort((a, b) => (b.year || 0) - (a.year || 0));

    const total = filtered.length;
    const offset = (pageNum - 1) * limitNum;
    const paginated = filtered.slice(offset, offset + limitNum);

    res.json({
      success: true,
      data: paginated,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    });

  } catch (error) {
    next(error);
  }
};

// Get single publication by encoded ID (e.g. "journal-5", "conference-3", "bookchapter-2")
const getPublicationById = async (req, res, next) => {
  try {
    const rawId = req.params.id;

    // Parse type-prefixed ID
    const match = rawId.match(/^(journal|conference|bookchapter)-(\d+)$/);
    if (!match) {
      return res.status(400).json({ success: false, message: 'Invalid publication ID' });
    }

    const [, type, numStr] = match;
    const num = parseInt(numStr);

    const deptMap = await buildFacultyDeptMap();

    let pub = null;
    if (type === 'journal') {
      const row = await prisma.journal.findUnique({ where: { S_No: num } });
      if (row) pub = mapJournal(row, deptMap);
    } else if (type === 'conference') {
      const row = await prisma.conference.findUnique({ where: { S_No: num } });
      if (row) pub = mapConference(row, deptMap);
    } else {
      const row = await prisma.bookchapter.findUnique({ where: { S_No: num } });
      if (row) pub = mapBookchapter(row, deptMap);
    }

    if (!pub) {
      return res.status(404).json({ success: false, message: 'Publication not found' });
    }

    res.json({ success: true, data: pub });
  } catch (error) {
    next(error);
  }
};

// Search publications with keyword + relevance scoring (semantic-like)
const searchPublications = async (req, res, next) => {
  try {
    const { q = '' } = req.query;
    const query = q.trim();

    if (!query) {
      return res.json({ success: true, data: [], pagination: { total: 0, page: 1, limit: 0, totalPages: 0 } });
    }

    // Tokenize query for multi-word matching
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);

    // Build OR conditions for each token across all relevant fields
    const buildTokenWhere = (fieldConditions) => ({
      OR: tokens.flatMap((token) =>
        fieldConditions.map((cond) => ({
          [cond]: { contains: token, mode: 'insensitive' },
        }))
      ),
    });

    const [journals, conferences, bookchapters] = await Promise.all([
      prisma.journal.findMany({
        where: buildTokenWhere([
          'Title_of_the_paper',
          'Name_of_authors',
          'Faculty_name',
          'Name_of_the_Journal',
          'keywords',
          'abstract',
        ]),
      }),
      prisma.conference.findMany({
        where: buildTokenWhere([
          'Title_of_the_paper',
          'Name_of_authors',
          'Faculty_name',
          'Name_of_the_Conference',
          'keywords',
          'abstract',
        ]),
      }),
      prisma.bookchapter.findMany({
        where: buildTokenWhere([
          'Title_of_the_paper',
          'Name_of_authors',
          'Faculty_name',
          'Name_of_the_Journal_Conference',
        ]),
      }),
    ]);

    // Map to standard shape
    const items = [
      ...journals.map((j) => mapJournal(j)),
      ...conferences.map((c) => mapConference(c)),
      ...bookchapters.map((b) => mapBookchapter(b)),
    ];

    // Score each result for relevance: higher weight for title/keywords/abstract
    const scored = items.map((pub) => {
      let score = 0;
      tokens.forEach((token) => {
        if (pub.title?.toLowerCase().includes(token)) score += 3;
        if (pub.keywords?.toLowerCase().includes(token)) score += 3;
        if (pub.abstract?.toLowerCase().includes(token)) score += 2;
        if (pub.authors?.toLowerCase().includes(token)) score += 2;
        if (pub.journal_name?.toLowerCase().includes(token)) score += 2;
        if (pub.faculty_name?.toLowerCase().includes(token)) score += 1;
      });
      return { pub, score };
    });

    // Sort by relevance score descending, then by year descending
    scored.sort((a, b) => b.score - a.score || (b.pub.year || 0) - (a.pub.year || 0));

    const data = scored.map(({ pub }) => pub);

    res.json({
      success: true,
      data,
      pagination: { total: data.length, page: 1, limit: data.length, totalPages: 1 },
    });
  } catch (error) {
    next(error);
  }
};


// Create publication — not supported with the new data model
const createPublication = async (req, res, next) => {
  return res.status(503).json({ success: false, message: 'Direct publication creation is not supported' });
};

// Update publication — not supported with the new data model
const updatePublication = async (req, res, next) => {
  return res.status(503).json({ success: false, message: 'Direct publication update is not supported' });
};

// Delete publication — not supported with the new data model
const deletePublication = async (req, res, next) => {
  return res.status(503).json({ success: false, message: 'Direct publication deletion is not supported' });
};

module.exports = {
  getAllPublications,
  getPublicationById,
  searchPublications,
  createPublication,
  updatePublication,
  deletePublication
};
