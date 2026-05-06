const prisma = require('../lib/prisma');
const { extractYear } = require('../lib/dateUtils');
const pool = require('../../config/db');

/**
 * Split a query into tokens and build multi-token OR conditions for Prisma.
 * Returns an OR array that matches any token in any of the given fields.
 */
function buildTokenConditions(search, fields) {
  // Split on whitespace, filter empty, deduplicate, limit to 8 tokens
  const tokens = [...new Set(search.split(/\s+/).filter(Boolean))].slice(0, 8);
  if (tokens.length === 0) return [];

  const conditions = [];
  for (const token of tokens) {
    for (const field of fields) {
      conditions.push({ [field]: { contains: token, mode: 'insensitive' } });
    }
  }
  return conditions;
}

/**
 * Score a result object by how many tokens match across a set of text values.
 * textValues[0] is treated as the primary title field (highest weight).
 * Higher score = better match.
 */
function scoreResult(textValues, tokens) {
  let score = 0;
  const title = (textValues[0] || '').toLowerCase();
  const joined = textValues.filter(Boolean).join(' ').toLowerCase();
  const phrase = tokens.join(' ').toLowerCase();

  // Exact match bonus
  if (title === phrase) {
    score += 50;
  } else if (title.startsWith(phrase)) {
    score += 20;
  } else if (title.includes(phrase)) {
    score += 20;
  } else if (joined.includes(phrase)) {
    score += 10;
  }

  let titleTokenHits = 0;
  for (const token of tokens) {
    const t = token.toLowerCase();
    // Title matches are worth much more than generic field matches
    if (title.includes(t)) {
      score += 6;
      titleTokenHits += 1;
    } else if (joined.includes(t)) {
      score += 1;
    }
  }

  // Bonus when all tokens appear in the title
  if (tokens.length > 1 && titleTokenHits === tokens.length) {
    score += 10;
  }

  return score;
}

function toNumericAchievementPathId(id) {
  const raw = String(id ?? '').trim();
  const match = raw.match(/^(?:ACH)?0*(\d+)$/i);
  return match ? match[1] : raw;
}

/**
 * Category priority boosts applied to content scores.
 * Faculty matches are surfaced first, then publications, projects, and others.
 */
const CATEGORY_BOOST = {
  Faculty: 100,
  'Journal Publication': 80,
  'Conference Publication': 80,
  'Book Chapter': 80,
  'Research Project': 75,
  'Funded Project': 72,
  'Academic Project': 70,
  IPR: 60,
  Student: 55,
  Consultancy: 50,
  Award: 50,
  Club: 45,
  'Club Event': 42,
};

/**
 * GET /api/v1/search?q=<query>&limit=<n>
 * Global search across research projects, publications, faculty, consultancy, IPR, and awards.
 * Uses tokenised multi-field matching for better recall and relevance ranking.
 */
const globalSearch = async (req, res, next) => {
  try {
    const { q, limit = 20 } = req.query;

    if (!q || !q.trim()) {
      return res.json({ success: true, data: [], total: 0 });
    }

    // Normalize: strip dots, collapse whitespace, lowercase for better recall
    const search = q.trim().replace(/\./g, '').replace(/\s+/g, ' ').trim();
    const tokens = [...new Set(search.split(/\s+/).filter(Boolean))].slice(0, 8);
    const take = Math.min(Math.max(1, Math.floor(Number(limit) || 20)), 100);
    // Fetch up to 4× the requested limit per category so scoring has enough candidates
    const perCategoryLimit = Math.max(take * 4, 40);

    // Detect person query: 2+ tokens → treat as a person name and boost faculty
    const isPersonQuery = tokens.length >= 2;
    const scoredResults = [];

    // ── 1. Academic Projects ─────────────────────────────────────────────────
    try {
      const conditions = buildTokenConditions(search, [
        'Project_Title', 'Student_Name', 'Guide_Name',
        'Branch', 'Project_Domain', 'Roll_No', 'Academic_Year',
      ]);
      const acProjects = await prisma.academic_project.findMany({
        where: { OR: conditions.length ? conditions : [{ Project_Title: { contains: search, mode: 'insensitive' } }] },
        take: perCategoryLimit,
      });
      acProjects.forEach((p) => {
        const score = scoreResult([p.Project_Title, p.Student_Name, p.Guide_Name, p.Branch], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'Academic Project',
            id: `academic-${p.id}`,
            title: p.Project_Title || '(Untitled)',
            subtitle: [p.Student_Name, p.Guide_Name, p.Academic_Year].filter(Boolean).join(' · '),
            url: `/academic-project/${p.id}`,
          },
        });
      });
    } catch (_) { /* ignore if table unavailable */ }

    // ── 2. Publications (journals) ────────────────────────────────────────────
    try {
      const conditions = buildTokenConditions(search, [
        'Title_of_the_paper', 'Name_of_authors', 'Faculty_name',
        'Name_of_the_Journal', 'keywords', 'abstract',
        'National_International', 'Indexing', 'Name_of_the_publisher',
        'DOI_of_paper',
      ]);
      const journals = await prisma.journal.findMany({
        where: { OR: conditions.length ? conditions : [{ Title_of_the_paper: { contains: search, mode: 'insensitive' } }] },
        take: perCategoryLimit,
      });
      journals.forEach((j) => {
        const score = scoreResult([j.Title_of_the_paper, j.Name_of_authors, j.Faculty_name, j.Name_of_the_Journal], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'Journal Publication',
            id: `journal-${j.S_No}`,
            title: j.Title_of_the_paper || '(Untitled)',
            subtitle: [j.Faculty_name, j.Name_of_the_Journal, extractYear(j.Date_of_Publication)]
              .filter(Boolean).join(' · '),
            url: `/publications/journal-${j.S_No}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 3. Publications (conferences) ─────────────────────────────────────────
    try {
      const conditions = buildTokenConditions(search, [
        'Title_of_the_paper', 'Name_of_authors', 'Faculty_name',
        'Name_of_the_Conference', 'keywords', 'abstract',
        'National_International', 'Indexing', 'Name_of_the_publisher',
        'DOI_of_paper',
      ]);
      const conferences = await prisma.conference.findMany({
        where: { OR: conditions.length ? conditions : [{ Title_of_the_paper: { contains: search, mode: 'insensitive' } }] },
        take: perCategoryLimit,
      });
      conferences.forEach((c) => {
        const score = scoreResult([c.Title_of_the_paper, c.Name_of_authors, c.Faculty_name, c.Name_of_the_Conference], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'Conference Publication',
            id: `conference-${c.S_No}`,
            title: c.Title_of_the_paper || '(Untitled)',
            subtitle: [c.Faculty_name, c.Name_of_the_Conference, extractYear(c.Date_of_Publication)]
              .filter(Boolean).join(' · '),
            url: `/publications/conference-${c.S_No}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 4. Publications (book chapters) ──────────────────────────────────────
    try {
      const conditions = buildTokenConditions(search, [
        'Title_of_the_paper', 'Name_of_authors', 'Faculty_name',
        'Name_of_the_Journal_Conference', 'Journal_Type',
        'National_International', 'Indexing', 'Name_of_the_publisher',
        'DOI_of_paper',
      ]);
      const bookchapters = await prisma.bookchapter.findMany({
        where: { OR: conditions.length ? conditions : [{ Title_of_the_paper: { contains: search, mode: 'insensitive' } }] },
        take: perCategoryLimit,
      });
      bookchapters.forEach((b) => {
        const score = scoreResult([b.Title_of_the_paper, b.Name_of_authors, b.Faculty_name, b.Name_of_the_Journal_Conference], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'Book Chapter',
            id: `bookchapter-${b.S_No}`,
            title: b.Title_of_the_paper || '(Untitled)',
            subtitle: [b.Faculty_name, b.Name_of_the_Journal_Conference, extractYear(b.Date_of_Publication)]
              .filter(Boolean).join(' · '),
            url: `/publications/bookchapter-${b.S_No}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 5. Faculty ────────────────────────────────────────────────────────────
    try {
      const params = [];
      const tokenConditions = tokens.map((t) => {
        params.push(`%${t}%`);
        const idx = params.length;
        return `(name ILIKE $${idx} OR department ILIKE $${idx} OR designation ILIKE $${idx} OR email ILIKE $${idx})`;
      });
      params.push(perCategoryLimit);
      const limitIdx = params.length;
      const whereClause = tokenConditions.length ? tokenConditions.join(' OR ') : '1=0';
      const facResult = await pool.query(
        `SELECT id, name, department, designation FROM faculty WHERE ${whereClause} LIMIT $${limitIdx}`,
        params
      );
      facResult.rows.forEach((f) => {
        let score = scoreResult([f.name, f.designation, f.department], tokens);
        // Boost faculty results when the query looks like a person name (2+ words)
        if (isPersonQuery) score += 40;
        scoredResults.push({
          score,
          result: {
            category: 'Faculty',
            id: f.id,
            title: f.name,
            subtitle: [f.designation, f.department].filter(Boolean).join(' · '),
            url: `/faculty/${f.id}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 6. Consultancy ────────────────────────────────────────────────────────
    try {
      const params = [];
      const tokenConditions = tokens.map((t) => {
        params.push(`%${t}%`);
        const idx = params.length;
        return `(project_title ILIKE $${idx} OR principal_investigator ILIKE $${idx} OR co_investigators ILIKE $${idx} OR department ILIKE $${idx} OR institute_level ILIKE $${idx} OR status ILIKE $${idx})`;
      });
      params.push(perCategoryLimit);
      const limitIdx = params.length;
      const whereClause = tokenConditions.length ? tokenConditions.join(' OR ') : '1=0';
      const consResult = await pool.query(
        `SELECT id, project_title, principal_investigator, department, status
         FROM ongoing_consultancy_projects WHERE ${whereClause} LIMIT $${limitIdx}`,
        params
      );
      consResult.rows.forEach((c) => {
        const score = scoreResult([c.project_title, c.principal_investigator, c.department], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'Consultancy',
            id: c.id,
            title: c.project_title,
            subtitle: [c.principal_investigator, c.department, c.status].filter(Boolean).join(' · '),
            url: `/consultancy-project/${c.id}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 7. Funded Research Projects ───────────────────────────────────────────
    try {
      const conditions = buildTokenConditions(search, [
        'title', 'principalInvestigator', 'coPrincipalInvestigator',
        'fundingAgency', 'department', 'status', 'duration',
      ]);
      const researchProjects = await prisma.researchProject.findMany({
        where: { OR: conditions.length ? conditions : [{ title: { contains: search, mode: 'insensitive' } }] },
        take: perCategoryLimit,
      });
      researchProjects.forEach((p) => {
        let score = scoreResult([p.title, p.principalInvestigator, p.coPrincipalInvestigator, p.fundingAgency, p.department], tokens);
        if (isPersonQuery) score += 20;
        scoredResults.push({
          score,
          result: {
            category: 'Research Project',
            id: p.id,
            title: p.title || '(Untitled)',
            subtitle: [p.principalInvestigator, p.fundingAgency, p.department, p.status]
              .filter(Boolean).join(' · '),
            url: `/research-project/${p.id}`,
          },
        });
      });
    } catch (_) { /* ignore if table unavailable */ }

    // ── 8. IPR ────────────────────────────────────────────────────────────────
    try {
      const conditions = buildTokenConditions(search, [
        'title_of_invention', 'inventors', 'branch',
        'academic_year', 'ipr_file_number', 'patent_number', 'status',
      ]);
      const iprRecords = await prisma.ipr_details.findMany({
        where: { OR: conditions.length ? conditions : [{ title_of_invention: { contains: search, mode: 'insensitive' } }] },
        take: perCategoryLimit,
      });
      iprRecords.forEach((r) => {
        const score = scoreResult([r.title_of_invention, r.inventors, r.branch], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'IPR',
            id: r.id,
            title: r.title_of_invention || '(Untitled)',
            subtitle: [r.inventors, r.branch, r.status].filter(Boolean).join(' · '),
            url: `/ipr/${r.id}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 9. Awards & Achievements ──────────────────────────────────────────────
    try {
      const conditions = buildTokenConditions(search, [
        'achievement_title', 'awarding_org_event', 'prize_award',
        'competition_event', 'achievement_type', 'research_topic',
        'guide_coguide', 'notes', 'academic_year',
      ]);
      const personConditions = tokens.map((t) => ({
        person: { person_name: { contains: t, mode: 'insensitive' } },
      }));
      const awards = await prisma.achievements.findMany({
        where: {
          OR: [
            ...(conditions.length ? conditions : [{ achievement_title: { contains: search, mode: 'insensitive' } }]),
            ...personConditions,
          ],
        },
        include: { person: true, department: true, category: true },
        take: perCategoryLimit,
      });
      awards.forEach((a) => {
        const score = scoreResult([
          a.achievement_title, a.awarding_org_event, a.prize_award,
          a.person?.person_name, a.category?.category_name,
        ], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'Award',
            id: a.achievement_id,
            title: a.achievement_title,
            subtitle: [
              a.person?.person_name,
              a.category?.category_name,
              a.academic_year,
              a.prize_award,
            ].filter(Boolean).join(' · '),
            url: `/awards/${toNumericAchievementPathId(a.achievement_id)}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 10. New Funded Research Projects (rp system) ──────────────────────────
    try {
      const conditions = buildTokenConditions(search, [
        'title', 'department', 'funding_agency', 'abstract', 'file_number', 'status',
      ]);
      const rpProjects = await prisma.research_projects.findMany({
        where: { OR: conditions.length ? conditions : [{ title: { contains: search, mode: 'insensitive' } }] },
        take: perCategoryLimit,
      });
      rpProjects.forEach((p) => {
        let score = scoreResult([p.title, p.funding_agency, p.department, p.abstract], tokens);
        if (isPersonQuery) score += 15;
        scoredResults.push({
          score,
          result: {
            category: 'Funded Project',
            id: p.id,
            title: p.title || '(Untitled)',
            subtitle: [p.funding_agency, p.department, p.status]
              .filter(Boolean).join(' · '),
            url: `/rp/${p.id}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 10b. Legacy Funded Projects (old table, kept for historical records) ──
    try {
      const conditions = buildTokenConditions(search, [
        'project_title', 'funding_agency', 'principal_investigator',
        'co_investigator', 'branch', 'academic_year', 'status',
      ]);
      const fundedProjects = await prisma.funded_projects.findMany({
        where: { OR: conditions.length ? conditions : [{ project_title: { contains: search, mode: 'insensitive' } }] },
        take: perCategoryLimit,
      });
      fundedProjects.forEach((p) => {
        const score = scoreResult([p.project_title, p.principal_investigator, p.funding_agency, p.branch], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'Funded Project',
            id: `legacy-${p.id}`,
            title: p.project_title || '(Untitled)',
            subtitle: [p.principal_investigator, p.funding_agency, p.academic_year, p.status]
              .filter(Boolean).join(' · '),
            url: `/research-project/${p.id}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 11. Clubs ─────────────────────────────────────────────────────────────
    // Note: No dedicated clubs page exists yet; linking to /awards (closest feature).
    try {
      const conditions = buildTokenConditions(search, ['club_name', 'description']);
      const clubs = await prisma.clubs.findMany({
        where: { OR: conditions.length ? conditions : [{ club_name: { contains: search, mode: 'insensitive' } }] },
        include: { department: true },
        take: perCategoryLimit,
      });
      clubs.forEach((c) => {
        const score = scoreResult([c.club_name, c.description, c.department?.dept_name], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'Club',
            id: c.club_id,
            title: c.club_name,
            subtitle: [c.department?.dept_name, c.founded ? `Est. ${c.founded}` : null]
              .filter(Boolean).join(' · '),
            url: `/awards`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 12. Club Events ───────────────────────────────────────────────────────
    // Note: No dedicated club-events page exists yet; linking to /awards (closest feature).
    try {
      const conditions = buildTokenConditions(search, [
        'event_name', 'topic', 'nature_of_event', 'impact', 'academic_year',
      ]);
      const clubEvents = await prisma.club_events.findMany({
        where: { OR: conditions.length ? conditions : [{ event_name: { contains: search, mode: 'insensitive' } }] },
        include: { club: true },
        take: perCategoryLimit,
      });
      clubEvents.forEach((e) => {
        const score = scoreResult([e.event_name, e.topic, e.club?.club_name, e.nature_of_event], tokens);
        scoredResults.push({
          score,
          result: {
            category: 'Club Event',
            id: e.event_id,
            title: e.event_name,
            subtitle: [e.club?.club_name, e.nature_of_event, e.academic_year]
              .filter(Boolean).join(' · '),
            url: `/awards`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // ── 13. Students / Persons ────────────────────────────────────────────────
    // Note: No dedicated student profile page exists; linking to /awards where student achievements are visible.
    try {
      const conditions = buildTokenConditions(search, [
        'person_name', 'roll_number', 'branch', 'record_type', 'year_of_study',
      ]);
      const personConditions = buildTokenConditions(search, ['person_name', 'roll_number', 'branch']);
      // Prefer name/roll/branch conditions; fall back to all-field conditions then literal fallback
      const whereConditions = personConditions.length
        ? personConditions
        : conditions.length
          ? conditions
          : [{ person_name: { contains: search, mode: 'insensitive' } }];
      const persons = await prisma.persons.findMany({
        where: { OR: whereConditions },
        include: { department: true },
        take: perCategoryLimit,
      });
      persons.forEach((p) => {
        let score = scoreResult([p.person_name, p.roll_number, p.branch], tokens);
        if (isPersonQuery) score += 30;
        const isFaculty = p.record_type === 'Faculty';
        scoredResults.push({
          score,
          result: {
            category: isFaculty ? 'Faculty' : 'Student',
            id: p.person_id,
            title: p.person_name,
            subtitle: [p.roll_number, p.branch, p.year_of_study, p.department?.dept_name]
              .filter(Boolean).join(' · '),
            url: `/persons/${p.person_id}`,
          },
        });
      });
    } catch (_) { /* ignore */ }

    // Sort all results by combined score (content relevance + category priority boost) descending
    scoredResults.sort((a, b) => {
      const totalA = a.score + (CATEGORY_BOOST[a.result.category] ?? 50);
      const totalB = b.score + (CATEGORY_BOOST[b.result.category] ?? 50);
      return totalB - totalA;
    });

    // Deduplicate by combination of category and result id, then return top `take` highest-ranked results
    const seen = new Set();
    const deduplicated = [];
    for (const item of scoredResults) {
      // Skip results with zero content score – they matched a DB condition but don't actually
      // contain the query tokens in the key fields used for scoring.
      if (item.score === 0) continue;
      const key = `${item.result.category}::${item.result.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      deduplicated.push(item);
    }

    // Return top `take` highest-scored results (respects the requested limit)
    const results = deduplicated.slice(0, take).map((item) => item.result);

    res.json({ success: true, data: results, total: results.length });
  } catch (err) {
    next(err);
  }
};

module.exports = { globalSearch };
