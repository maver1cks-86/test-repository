'use strict';
const router = require('express').Router();
const { verifyToken } = require('../middleware/auth.middleware');

const rp      = require('../controllers/rp.controller');
const rpSub   = require('../controllers/rp.sub.controller');
const rpRev   = require('../controllers/rpReviews.controller');
const rpFin   = require('../controllers/rpFinance.controller');
const rpNotif = require('../controllers/rpNotifications.controller');

// ── Optional auth middleware: attaches user if token present, never throws ───
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return next(); // public request
  return verifyToken(req, res, next);
}

// ═══════════════════════════════════════════════════════════════════════════════
// NOTIFICATIONS  (user-scoped, no projectId)
// ═══════════════════════════════════════════════════════════════════════════════
router.get   ('/notifications',          verifyToken, rpNotif.listNotifications);
router.get   ('/notifications/count',    verifyToken, rpNotif.getUnreadCount);
router.patch ('/notifications/read-all', verifyToken, rpNotif.markAllRead);
router.patch ('/notifications/:notifId/read', verifyToken, rpNotif.markRead);
router.delete('/notifications/:notifId',      verifyToken, rpNotif.deleteNotification);

// ═══════════════════════════════════════════════════════════════════════════════
// RESEARCH PROJECTS  (CRUD)
// ═══════════════════════════════════════════════════════════════════════════════
router.get   ('/',    optionalAuth, rp.getAll);
router.post  ('/',    verifyToken,  rp.create);
router.get   ('/stats', verifyToken, rp.getStats);
router.get   ('/:id', optionalAuth, rp.getOne);
router.put   ('/:id', verifyToken,  rp.update);
router.delete('/:id', verifyToken,  rp.remove);

// ── Review slot generation for a new year ────────────────────────────────────
router.post('/:id/reviews/generate', verifyToken, rpRev.generateYearSlots);

// ═══════════════════════════════════════════════════════════════════════════════
// MEMBERS
// ═══════════════════════════════════════════════════════════════════════════════
router.get   ('/:id/members',              verifyToken, rpSub.listMembers);
router.post  ('/:id/members',              verifyToken, rpSub.addMember);
router.put   ('/:id/members/:memberId',    verifyToken, rpSub.updateMember);
router.delete('/:id/members/:memberId',    verifyToken, rpSub.removeMember);

// ═══════════════════════════════════════════════════════════════════════════════
// PURCHASE ORDERS
// ═══════════════════════════════════════════════════════════════════════════════
router.get   ('/:id/purchase-orders',         verifyToken, rpSub.listPOs);
router.post  ('/:id/purchase-orders',         verifyToken, rpSub.createPO);
router.put   ('/:id/purchase-orders/:poId',   verifyToken, rpSub.updatePO);
router.delete('/:id/purchase-orders/:poId',   verifyToken, rpSub.deletePO);
// Accounts audit
router.patch ('/:id/purchase-orders/:poId/audit', verifyToken, rpFin.auditPO);

// ═══════════════════════════════════════════════════════════════════════════════
// STATEMENTS  (SoE / UC / reports)
// ═══════════════════════════════════════════════════════════════════════════════
router.get   ('/:id/statements',            verifyToken, rpSub.listStatements);
router.post  ('/:id/statements',            verifyToken, rpSub.createStatement);
router.put   ('/:id/statements/:stmtId',    verifyToken, rpSub.updateStatement);
// Accounts audit
router.patch ('/:id/statements/:stmtId/audit', verifyToken, rpFin.auditStatement);

// ═══════════════════════════════════════════════════════════════════════════════
// MILESTONES
// ═══════════════════════════════════════════════════════════════════════════════
router.get   ('/:id/milestones',                  verifyToken, rpSub.listMilestones);
router.post  ('/:id/milestones',                  verifyToken, rpSub.createMilestone);
router.put   ('/:id/milestones/:milestoneId',      verifyToken, rpSub.updateMilestone);
router.delete('/:id/milestones/:milestoneId',      verifyToken, rpSub.deleteMilestone);

// ── Progress Updates ──────────────────────────────────────────────────────────
router.get ('/:id/progress-updates', verifyToken, rpSub.listProgressUpdates);
router.post('/:id/progress-updates', verifyToken, rpSub.createProgressUpdate);

// ═══════════════════════════════════════════════════════════════════════════════
// RESEARCH AREAS (TRL)
// ═══════════════════════════════════════════════════════════════════════════════
router.get   ('/:id/research-areas',           verifyToken, rpSub.listResearchAreas);
router.post  ('/:id/research-areas',           verifyToken, rpSub.createResearchArea);
router.put   ('/:id/research-areas/:areaId',   verifyToken, rpSub.updateResearchArea);
router.delete('/:id/research-areas/:areaId',   verifyToken, rpSub.deleteResearchArea);

// ═══════════════════════════════════════════════════════════════════════════════
// PROJECT LINKS (Lineage)
// ═══════════════════════════════════════════════════════════════════════════════
router.get   ('/:id/links',           verifyToken, rpSub.listLinks);
router.post  ('/:id/links',           verifyToken, rpSub.createLink);
router.delete('/:id/links/:linkId',   verifyToken, rpSub.deleteLink);

// ═══════════════════════════════════════════════════════════════════════════════
// LESSONS LEARNED
// ═══════════════════════════════════════════════════════════════════════════════
router.get   ('/:id/lessons',              verifyToken, rpSub.listLessons);
router.post  ('/:id/lessons',              verifyToken, rpSub.createLesson);
router.put   ('/:id/lessons/:lessonId',    verifyToken, rpSub.updateLesson);
router.delete('/:id/lessons/:lessonId',    verifyToken, rpSub.deleteLesson);

// ═══════════════════════════════════════════════════════════════════════════════
// QUARTERLY REVIEWS
// ═══════════════════════════════════════════════════════════════════════════════
router.get  ('/:id/reviews',                      verifyToken, rpRev.listReviews);
router.get  ('/:id/reviews/:reviewId',            verifyToken, rpRev.getReview);
router.put  ('/:id/reviews/:reviewId',            verifyToken, rpRev.updateReview);
router.patch('/:id/reviews/:reviewId/cancel',     verifyToken, rpRev.cancelReview);

// Action Items
router.get   ('/:id/reviews/:reviewId/actions',            verifyToken, rpRev.listActionItems);
router.post  ('/:id/reviews/:reviewId/actions',            verifyToken, rpRev.createActionItem);
router.put   ('/:id/reviews/:reviewId/actions/:actionId',  verifyToken, rpRev.updateActionItem);

// ═══════════════════════════════════════════════════════════════════════════════
// FUNDS RECEIVED
// ═══════════════════════════════════════════════════════════════════════════════
router.get  ('/:id/funds',              verifyToken, rpFin.listFundsReceived);
router.post ('/:id/funds',              verifyToken, rpFin.createFundReceived);
router.patch('/:id/funds/:fundId/validate', verifyToken, rpFin.validateFundReceived);

// ═══════════════════════════════════════════════════════════════════════════════
// AUDIT LOG  (accounts + admin)
// ═══════════════════════════════════════════════════════════════════════════════
router.get('/:id/audit',         verifyToken, rpFin.getAuditLog);
router.get('/:id/audit/summary', verifyToken, rpFin.getAuditSummary);

module.exports = router;
