'use strict';
const prisma = require('../lib/prisma');
const { isProjectPI } = require('./rp.controller');

function parseId(val) {
  const n = parseInt(val, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ── Shared access check ──────────────────────────────────────────────────────
async function requireProjectAccess(req, res, projectId) {
  const role = req.user?.role;
  if (role === 'admin' || role === 'accounts') return true;
  if (role === 'faculty') {
    const isPI = await isProjectPI(req.user.id, projectId);
    if (isPI) return true;
  }
  res.status(403).json({ success: false, message: 'Access denied' });
  return false;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MEMBERS
// ═══════════════════════════════════════════════════════════════════════════════
const listMembers = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const role = req.user?.role;
    const members = await prisma.rp_members.findMany({
      where: { project_id: projectId },
      orderBy: [{ is_current: 'desc' }, { from_date: 'asc' }],
    });
    // Hide contact info from faculty viewing other projects
    const data = (role === 'admin' || role === 'accounts')
      ? members
      : members.map(({ email, phone, ...m }) => m);
    res.json({ success: true, data });
  } catch (err) { next(err); }
};

const addMember = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;

    const { name, designation, email, phone, role: memberRole, faculty_id,
            is_current, from_date, to_date } = req.body;
    if (!name?.trim()) return res.status(400).json({ success: false, message: 'Member name is required' });
    if (!memberRole?.trim()) return res.status(400).json({ success: false, message: 'Member role is required' });

    const member = await prisma.rp_members.create({
      data: {
        project_id:  projectId,
        faculty_id:  faculty_id ? parseInt(faculty_id) : null,
        name:        name.trim(),
        designation: designation || null,
        email:       email || null,
        phone:       phone || null,
        role:        memberRole.trim(),
        is_current:  is_current !== undefined ? Boolean(is_current) : true,
        from_date:   from_date ? new Date(from_date) : null,
        to_date:     to_date   ? new Date(to_date)   : null,
        created_by:  req.user.id,
      },
    });
    res.status(201).json({ success: true, data: member });
  } catch (err) { next(err); }
};

const updateMember = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const memberId  = parseId(req.params.memberId);
    if (!projectId || !memberId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;

    const { name, designation, email, phone, role: memberRole,
            is_current, from_date, to_date } = req.body;
    const data = { updated_at: new Date() };
    if (name        !== undefined) data.name        = name.trim();
    if (designation !== undefined) data.designation = designation || null;
    if (email       !== undefined) data.email       = email || null;
    if (phone       !== undefined) data.phone       = phone || null;
    if (memberRole  !== undefined) data.role        = memberRole.trim();
    if (is_current  !== undefined) data.is_current  = Boolean(is_current);
    if (from_date   !== undefined) data.from_date   = from_date ? new Date(from_date) : null;
    if (to_date     !== undefined) data.to_date     = to_date   ? new Date(to_date)   : null;

    const m = await prisma.rp_members.update({ where: { id: memberId }, data });
    res.json({ success: true, data: m });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Member not found' });
    next(err);
  }
};

const removeMember = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const memberId  = parseId(req.params.memberId);
    if (!projectId || !memberId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    await prisma.rp_members.delete({ where: { id: memberId } });
    res.json({ success: true, message: 'Member removed' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Member not found' });
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// PURCHASE ORDERS
// ═══════════════════════════════════════════════════════════════════════════════
const listPOs = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const role = req.user?.role;
    if (!['admin', 'accounts', 'faculty'].includes(role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const pos = await prisma.rp_purchase_orders.findMany({
      where: { project_id: projectId },
      orderBy: [{ order_date: 'desc' }, { created_at: 'desc' }],
    });
    res.json({ success: true, data: pos });
  } catch (err) { next(err); }
};

const createPO = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const role = req.user?.role;
    if (!['admin', 'faculty'].includes(role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (role === 'faculty') {
      const isPI = await isProjectPI(req.user.id, projectId);
      if (!isPI) return res.status(403).json({ success: false, message: 'Only the PI can add purchase orders' });
    }

    const { vendor_name, item_description, quantity, amount, budget_head,
            order_date, received_date, status, invoice_url, notes } = req.body;
    if (!item_description?.trim()) {
      return res.status(400).json({ success: false, message: 'Item description is required' });
    }

    const po = await prisma.rp_purchase_orders.create({
      data: {
        project_id:       projectId,
        vendor_name:      vendor_name || null,
        item_description: item_description.trim(),
        quantity:         quantity || null,
        amount:           amount ? parseFloat(amount) : null,
        budget_head:      budget_head || null,
        order_date:       order_date    ? new Date(order_date)    : null,
        received_date:    received_date ? new Date(received_date) : null,
        status:           status || 'raised',
        invoice_url:      invoice_url || null,
        notes:            notes || null,
        created_by:       req.user.id,
      },
    });
    res.status(201).json({ success: true, data: po });
  } catch (err) { next(err); }
};

const updatePO = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const poId      = parseId(req.params.poId);
    if (!projectId || !poId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    const role = req.user?.role;
    if (!['admin', 'faculty'].includes(role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (role === 'faculty') {
      const isPI = await isProjectPI(req.user.id, projectId);
      if (!isPI) return res.status(403).json({ success: false, message: 'Only the PI can edit purchase orders' });
    }

    const { vendor_name, item_description, quantity, amount, budget_head,
            order_date, received_date, status, invoice_url, notes } = req.body;
    const data = { updated_at: new Date() };
    if (vendor_name      !== undefined) data.vendor_name      = vendor_name || null;
    if (item_description !== undefined) data.item_description = item_description.trim();
    if (quantity         !== undefined) data.quantity         = quantity || null;
    if (amount           !== undefined) data.amount           = amount ? parseFloat(amount) : null;
    if (budget_head      !== undefined) data.budget_head      = budget_head || null;
    if (order_date       !== undefined) data.order_date       = order_date    ? new Date(order_date)    : null;
    if (received_date    !== undefined) data.received_date    = received_date ? new Date(received_date) : null;
    if (status           !== undefined) data.status           = status;
    if (invoice_url      !== undefined) data.invoice_url      = invoice_url || null;
    if (notes            !== undefined) data.notes            = notes || null;

    const po = await prisma.rp_purchase_orders.update({ where: { id: poId }, data });
    res.json({ success: true, data: po });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Purchase order not found' });
    next(err);
  }
};

const deletePO = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const poId      = parseId(req.params.poId);
    if (!projectId || !poId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only admin can delete purchase orders' });
    }
    await prisma.rp_purchase_orders.delete({ where: { id: poId } });
    res.json({ success: true, message: 'Purchase order deleted' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Purchase order not found' });
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// STATEMENTS
// ═══════════════════════════════════════════════════════════════════════════════
const listStatements = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!['admin', 'accounts', 'faculty'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const stmts = await prisma.rp_statements.findMany({
      where: { project_id: projectId },
      orderBy: [{ period_from: 'desc' }, { created_at: 'desc' }],
    });
    res.json({ success: true, data: stmts });
  } catch (err) { next(err); }
};

const createStatement = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const role = req.user?.role;
    if (!['admin', 'faculty'].includes(role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (role === 'faculty') {
      const isPI = await isProjectPI(req.user.id, projectId);
      if (!isPI) return res.status(403).json({ success: false, message: 'Only the PI can add statements' });
    }

    const VALID_TYPES = ['SoE', 'UC', 'progress_report', 'annual_report', 'final_report'];
    const { statement_type, tranche_number, period_from, period_to,
            expenditure_breakdown, total_expenditure, cumulative_expenditure,
            submitted_date, accepted_date, status, document_url, remarks } = req.body;

    if (!statement_type || !VALID_TYPES.includes(statement_type)) {
      return res.status(400).json({ success: false, message: `statement_type must be one of: ${VALID_TYPES.join(', ')}` });
    }

    const stmt = await prisma.rp_statements.create({
      data: {
        project_id:            projectId,
        statement_type,
        tranche_number:        tranche_number ? parseInt(tranche_number) : null,
        period_from:           period_from    ? new Date(period_from)    : null,
        period_to:             period_to      ? new Date(period_to)      : null,
        expenditure_breakdown: expenditure_breakdown || null,
        total_expenditure:     total_expenditure     ? parseFloat(total_expenditure)     : null,
        cumulative_expenditure: cumulative_expenditure ? parseFloat(cumulative_expenditure) : null,
        submitted_date:        submitted_date ? new Date(submitted_date) : null,
        accepted_date:         accepted_date  ? new Date(accepted_date)  : null,
        status:                status || 'draft',
        document_url:          document_url || null,
        remarks:               remarks || null,
        created_by:            req.user.id,
      },
    });
    res.status(201).json({ success: true, data: stmt });
  } catch (err) { next(err); }
};

const updateStatement = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const stmtId    = parseId(req.params.stmtId);
    if (!projectId || !stmtId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    const role = req.user?.role;
    if (!['admin', 'faculty'].includes(role)) return res.status(403).json({ success: false, message: 'Access denied' });
    if (role === 'faculty') {
      const isPI = await isProjectPI(req.user.id, projectId);
      if (!isPI) return res.status(403).json({ success: false, message: 'Only the PI can edit statements' });
    }
    const {
      tranche_number, period_from, period_to, expenditure_breakdown,
      total_expenditure, cumulative_expenditure, submitted_date, accepted_date,
      status, document_url, remarks,
    } = req.body;
    const data = { updated_at: new Date() };
    if (tranche_number        !== undefined) data.tranche_number        = tranche_number ? parseInt(tranche_number) : null;
    if (period_from           !== undefined) data.period_from           = period_from ? new Date(period_from) : null;
    if (period_to             !== undefined) data.period_to             = period_to   ? new Date(period_to)   : null;
    if (expenditure_breakdown !== undefined) data.expenditure_breakdown = expenditure_breakdown || null;
    if (total_expenditure     !== undefined) data.total_expenditure     = total_expenditure     ? parseFloat(total_expenditure)     : null;
    if (cumulative_expenditure !== undefined) data.cumulative_expenditure = cumulative_expenditure ? parseFloat(cumulative_expenditure) : null;
    if (submitted_date        !== undefined) data.submitted_date        = submitted_date ? new Date(submitted_date) : null;
    if (accepted_date         !== undefined) data.accepted_date         = accepted_date  ? new Date(accepted_date)  : null;
    if (status                !== undefined) data.status                = status;
    if (document_url          !== undefined) data.document_url          = document_url || null;
    if (remarks               !== undefined) data.remarks               = remarks || null;
    const stmt = await prisma.rp_statements.update({ where: { id: stmtId }, data });
    res.json({ success: true, data: stmt });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Statement not found' });
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// MILESTONES
// ═══════════════════════════════════════════════════════════════════════════════
const listMilestones = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const items = await prisma.rp_milestones.findMany({
      where: { project_id: projectId },
      orderBy: [{ sort_order: 'asc' }, { target_date: 'asc' }],
      include: { progress_updates: { orderBy: { created_at: 'desc' }, take: 3 } },
    });
    res.json({ success: true, data: items });
  } catch (err) { next(err); }
};

const createMilestone = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    const { title, description, target_date, sort_order } = req.body;
    if (!title?.trim()) return res.status(400).json({ success: false, message: 'Title is required' });
    const item = await prisma.rp_milestones.create({
      data: {
        project_id:  projectId,
        title:       title.trim(),
        description: description || null,
        target_date: target_date ? new Date(target_date) : null,
        sort_order:  sort_order  ? parseInt(sort_order)  : 0,
        created_by:  req.user.id,
      },
    });
    res.status(201).json({ success: true, data: item });
  } catch (err) { next(err); }
};

const updateMilestone = async (req, res, next) => {
  try {
    const projectId     = parseId(req.params.id);
    const milestoneId   = parseId(req.params.milestoneId);
    if (!projectId || !milestoneId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    const { title, description, target_date, completed_date, status, sort_order } = req.body;
    const data = { updated_at: new Date() };
    if (title          !== undefined) data.title          = title.trim();
    if (description    !== undefined) data.description    = description || null;
    if (target_date    !== undefined) data.target_date    = target_date    ? new Date(target_date)    : null;
    if (completed_date !== undefined) data.completed_date = completed_date ? new Date(completed_date) : null;
    if (status         !== undefined) data.status         = status;
    if (sort_order     !== undefined) data.sort_order     = parseInt(sort_order);
    const item = await prisma.rp_milestones.update({ where: { id: milestoneId }, data });
    res.json({ success: true, data: item });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Milestone not found' });
    next(err);
  }
};

const deleteMilestone = async (req, res, next) => {
  try {
    const projectId   = parseId(req.params.id);
    const milestoneId = parseId(req.params.milestoneId);
    if (!projectId || !milestoneId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (req.user?.role !== 'admin') return res.status(403).json({ success: false, message: 'Admin only' });
    await prisma.rp_milestones.delete({ where: { id: milestoneId } });
    res.json({ success: true, message: 'Milestone deleted' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Milestone not found' });
    next(err);
  }
};

// ── Progress Updates ──────────────────────────────────────────────────────────
const listProgressUpdates = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const items = await prisma.rp_progress_updates.findMany({
      where: { project_id: projectId },
      orderBy: { created_at: 'desc' },
      include: { milestone: { select: { id: true, title: true } } },
    });
    res.json({ success: true, data: items });
  } catch (err) { next(err); }
};

const createProgressUpdate = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    const { update_text, update_type, milestone_id, attachment_url } = req.body;
    if (!update_text?.trim()) return res.status(400).json({ success: false, message: 'update_text is required' });
    const item = await prisma.rp_progress_updates.create({
      data: {
        project_id:     projectId,
        milestone_id:   milestone_id ? parseInt(milestone_id) : null,
        update_text:    update_text.trim(),
        update_type:    update_type || 'general',
        attachment_url: attachment_url || null,
        created_by:     req.user.id,
      },
    });
    res.status(201).json({ success: true, data: item });
  } catch (err) { next(err); }
};

// ═══════════════════════════════════════════════════════════════════════════════
// RESEARCH AREAS (TRL)
// ═══════════════════════════════════════════════════════════════════════════════
const listResearchAreas = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const items = await prisma.rp_research_areas.findMany({
      where: { project_id: projectId },
      orderBy: [{ is_critical: 'desc' }, { sort_order: 'asc' }],
    });
    res.json({ success: true, data: items });
  } catch (err) { next(err); }
};

const createResearchArea = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    const { title, description, trl_level, trl_note, is_critical, sort_order } = req.body;
    if (!title?.trim()) return res.status(400).json({ success: false, message: 'Title is required' });
    if (trl_level !== undefined && (trl_level < 1 || trl_level > 9)) {
      return res.status(400).json({ success: false, message: 'TRL level must be between 1 and 9' });
    }
    const item = await prisma.rp_research_areas.create({
      data: {
        project_id:  projectId,
        title:       title.trim(),
        description: description || null,
        trl_level:   trl_level   ? parseInt(trl_level)  : null,
        trl_note:    trl_note    || null,
        is_critical: is_critical !== undefined ? Boolean(is_critical) : true,
        sort_order:  sort_order  ? parseInt(sort_order) : 0,
        created_by:  req.user.id,
      },
    });
    res.status(201).json({ success: true, data: item });
  } catch (err) { next(err); }
};

const updateResearchArea = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const areaId    = parseId(req.params.areaId);
    if (!projectId || !areaId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    const { title, description, trl_level, trl_note, is_critical, sort_order } = req.body;
    if (trl_level !== undefined && trl_level !== null && (trl_level < 1 || trl_level > 9)) {
      return res.status(400).json({ success: false, message: 'TRL level must be between 1 and 9' });
    }
    const data = { updated_at: new Date() };
    if (title       !== undefined) data.title       = title.trim();
    if (description !== undefined) data.description = description || null;
    if (trl_level   !== undefined) data.trl_level   = trl_level ? parseInt(trl_level) : null;
    if (trl_note    !== undefined) data.trl_note    = trl_note || null;
    if (is_critical !== undefined) data.is_critical = Boolean(is_critical);
    if (sort_order  !== undefined) data.sort_order  = parseInt(sort_order);
    const item = await prisma.rp_research_areas.update({ where: { id: areaId }, data });
    res.json({ success: true, data: item });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Research area not found' });
    next(err);
  }
};

const deleteResearchArea = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const areaId    = parseId(req.params.areaId);
    if (!projectId || !areaId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    await prisma.rp_research_areas.delete({ where: { id: areaId } });
    res.json({ success: true, message: 'Research area deleted' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Research area not found' });
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// PROJECT LINKS (Lineage)
// ═══════════════════════════════════════════════════════════════════════════════
const listLinks = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const links = await prisma.rp_project_links.findMany({
      where: { project_id: projectId },
      include: {
        linked_project: { select: { id: true, title: true, status: true, department: true, funding_agency: true } },
      },
    });
    res.json({ success: true, data: links });
  } catch (err) { next(err); }
};

const createLink = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    const { linked_project_id, relationship, notes } = req.body;
    const linkedId = parseId(linked_project_id);
    if (!linkedId) return res.status(400).json({ success: false, message: 'linked_project_id is required' });
    if (linkedId === projectId) return res.status(400).json({ success: false, message: 'Cannot link a project to itself' });
    const link = await prisma.rp_project_links.create({
      data: {
        project_id:        projectId,
        linked_project_id: linkedId,
        relationship:      relationship || 'builds_on',
        notes:             notes || null,
        created_by:        req.user.id,
      },
      include: {
        linked_project: { select: { id: true, title: true, status: true, department: true } },
      },
    });
    res.status(201).json({ success: true, data: link });
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ success: false, message: 'This link already exists' });
    next(err);
  }
};

const deleteLink = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const linkId    = parseId(req.params.linkId);
    if (!projectId || !linkId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    await prisma.rp_project_links.delete({ where: { id: linkId } });
    res.json({ success: true, message: 'Link removed' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Link not found' });
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// LESSONS LEARNED
// Visibility: own project members + members of projects that link TO this project
// ═══════════════════════════════════════════════════════════════════════════════
async function canViewLessons(userId, userRole, projectId) {
  if (userRole === 'admin' || userRole === 'accounts') return true;
  // Direct member (PI/Co-PI/etc.)
  const member = await prisma.rp_members.findFirst({ where: { project_id: projectId, created_by: userId } });
  if (member) return true;
  // Project created_by
  const proj = await prisma.research_projects.findUnique({ where: { id: projectId }, select: { created_by: true } });
  if (proj?.created_by === userId) return true;
  // Member of a derived (linked) project
  const linkedProjs = await prisma.rp_project_links.findMany({
    where: { linked_project_id: projectId }, select: { project_id: true },
  });
  for (const { project_id } of linkedProjs) {
    const m = await prisma.rp_members.findFirst({ where: { project_id, created_by: userId } });
    if (m) return true;
    const p = await prisma.research_projects.findUnique({ where: { id: project_id }, select: { created_by: true } });
    if (p?.created_by === userId) return true;
  }
  return false;
}

const listLessons = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const allowed = await canViewLessons(req.user.id, req.user.role, projectId);
    if (!allowed) return res.status(403).json({ success: false, message: 'Access denied' });
    const { category } = req.query;
    const where = { project_id: projectId };
    if (category) where.category = category;
    const lessons = await prisma.rp_lessons_learned.findMany({
      where, orderBy: [{ severity: 'desc' }, { created_at: 'desc' }],
    });
    res.json({ success: true, data: lessons });
  } catch (err) { next(err); }
};

const createLesson = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    const VALID_CATS = ['technical', 'management', 'financial', 'communication', 'process', 'other'];
    const { category, title, description, recommendation, severity } = req.body;
    const normalizedCat = category?.toLowerCase();
    if (!normalizedCat || !VALID_CATS.includes(normalizedCat)) {
      return res.status(400).json({ success: false, message: `category must be one of: ${VALID_CATS.join(', ')}` });
    }
    if (!title?.trim())       return res.status(400).json({ success: false, message: 'Title is required' });
    if (!description?.trim()) return res.status(400).json({ success: false, message: 'Description is required' });
    const lesson = await prisma.rp_lessons_learned.create({
      data: {
        project_id:     projectId,
        category:       normalizedCat,
        title:          title.trim(),
        description:    description.trim(),
        recommendation: recommendation || null,
        severity:       ['low', 'medium', 'high'].includes(severity) ? severity : 'medium',
        created_by:     req.user.id,
      },
    });
    res.status(201).json({ success: true, data: lesson });
  } catch (err) { next(err); }
};

const updateLesson = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const lessonId  = parseId(req.params.lessonId);
    if (!projectId || !lessonId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    const { title, description, recommendation, severity } = req.body;
    const data = { updated_at: new Date() };
    if (title          !== undefined) data.title          = title.trim();
    if (description    !== undefined) data.description    = description.trim();
    if (recommendation !== undefined) data.recommendation = recommendation || null;
    if (severity       !== undefined) data.severity       = severity;
    const lesson = await prisma.rp_lessons_learned.update({ where: { id: lessonId }, data });
    res.json({ success: true, data: lesson });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Lesson not found' });
    next(err);
  }
};

const deleteLesson = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const lessonId  = parseId(req.params.lessonId);
    if (!projectId || !lessonId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!await requireProjectAccess(req, res, projectId)) return;
    await prisma.rp_lessons_learned.delete({ where: { id: lessonId } });
    res.json({ success: true, message: 'Lesson deleted' });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Lesson not found' });
    next(err);
  }
};

module.exports = {
  listMembers, addMember, updateMember, removeMember,
  listPOs, createPO, updatePO, deletePO,
  listStatements, createStatement, updateStatement,
  listMilestones, createMilestone, updateMilestone, deleteMilestone,
  listProgressUpdates, createProgressUpdate,
  listResearchAreas, createResearchArea, updateResearchArea, deleteResearchArea,
  listLinks, createLink, deleteLink,
  listLessons, createLesson, updateLesson, deleteLesson,
};
