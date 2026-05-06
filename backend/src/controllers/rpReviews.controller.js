'use strict';
const prisma = require('../lib/prisma');
const { isProjectPI } = require('./rp.controller');
const { sendMail, parseEnvEmails, isEmailEnabled } = require('../services/email.service');

function parseId(val) {
  const n = parseInt(val, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ── List reviews for a project ───────────────────────────────────────────────
const listReviews = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    const role = req.user?.role;
    if (!role || role === 'public' || role === 'student') {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const reviews = await prisma.rp_reviews.findMany({
      where: { project_id: projectId },
      orderBy: { review_date: 'asc' },
      include: {
        action_items: {
          orderBy: { created_at: 'asc' },
        },
      },
    });
    res.json({ success: true, data: reviews });
  } catch (err) { next(err); }
};

// ── Get single review ────────────────────────────────────────────────────────
const getReview = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const reviewId  = parseId(req.params.reviewId);
    if (!projectId || !reviewId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    const review = await prisma.rp_reviews.findUnique({
      where: { id: reviewId },
      include: { action_items: { orderBy: { due_date: 'asc' } } },
    });
    if (!review || review.project_id !== projectId) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    res.json({ success: true, data: review });
  } catch (err) { next(err); }
};

// ── Update review (fill in outcomes, meeting notes) ──────────────────────────
// Admin or PI can update. Accounts can read.
const updateReview = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const reviewId  = parseId(req.params.reviewId);
    if (!projectId || !reviewId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    const role = req.user?.role;
    if (role === 'accounts') return res.status(403).json({ success: false, message: 'Accounts role is read-only for reviews' });
    if (role !== 'admin') {
      const isPI = await isProjectPI(req.user.id, projectId);
      if (!isPI) return res.status(403).json({ success: false, message: 'Only admin or the PI can update reviews' });
    }

    const {
      review_date, scheduled_date, actual_date, quarter, year,
      agenda, outcome, attendees, meeting_minutes, document_url,
      progress_summary, challenges, next_steps, reviewed_by, status,
    } = req.body;

    const data = { updated_at: new Date() };
    if (scheduled_date  !== undefined) data.scheduled_date  = scheduled_date  ? new Date(scheduled_date)  : null;
    if (actual_date     !== undefined) data.actual_date     = actual_date     ? new Date(actual_date)     : null;
    // review_date maps to actual_date (when review happened)
    if (review_date     !== undefined && actual_date === undefined) data.actual_date = review_date ? new Date(review_date) : null;
    if (quarter         !== undefined) data.review_quarter  = quarter;
    if (year            !== undefined) data.review_year     = parseInt(year);
    if (agenda          !== undefined) data.agenda          = agenda || null;
    // outcome / progress_summary are synonyms
    if (outcome         !== undefined) data.progress_summary = outcome || null;
    if (progress_summary !== undefined) data.progress_summary = progress_summary || null;
    if (challenges      !== undefined) data.challenges      = challenges || null;
    if (next_steps      !== undefined) data.next_steps      = next_steps || null;
    if (reviewed_by     !== undefined) data.reviewed_by     = reviewed_by || null;
    if (attendees       !== undefined) data.attendees       = attendees || null;
    if (meeting_minutes !== undefined) data.meeting_minutes = meeting_minutes || null;
    if (document_url    !== undefined) data.document_url    = document_url || null;
    if (status          !== undefined) data.status          = status;

    const review = await prisma.rp_reviews.update({ where: { id: reviewId }, data });
    res.json({ success: true, data: review });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Review not found' });
    next(err);
  }
};

// ── Admin: cancel a review with reason ──────────────────────────────────────
const cancelReview = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const reviewId  = parseId(req.params.reviewId);
    if (!projectId || !reviewId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only admin can cancel reviews' });
    }
    const { reason } = req.body;
    if (!reason?.trim()) return res.status(400).json({ success: false, message: 'Cancellation reason is required' });
    const review = await prisma.rp_reviews.update({
      where: { id: reviewId },
      data: { status: 'cancelled', cancellation_reason: reason.trim(), updated_at: new Date() },
    });
    res.json({ success: true, data: review });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Review not found' });
    next(err);
  }
};

// ── Generate review slots for a new year (admin only) ────────────────────────
const generateYearSlots = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, message: 'Invalid project ID' });
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only admin can generate review slots' });
    }
    const year = parseInt(req.body.year) || new Date().getFullYear();
    const quarters = [
      { q: 'Q1', month: 2,  day: 28 },
      { q: 'Q2', month: 5,  day: 30 },
      { q: 'Q3', month: 8,  day: 30 },
      { q: 'Q4', month: 11, day: 31 },
    ];
    const result = await prisma.rp_reviews.createMany({
      data: quarters.map(({ q, month, day }) => ({
        project_id: projectId, review_quarter: q, review_year: year,
        due_date: new Date(year, month, day), status: 'scheduled',
      })),
      skipDuplicates: true,
    });
    // Return the actual records that now exist for this year
    const created = await prisma.rp_reviews.findMany({
      where: { project_id: projectId, review_year: year },
      orderBy: { review_quarter: 'asc' },
    });
    res.status(201).json({ success: true, data: created, skipped: 4 - result.count });
  } catch (err) { next(err); }
};

// ═══════════════════════════════════════════════════════════════════════════════
// ACTION ITEMS
// ═══════════════════════════════════════════════════════════════════════════════
const listActionItems = async (req, res, next) => {
  try {
    const reviewId = parseId(req.params.reviewId);
    if (!reviewId) return res.status(400).json({ success: false, message: 'Invalid review ID' });
    const items = await prisma.rp_review_action_items.findMany({
      where: { review_id: reviewId },
      orderBy: [{ status: 'asc' }, { due_date: 'asc' }],
    });
    res.json({ success: true, data: items });
  } catch (err) { next(err); }
};

const createActionItem = async (req, res, next) => {
  try {
    const projectId = parseId(req.params.id);
    const reviewId  = parseId(req.params.reviewId);
    if (!projectId || !reviewId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    const role = req.user?.role;
    if (role !== 'admin') {
      const isPI = await isProjectPI(req.user.id, projectId);
      if (!isPI) return res.status(403).json({ success: false, message: 'Only admin or PI can add action items' });
    }
    const { description, assigned_to, due_date } = req.body;
    if (!description?.trim()) return res.status(400).json({ success: false, message: 'Description is required' });
    const item = await prisma.rp_review_action_items.create({
      data: {
        review_id:   reviewId,
        project_id:  projectId,
        description: description.trim(),
        assigned_to: assigned_to || null,
        due_date:    due_date ? new Date(due_date) : null,
        status:      'open',
        created_by:  req.user.id,
      },
    });
    res.status(201).json({ success: true, data: item });
  } catch (err) { next(err); }
};

const updateActionItem = async (req, res, next) => {
  try {
    const projectId  = parseId(req.params.id);
    const reviewId   = parseId(req.params.reviewId);
    const actionId   = parseId(req.params.actionId);
    if (!projectId || !reviewId || !actionId) return res.status(400).json({ success: false, message: 'Invalid ID' });
    const role = req.user?.role;
    if (role !== 'admin') {
      const isPI = await isProjectPI(req.user.id, projectId);
      if (!isPI) return res.status(403).json({ success: false, message: 'Only admin or PI can update action items' });
    }
    const { description, assigned_to, due_date, status, resolution_notes } = req.body;
    const data = { updated_at: new Date() };
    if (description      !== undefined) data.description      = description.trim();
    if (assigned_to      !== undefined) data.assigned_to      = assigned_to || null;
    if (due_date         !== undefined) data.due_date         = due_date ? new Date(due_date) : null;
    if (status           !== undefined) data.status           = status;
    if (resolution_notes !== undefined) data.resolution_notes = resolution_notes || null;
    if (status === 'resolved' && !data.resolved_at) { data.resolved_at = new Date(); data.resolved_date = new Date(); }
    const item = await prisma.rp_review_action_items.update({ where: { id: actionId }, data });
    res.json({ success: true, data: item });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, message: 'Action item not found' });
    next(err);
  }
};

module.exports = {
  listReviews, getReview, updateReview, cancelReview, generateYearSlots,
  listActionItems, createActionItem, updateActionItem,
};
