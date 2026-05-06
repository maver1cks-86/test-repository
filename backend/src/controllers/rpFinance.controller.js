'use strict';
const prisma = require('../lib/prisma');
const { isProjectPI } = require('./rp.controller');

function parseId(val) {
  const n = parseInt(val, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function logAudit({ projectId, entityType, entityId, action, detail, userId }) {
  return prisma.rp_audit_log.create({
    data: {
      project_id:   projectId,
      entity_type:  entityType,
      entity_id:    entityId,
      action,
      notes:        detail || action,   // notes is NOT NULL in DB
      audited_by:   userId,
    },
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// FUNDS RECEIVED
// Create: admin or PI; Validate: accounts only
// ═══════════════════════════════════════════════════════════════════════════════
const listFundsReceived = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const role = req.user?.role;
    if (!['admin', 'accounts', 'faculty'].includes(role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const records = await prisma.rp_funds_received.findMany({
      where: { project_id: projectId },
      orderBy: [{ received_date: 'desc' }, { created_at: 'desc' }],
      include: {
        related_statement: {
          select: { id: true, statement_type: true, tranche_number: true },
        },
      },
    });
    res.json({ success: true, data: records });
  } catch (err) { next(err); }
};

const createFundReceived = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const role = req.user?.role;
    if (!['admin', 'faculty'].includes(role)) {
      return res.status(403).json({ success: false, message: 'Only admin or PI can record funds received' });
    }
    if (role === 'faculty') {
      const isPI = await isProjectPI(req.user.id, projectId);
      if (!isPI) return res.status(403).json({ success: false, message: 'Only the PI can record funds received' });
    }

    const { amount, amount_lakhs, received_date, tranche_number, payment_reference,
            notes, related_statement_id } = req.body;

    // Accept either `amount` or `amount_lakhs` (frontend may send either)
    const resolvedAmount = amount ?? amount_lakhs;
    if (!resolvedAmount) return res.status(400).json({ success: false, message: 'Amount is required' });
    if (!received_date) return res.status(400).json({ success: false, message: 'received_date is required' });

    const amountVal = parseFloat(resolvedAmount);
    const record = await prisma.rp_funds_received.create({
      data: {
        project_id:          projectId,
        amount:              amountVal,
        amount_lakhs:        amountVal,  // keep legacy column in sync
        received_date:       new Date(received_date),
        tranche_number:      tranche_number ? parseInt(tranche_number) : 1,
        payment_reference:   payment_reference || null,
        notes:               notes || null,
        remarks:             notes || null,  // keep legacy column in sync
        related_statement_id: related_statement_id ? parseInt(related_statement_id) : null,
        audit_required:      true,
        audit_status:        'pending',
        created_by:          req.user.id,
      },
    });

    await logAudit({
      projectId, entityType: 'fund', entityId: record.id,
      action: 'created', detail: `Amount: ₹${resolvedAmount}`, userId: req.user.id,
    });

    res.status(201).json({ success: true, data: record });
  } catch (err) { next(err); }
};

// ── Accounts: validate a funds_received record ───────────────────────────────
const validateFundReceived = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const fundId    = parseId(req.params.fundId);
    if (!projectId || !fundId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!['admin', 'accounts'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'Only accounts team or admin can validate funds' });
    }
    const { validated, notes } = req.body;
    const isValid = Boolean(validated);
    const record = await prisma.rp_funds_received.update({
      where: { id: fundId },
      data: {
        audit_required:    !isValid,
        audit_status:      isValid ? 'validated' : 'flagged',
        validated_by:      req.user.id,
        validated_at:      new Date(),
        validation_notes:  notes || null,
        audited_by:        req.user.id,
        audited_at:        new Date(),
        audit_notes:       notes || null,
        updated_at:        new Date(),
      },
    });
    await logAudit({
      projectId, entityType: 'fund', entityId: fundId,
      action: isValid ? 'validated' : 'flagged',
      detail: notes || (isValid ? 'Validated' : 'Flagged'), userId: req.user.id,
    });
    res.json({ success: true, data: record });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Fund record not found' });
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// PURCHASE ORDER AUDIT  (accounts: validate / flag)
// ═══════════════════════════════════════════════════════════════════════════════
const auditPO = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const poId      = parseId(req.params.poId);
    if (!projectId || !poId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!['admin', 'accounts'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'Only accounts team or admin can audit POs' });
    }
    const { validated, notes } = req.body;
    const isValid = Boolean(validated);
    const po = await prisma.rp_purchase_orders.update({
      where: { id: poId },
      data: {
        audit_required:   !isValid,
        audit_status:     isValid ? 'validated' : 'flagged',
        validated_by:     req.user.id,
        validated_at:     new Date(),
        validation_notes: notes || null,
        audited_by:       req.user.id,
        audited_at:       new Date(),
        audit_notes:      notes || null,
        updated_at:       new Date(),
      },
    });
    await logAudit({
      projectId, entityType: 'purchase_order', entityId: poId,
      action: isValid ? 'validated' : 'flagged',
      detail: notes || (isValid ? 'Validated' : 'Flagged'), userId: req.user.id,
    });
    res.json({ success: true, data: po });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Purchase order not found' });
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// STATEMENT AUDIT  (accounts: validate / flag)
// ═══════════════════════════════════════════════════════════════════════════════
const auditStatement = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const stmtId    = parseId(req.params.stmtId);
    if (!projectId || !stmtId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (!['admin', 'accounts'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'Only accounts team or admin can audit statements' });
    }
    const { validated, notes } = req.body;
    const isValid = Boolean(validated);
    const stmt = await prisma.rp_statements.update({
      where: { id: stmtId },
      data: {
        audit_required:   !isValid,
        audit_status:     isValid ? 'validated' : 'flagged',
        validated_by:     req.user.id,
        validated_at:     new Date(),
        validation_notes: notes || null,
        audited_by:       req.user.id,
        audited_at:       new Date(),
        audit_notes:      notes || null,
        updated_at:       new Date(),
      },
    });
    await logAudit({
      projectId, entityType: 'statement', entityId: stmtId,
      action: isValid ? 'validated' : 'flagged',
      detail: notes || (isValid ? 'Validated' : 'Flagged'), userId: req.user.id,
    });
    res.json({ success: true, data: stmt });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Statement not found' });
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// AUDIT LOG (accounts + admin can read)
// ═══════════════════════════════════════════════════════════════════════════════
const getAuditLog = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!['admin', 'accounts'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const { entity_type, page = '1', limit = '50' } = req.query;
    const take = Math.min(parseInt(limit) || 50, 200);
    const skip = (parseInt(page) - 1) * take;
    const where = { project_id: projectId };
    if (entity_type) where.entity_type = entity_type;
    const [total, logs] = await Promise.all([
      prisma.rp_audit_log.count({ where }),
      prisma.rp_audit_log.findMany({
        where, orderBy: { created_at: 'desc' }, take, skip,
        include: {
          // audited_by is an Int FK - join through users table
        },
      }),
    ]);
    res.json({ success: true, data: logs, meta: { total, page: parseInt(page), limit: take } });
  } catch (err) { next(err); }
};

// ── Summary: items flagged / pending audit for a project ─────────────────────
const getAuditSummary = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (!['admin', 'accounts'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const [pendingFunds, flaggedPOs, flaggedStmts] = await Promise.all([
      prisma.rp_funds_received.count({ where: { project_id: projectId, audit_required: true } }),
      prisma.rp_purchase_orders.count({ where: { project_id: projectId, audit_required: true } }),
      prisma.rp_statements.count({ where: { project_id: projectId, audit_required: true } }),
    ]);
    res.json({
      success: true,
      data: { pending_funds: pendingFunds, flagged_purchase_orders: flaggedPOs, flagged_statements: flaggedStmts },
    });
  } catch (err) { next(err); }
};

module.exports = {
  listFundsReceived, createFundReceived, validateFundReceived,
  auditPO, auditStatement,
  getAuditLog, getAuditSummary,
};
