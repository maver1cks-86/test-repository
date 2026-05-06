const prisma = require('../lib/prisma');

/**
 * GET /api/v1/ipr
 * Returns list of IPR records with optional filters:
 *   branch, academic_year, status, search (title / inventors)
 *   page, limit
 */
const getAllIPR = async (req, res, next) => {
  try {
    const {
      branch,
      academic_year,
      status,
      search,
      page = 1,
      limit = 10,
    } = req.query;

    const take = Math.min(Math.max(1, parseInt(limit) || 10), 100);
    const skip = (Math.max(1, parseInt(page) || 1) - 1) * take;

    const where = {};

    if (branch) where.branch = { equals: branch, mode: 'insensitive' };
    if (academic_year) where.academic_year = { equals: academic_year, mode: 'insensitive' };
    if (status) {
      // Map display status values to DB patterns using contains for compound status strings
      const s = status.toLowerCase();
      let statusConditions;
      if (s === 'granted' || s === 'approved') {
        statusConditions = [
          { status: { contains: 'grant', mode: 'insensitive' } },
          { status: { equals: 'Approved', mode: 'insensitive' } },
        ];
      } else if (s === 'published') {
        statusConditions = [
          { status: { contains: 'publish', mode: 'insensitive' } },
          { status: { contains: 'hearing', mode: 'insensitive' } },
        ];
      } else if (s === 'rejected') {
        statusConditions = [
          { status: { contains: 'reject', mode: 'insensitive' } },
        ];
      } else if (s === 'filed' || s === 'pending' || s === 'in review') {
        statusConditions = [
          { status: { contains: 'file', mode: 'insensitive' } },
          { status: { contains: 'review', mode: 'insensitive' } },
          { status: { contains: 'await', mode: 'insensitive' } },
          { status: { contains: 'examin', mode: 'insensitive' } },
        ];
      } else {
        statusConditions = [{ status: { contains: status, mode: 'insensitive' } }];
      }

      if (search) {
        const s2 = search.trim().replace(/\./g, '').replace(/\s+/g, ' ').trim();
        // Combine: record must match status AND match search
        where.AND = [
          { OR: statusConditions },
          {
            OR: [
              { title_of_invention: { contains: s2, mode: 'insensitive' } },
              { inventors: { contains: s2, mode: 'insensitive' } },
              { ipr_file_number: { contains: s2, mode: 'insensitive' } },
              { patent_number: { contains: s2, mode: 'insensitive' } },
              { branch: { contains: s2, mode: 'insensitive' } },
              { academic_year: { contains: s2, mode: 'insensitive' } },
            ],
          },
        ];
      } else {
        where.OR = statusConditions;
      }
    } else if (search) {
      const s = search.trim().replace(/\./g, '').replace(/\s+/g, ' ').trim();
      where.OR = [
        { title_of_invention: { contains: s, mode: 'insensitive' } },
        { inventors: { contains: s, mode: 'insensitive' } },
        { ipr_file_number: { contains: s, mode: 'insensitive' } },
        { patent_number: { contains: s, mode: 'insensitive' } },
        { branch: { contains: s, mode: 'insensitive' } },
        { academic_year: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [total, records] = await Promise.all([
      prisma.ipr_details.count({ where }),
      prisma.ipr_details.findMany({
        where,
        orderBy: [
          { created_at: 'desc' },
        ],
        skip,
        take,
      }),
    ]);

    res.json({
      success: true,
      data: records,
      pagination: {
        total,
        page: parseInt(page) || 1,
        limit: take,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/ipr/stats
 * Returns aggregate statistics about IPR records.
 * Groups status values dynamically to handle any DB value casing.
 */
const getIPRStats = async (req, res, next) => {
  try {
    const [total, statusGroups] = await Promise.all([
      prisma.ipr_details.count(),
      prisma.ipr_details.groupBy({
        by: ['status'],
        _count: { status: true },
      }),
    ]);

    // Map any status value to a canonical bucket using lower-case substring checks
    let filed = 0, published = 0, granted = 0, rejected = 0;
    for (const group of statusGroups) {
      const s = (group.status || '').toLowerCase().trim();
      const count = group._count.status;
      if (s.includes('grant') || s === 'approved') {
        granted += count;
      } else if (s.includes('reject')) {
        rejected += count;
      } else if (s.includes('publish') || s.includes('hear')) {
        published += count;
      } else if (
        s.includes('file') || s.includes('review') || s.includes('pending') ||
        s.includes('await') || s.includes('examin')
      ) {
        filed += count;
      }
    }

    res.json({
      success: true,
      data: { total, filed, published, granted, rejected },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/ipr/:id
 * Returns details of a specific IPR record.
 */
const getIPRById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: 'Invalid ID' });
    }

    const record = await prisma.ipr_details.findUnique({ where: { id } });

    if (!record) {
      return res.status(404).json({ success: false, message: 'IPR record not found' });
    }

    res.json({ success: true, data: record });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/ipr
 * Create a new IPR entry.
 */
const createIPR = async (req, res, next) => {
  try {
    const {
      branch,
      academic_year,
      inventors,
      title_of_invention,
      ipr_file_number,
      filing_date,
      publication_date,
      patent_number,
      status,
    } = req.body;

    if (!title_of_invention) {
      return res.status(400).json({ success: false, message: 'title_of_invention is required' });
    }

    const record = await prisma.ipr_details.create({
      data: {
        branch: branch || null,
        academic_year: academic_year || null,
        inventors: inventors || null,
        title_of_invention,
        ipr_file_number: ipr_file_number || null,
        filing_date: filing_date || null,
        publication_date: publication_date || null,
        patent_number: patent_number || null,
        status: status || null,
      },
    });

    res.status(201).json({
      success: true,
      message: 'IPR created successfully',
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/ipr/:id
 * Update an existing IPR entry.
 */
const updateIPR = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: 'Invalid ID' });
    }

    const {
      branch,
      academic_year,
      inventors,
      title_of_invention,
      ipr_file_number,
      filing_date,
      publication_date,
      patent_number,
      status,
    } = req.body;

    // Check existence
    const existing = await prisma.ipr_details.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'IPR record not found' });
    }

    const record = await prisma.ipr_details.update({
      where: { id },
      data: {
        ...(branch !== undefined && { branch }),
        ...(academic_year !== undefined && { academic_year }),
        ...(inventors !== undefined && { inventors }),
        ...(title_of_invention !== undefined && { title_of_invention }),
        ...(ipr_file_number !== undefined && { ipr_file_number }),
        ...(filing_date !== undefined && { filing_date }),
        ...(publication_date !== undefined && { publication_date }),
        ...(patent_number !== undefined && { patent_number }),
        ...(status !== undefined && { status }),
      },
    });

    res.json({
      success: true,
      message: 'IPR updated successfully',
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/ipr/:id
 * Delete an IPR entry.
 */
const deleteIPR = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: 'Invalid ID' });
    }

    const existing = await prisma.ipr_details.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'IPR record not found' });
    }

    await prisma.ipr_details.delete({ where: { id } });

    res.json({ success: true, message: 'IPR deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllIPR,
  getIPRStats,
  getIPRById,
  createIPR,
  updateIPR,
  deleteIPR,
};
