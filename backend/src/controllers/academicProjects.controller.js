const prisma = require('../lib/prisma');

// New project-level fields (stored on each student row; read from the first/representative row)
const RICH_FIELDS = [
  'abstract', 'keywords', 'github_url', 'demo_url', 'runbook', 'pdf_url',
  'tech_stack', 'problem_statement', 'project_type',
  'runbook_type', 'willing_to_mentor', 'demo_file_url',
  'validation_status', 'validated_by_roll', 'validated_by_name',
  'validated_year', 'validation_notes', 'validated_at', 'validated_by_user_id',
  'validation_audit', 'created_at', 'updated_at',
  'guide_email', 'project_source', 'demo_type',
];

/** Copy recognised rich fields from request body into the Prisma data object. */
function applyRichFields(body, data) {
  const map = {
    abstract: 'abstract',
    keywords: 'keywords',
    github_url: 'github_url',
    demo_url: 'demo_url',
    runbook: 'runbook',
    pdf_url: 'pdf_url',
    tech_stack: 'tech_stack',
    problem_statement: 'problem_statement',
    project_type: 'project_type',
    runbook_type: 'runbook_type',
    demo_file_url: 'demo_file_url',
    guide_email: 'guide_email',
    project_source: 'project_source',
    demo_type: 'demo_type',
  };
  for (const [bodyKey, dbKey] of Object.entries(map)) {
    if (body[bodyKey] !== undefined) data[dbKey] = body[bodyKey];
  }
  // Boolean coercion for willing_to_mentor
  if (body.willing_to_mentor !== undefined) {
    data.willing_to_mentor = body.willing_to_mentor === true || body.willing_to_mentor === 'true';
  }
}



function groupRows(rows) {
  const map = new Map();
  for (const row of rows) {
    const key = [
      row.Academic_Year ?? '',
      row.Branch ?? '',
      String(row.Batch_No ?? ''),
      row.Project_Title ?? '',
      row.Guide_Name ?? '',
    ].join('||');

    if (!map.has(key)) {
      // Build the project entry from the first (representative) row
      const entry = {
        id: row.id,
        batchKey: key,
        academicYear: row.Academic_Year,
        branch: row.Branch,
        batchNo: row.Batch_No,
        projectTitle: row.Project_Title,
        guideName: row.Guide_Name,
        projectDomain: row.Project_Domain,
        btech: row.Btech,
        guideEmail: row.guide_email ?? null,
        projectSource: row.project_source ?? 'Major Project',
        students: [],
      };
      for (const f of RICH_FIELDS) entry[f] = row[f] ?? null;
      map.set(key, entry);
    }
    map.get(key).students.push({
      id: row.id,
      rollNo: row.Roll_No,
      studentName: row.Student_Name,
      section: row.Section,
      personalEmail: row.personal_email ?? null,
      phone: row.phone ?? null,
    });
  }
  return Array.from(map.values());
}

/**
 * GET /api/v1/academic-projects
 * Query params: year, branch, domain, guide, search
 * Returns grouped projects list
 */
const getProjects = async (req, res, next) => {
  try {
    const { year, branch, domain, guide, search, validationStatus, projectType } = req.query;

    const where = {};
    if (year) where.Academic_Year = { equals: year, mode: 'insensitive' };
    if (branch) where.Branch = { equals: branch, mode: 'insensitive' };
    if (domain) where.Project_Domain = { contains: domain, mode: 'insensitive' };
    if (guide) where.Guide_Name = { contains: guide, mode: 'insensitive' };
    if (validationStatus) where.validation_status = { equals: validationStatus, mode: 'insensitive' };
    if (projectType) where.project_type = { equals: projectType, mode: 'insensitive' };
    if (search) {
      where.OR = [
        { Project_Title: { contains: search, mode: 'insensitive' } },
        { Student_Name: { contains: search, mode: 'insensitive' } },
        { Guide_Name: { contains: search, mode: 'insensitive' } },
        { Roll_No: { contains: search, mode: 'insensitive' } },
        { abstract: { contains: search, mode: 'insensitive' } },
        { problem_statement: { contains: search, mode: 'insensitive' } },
      ];
    }

    const rows = await prisma.academic_project.findMany({
      where,
      orderBy: [
        { Academic_Year: 'desc' },
        { Branch: 'asc' },
        { Batch_No: 'asc' },
        { id: 'asc' },
      ],
    });

    const projects = groupRows(rows);

    res.json({ success: true, data: projects, total: projects.length });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/academic-projects/stats
 * Returns summary stats
 */
const getStats = async (req, res, next) => {
  try {
    const rows = await prisma.academic_project.findMany();
    const projects = groupRows(rows);
    const totalStudents = rows.length;
    const totalProjects = projects.length;
    // Count unique guide names case-insensitively (trim whitespace)
    const guideNamesNormalized = new Set(
      rows.map((r) => r.Guide_Name?.trim().toLowerCase()).filter(Boolean)
    );
    const avgStudents = totalProjects > 0 ? (totalStudents / totalProjects).toFixed(1) : '0';

    const domainDist = {};
    const branchDist = {};
    const yearDist = {};
    for (const p of projects) {
      if (p.projectDomain) domainDist[p.projectDomain] = (domainDist[p.projectDomain] || 0) + 1;
      if (p.branch) branchDist[p.branch] = (branchDist[p.branch] || 0) + 1;
      if (p.academicYear) yearDist[p.academicYear] = (yearDist[p.academicYear] || 0) + 1;
    }

    res.json({
      success: true,
      data: {
        totalProjects,
        totalStudents,
        totalGuides: guideNamesNormalized.size,
        avgStudentsPerProject: Number(avgStudents),
        domainDistribution: Object.entries(domainDist).map(([name, count]) => ({ name, count })),
        branchDistribution: Object.entries(branchDist).map(([name, count]) => ({ name, count })),
        yearDistribution: Object.entries(yearDist).map(([name, count]) => ({ name, count })).sort((a, b) => b.name.localeCompare(a.name)),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/academic-projects/batch/:batchId
 * Returns project info + students for a given batch key (URL-encoded)
 */
const getProjectByBatch = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    const parts = decodeURIComponent(batchId).split('||');
    if (parts.length < 5) {
      return res.status(400).json({ success: false, message: 'Invalid batch ID' });
    }
    const [academicYear, branch, batchNo, projectTitle, guideName] = parts;
    const batchNoInt = batchNo ? parseInt(batchNo, 10) : undefined;

    const rows = await prisma.academic_project.findMany({
      where: {
        Academic_Year: { equals: academicYear, mode: 'insensitive' },
        Branch: { equals: branch, mode: 'insensitive' },
        Batch_No: batchNoInt !== undefined && !isNaN(batchNoInt) ? batchNoInt : undefined,
        Project_Title: { equals: projectTitle, mode: 'insensitive' },
        Guide_Name: { equals: guideName, mode: 'insensitive' },
      },
    });

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const [project] = groupRows(rows);
    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
};

function getProjectGroupWhereFromRow(row) {
  const where = {
    Academic_Year: row.Academic_Year,
    Branch: row.Branch,
    Project_Title: row.Project_Title,
    Guide_Name: row.Guide_Name,
  };

  if (row.Batch_No !== null && row.Batch_No !== undefined) {
    where.Batch_No = row.Batch_No;
  }

  return where;
}

/**
 * GET /api/v1/academic-projects/:id
 * Returns grouped project info + students for a numeric row ID.
 */
const getProjectById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid project ID' });
    }

    const row = await prisma.academic_project.findUnique({ where: { id } });
    if (!row) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const rows = await prisma.academic_project.findMany({
      where: getProjectGroupWhereFromRow(row),
      orderBy: { id: 'asc' },
    });

    const [project] = groupRows(rows);
    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/academic-projects/student/:rollNo
 * Returns student info + their project
 */
const getStudentByRollNo = async (req, res, next) => {
  try {
    const { rollNo } = req.params;
    const rows = await prisma.academic_project.findMany({
      where: { Roll_No: { equals: rollNo, mode: 'insensitive' } },
    });
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    const row = rows[0];

    // Get all team members in the same project
    const teamRows = await prisma.academic_project.findMany({
      where: {
        Academic_Year: row.Academic_Year,
        Branch: row.Branch,
        Batch_No: row.Batch_No,
        Project_Title: row.Project_Title,
        Guide_Name: row.Guide_Name,
      },
    });

    res.json({
      success: true,
      data: {
        student: {
          id: row.id,
          rollNo: row.Roll_No,
          studentName: row.Student_Name,
          branch: row.Branch,
          section: row.Section,
          btech: row.Btech,
        },
        project: {
          academicYear: row.Academic_Year,
          branch: row.Branch,
          batchNo: row.Batch_No,
          projectTitle: row.Project_Title,
          guideName: row.Guide_Name,
          projectDomain: row.Project_Domain,
        },
        teamMembers: teamRows.map((r) => ({
          id: r.id,
          rollNo: r.Roll_No,
          studentName: r.Student_Name,
          section: r.Section,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/academic-projects/guide/:guideName
 * Returns guide stats + list of projects
 */
const getGuide = async (req, res, next) => {
  try {
    const { guideName } = req.params;
    const rows = await prisma.academic_project.findMany({
      where: { Guide_Name: { contains: decodeURIComponent(guideName), mode: 'insensitive' } },
    });
    const projects = groupRows(rows);
    res.json({
      success: true,
      data: {
        guideName: decodeURIComponent(guideName),
        totalProjects: projects.length,
        totalStudents: rows.length,
        projects,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/v1/academic-projects/batch/:batchId
 * Update project-level fields for all rows sharing the same batch key.
 * Body: { projectTitle, guideName, projectDomain, academicYear, branch }
 */
const updateProjectByBatch = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    const parts = decodeURIComponent(batchId).split('||');
    if (parts.length < 5) {
      return res.status(400).json({ success: false, message: 'Invalid batch ID' });
    }
    const [academicYear, branch, batchNo, projectTitle, guideName] = parts;
    const batchNoInt = batchNo ? parseInt(batchNo, 10) : undefined;

    const { projectTitle: newTitle, guideName: newGuide, projectDomain: newDomain,
            academicYear: newYear, branch: newBranch } = req.body;

    const updateData = {};
    if (newTitle !== undefined) updateData.Project_Title = newTitle;
    if (newGuide !== undefined) updateData.Guide_Name = newGuide;
    if (newDomain !== undefined) updateData.Project_Domain = newDomain;
    if (newYear !== undefined) updateData.Academic_Year = newYear;
    if (newBranch !== undefined) updateData.Branch = newBranch;
    applyRichFields(req.body, updateData);
    updateData.updated_at = new Date();

    if (Object.keys(updateData).length <= 1) {
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    const where = {
      Academic_Year: { equals: academicYear, mode: 'insensitive' },
      Branch: { equals: branch, mode: 'insensitive' },
      Project_Title: { equals: projectTitle, mode: 'insensitive' },
      Guide_Name: { equals: guideName, mode: 'insensitive' },
    };
    if (batchNoInt !== undefined && !isNaN(batchNoInt)) {
      where.Batch_No = batchNoInt;
    }

    const { count } = await prisma.academic_project.updateMany({ where, data: updateData });
    if (count === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    res.json({ success: true, message: `Updated ${count} row(s)` });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/v1/academic-projects/:id
 * Update project-level fields for all rows in the project identified by a numeric row ID.
 */
const updateProjectById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid project ID' });
    }

    const row = await prisma.academic_project.findUnique({ where: { id } });
    if (!row) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    // Faculty can only update projects where their email matches guide_email
    if (req.user?.role === 'faculty') {
      const guideEmail = row.guide_email?.toLowerCase();
      const userEmail = req.user.email?.toLowerCase();
      if (guideEmail && guideEmail !== userEmail) {
        return res.status(403).json({
          success: false,
          message: 'Only the assigned guide can update this project',
        });
      }
    }

    const { projectTitle: newTitle, guideName: newGuide, projectDomain: newDomain,
            academicYear: newYear, branch: newBranch } = req.body;

    const updateData = {};
    if (newTitle !== undefined) updateData.Project_Title = newTitle;
    if (newGuide !== undefined) updateData.Guide_Name = newGuide;
    if (newDomain !== undefined) updateData.Project_Domain = newDomain;
    if (newYear !== undefined) updateData.Academic_Year = newYear;
    if (newBranch !== undefined) updateData.Branch = newBranch;
    applyRichFields(req.body, updateData);
    updateData.updated_at = new Date();

    if (Object.keys(updateData).length <= 1) {
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    const { count } = await prisma.academic_project.updateMany({
      where: getProjectGroupWhereFromRow(row),
      data: updateData,
    });

    if (count === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    res.json({ success: true, message: `Updated ${count} row(s)` });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/v1/academic-projects/batch/:batchId
 * Delete all rows sharing the same batch key.
 */
const deleteProjectByBatch = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    const parts = decodeURIComponent(batchId).split('||');
    if (parts.length < 5) {
      return res.status(400).json({ success: false, message: 'Invalid batch ID' });
    }
    const [academicYear, branch, batchNo, projectTitle, guideName] = parts;
    const batchNoInt = batchNo ? parseInt(batchNo, 10) : undefined;

    const where = {
      Academic_Year: { equals: academicYear, mode: 'insensitive' },
      Branch: { equals: branch, mode: 'insensitive' },
      Project_Title: { equals: projectTitle, mode: 'insensitive' },
      Guide_Name: { equals: guideName, mode: 'insensitive' },
    };
    if (batchNoInt !== undefined && !isNaN(batchNoInt)) {
      where.Batch_No = batchNoInt;
    }

    const { count } = await prisma.academic_project.deleteMany({ where });
    if (count === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    res.json({ success: true, message: `Deleted ${count} row(s)` });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/v1/academic-projects/:id
 * Delete all rows in the project identified by a numeric row ID.
 */
const deleteProjectById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid project ID' });
    }

    const row = await prisma.academic_project.findUnique({ where: { id } });
    if (!row) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const { count } = await prisma.academic_project.deleteMany({
      where: getProjectGroupWhereFromRow(row),
    });

    if (count === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    res.json({ success: true, message: `Deleted ${count} row(s)` });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/academic-projects
 * Create one or more student rows for a new academic project.
 * Accepts:
 *   projectTitle, guideName, projectDomain, academicYear, branch, btech, batchNo (optional)
 *   students: [{ rollNo, studentName, section }]
 */
const createProject = async (req, res, next) => {
  try {
    const {
      projectTitle,
      guideName,
      projectDomain,
      academicYear,
      branch,
      btech,
      batchNo,
      students = [],
    } = req.body;

    if (!projectTitle) {
      return res.status(400).json({ success: false, message: 'projectTitle is required' });
    }

    // Parse and validate batchNo
    let batchNoInt = null;
    if (batchNo !== undefined && batchNo !== null && batchNo !== '') {
      batchNoInt = parseInt(batchNo, 10);
      if (isNaN(batchNoInt)) {
        return res.status(400).json({ success: false, message: 'batchNo must be a valid integer' });
      }
    }

    // Build a row for each student (or a single row if no students provided)
    const rows = students.length > 0 ? students : [{ rollNo: null, studentName: null, section: null }];

    // Collect any rich project-level fields from body
    const richData = {};
    applyRichFields(req.body, richData);
    richData.created_at = new Date();
    richData.updated_at = new Date();

    const created = await Promise.all(
      rows.map((s) =>
        prisma.academic_project.create({
          data: {
            Project_Title: projectTitle,
            Guide_Name: guideName || null,
            Project_Domain: projectDomain || null,
            Academic_Year: academicYear || null,
            Branch: branch || null,
            Btech: btech || null,
            Batch_No: batchNoInt,
            Roll_No: s.rollNo || null,
            Student_Name: s.studentName || null,
            Section: s.section || null,
            personal_email: s.personalEmail || null,
            phone: s.phone || null,
            ...richData,
          },
        })
      )
    );

    res.status(201).json({ success: true, message: 'Academic project created', data: created });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/academic-projects/:id/validate
 * Record reproducibility validation result on all rows of the project group.
 * Body: { validationStatus, validationNotes, validatedYear }
 * validationStatus: 'Not Attempted' | 'Runnable' | 'Partially Runnable' | 'Not Runnable'
 * Requires: admin or faculty role.
 */
const validateProject = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid project ID' });
    }

    const VALID_STATUSES = ['Not Attempted', 'Runnable', 'Partially Runnable', 'Not Runnable'];
    const { validationStatus, validationNotes, validatedYear } = req.body;

    if (!validationStatus || !VALID_STATUSES.includes(validationStatus)) {
      return res.status(400).json({
        success: false,
        message: `validationStatus must be one of: ${VALID_STATUSES.join(', ')}`,
      });
    }

    const row = await prisma.academic_project.findUnique({ where: { id } });
    if (!row) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (req.user?.role === 'faculty') {
      // Faculty can only validate projects where they are the guide
      const guideEmail = row.guide_email?.toLowerCase();
      const userEmail = req.user.email?.toLowerCase();
      if (guideEmail && guideEmail !== userEmail) {
        return res.status(403).json({
          success: false,
          message: 'Only the assigned guide can record validation for this project',
        });
      }
    }

    // Read existing audit log from the representative row
    const existingAudit = Array.isArray(row.validation_audit) ? row.validation_audit : [];
    const auditEntry = {
      status: validationStatus,
      notes: validationNotes || null,
      year: validatedYear || null,
      by_user_id: req.user?.id || null,
      by_name: req.user?.name || req.user?.email || null,
      at: new Date().toISOString(),
    };

    const updateData = {
      validation_status: validationStatus,
      validation_notes: validationNotes || null,
      validated_year: validatedYear ? parseInt(validatedYear, 10) : null,
      validated_at: new Date(),
      validated_by_user_id: req.user?.id || null,
      validated_by_name: req.user?.name || req.user?.email || null,
      validation_audit: [...existingAudit, auditEntry],
      updated_at: new Date(),
    };

    const { count } = await prisma.academic_project.updateMany({
      where: getProjectGroupWhereFromRow(row),
      data: updateData,
    });

    res.json({ success: true, message: `Validation recorded on ${count} row(s)`, data: auditEntry });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/academic-projects/student/:id
 * Update student-specific fields on a single row (admin or faculty).
 */
const updateStudent = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid student row ID' });
    }
    const { rollNo, studentName, section, personalEmail, phone } = req.body;
    const updateData = { updated_at: new Date() };
    if (rollNo !== undefined) updateData.Roll_No = rollNo || null;
    if (studentName !== undefined) updateData.Student_Name = studentName || null;
    if (section !== undefined) updateData.Section = section || null;
    if (personalEmail !== undefined) updateData.personal_email = personalEmail || null;
    if (phone !== undefined) updateData.phone = phone || null;

    await prisma.academic_project.update({ where: { id }, data: updateData });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/v1/academic-projects/student/:id
 * Delete a single student row. Refuses if it's the last row in the project.
 */
const deleteStudent = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid student row ID' });
    }
    const row = await prisma.academic_project.findUnique({ where: { id } });
    if (!row) return res.status(404).json({ success: false, message: 'Student row not found' });

    const sibling_count = await prisma.academic_project.count({
      where: getProjectGroupWhereFromRow(row),
    });
    if (sibling_count <= 1) {
      return res.status(400).json({
        success: false,
        message: 'Cannot remove the last student. Delete the entire project instead.',
      });
    }
    await prisma.academic_project.delete({ where: { id } });
    res.json({ success: true, message: 'Student removed' });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/academic-projects/:id/add-student
 * Add a new student row to an existing project (copies all project-level fields from the given row ID).
 */
const addStudent = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid project row ID' });
    }
    const sourceRow = await prisma.academic_project.findUnique({ where: { id } });
    if (!sourceRow) return res.status(404).json({ success: false, message: 'Project not found' });

    const { rollNo, studentName, section, personalEmail, phone } = req.body;

    const newRow = await prisma.academic_project.create({
      data: {
        Project_Title: sourceRow.Project_Title,
        Guide_Name: sourceRow.Guide_Name,
        Project_Domain: sourceRow.Project_Domain,
        Academic_Year: sourceRow.Academic_Year,
        Branch: sourceRow.Branch,
        Btech: sourceRow.Btech,
        Batch_No: sourceRow.Batch_No,
        abstract: sourceRow.abstract,
        keywords: sourceRow.keywords,
        github_url: sourceRow.github_url,
        demo_url: sourceRow.demo_url,
        demo_file_url: sourceRow.demo_file_url,
        demo_type: sourceRow.demo_type,
        runbook: sourceRow.runbook,
        runbook_type: sourceRow.runbook_type,
        pdf_url: sourceRow.pdf_url,
        tech_stack: sourceRow.tech_stack,
        problem_statement: sourceRow.problem_statement,
        project_type: sourceRow.project_type,
        project_source: sourceRow.project_source,
        guide_email: sourceRow.guide_email,
        willing_to_mentor: sourceRow.willing_to_mentor,
        validation_status: sourceRow.validation_status,
        validated_by_name: sourceRow.validated_by_name,
        validated_year: sourceRow.validated_year,
        validation_notes: sourceRow.validation_notes,
        validated_at: sourceRow.validated_at,
        validated_by_user_id: sourceRow.validated_by_user_id,
        validation_audit: sourceRow.validation_audit,
        Roll_No: rollNo || null,
        Student_Name: studentName || null,
        Section: section || null,
        personal_email: personalEmail || null,
        phone: phone || null,
        created_at: new Date(),
        updated_at: new Date(),
      },
    });
    res.status(201).json({ success: true, data: { id: newRow.id } });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProjects,
  getStats,
  getProjectByBatch,
  getProjectById,
  getStudentByRollNo,
  getGuide,
  updateProjectByBatch,
  updateProjectById,
  deleteProjectByBatch,
  deleteProjectById,
  createProject,
  validateProject,
  updateStudent,
  deleteStudent,
  addStudent,
};

