'use strict';
const prisma = require('../lib/prisma');

function parseId(val) {
  const n = parseInt(val, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ── List notifications for the authenticated user ────────────────────────────
const listNotifications = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const { unread_only = 'false', page = '1', limit = '20' } = req.query;
    const take = Math.min(parseInt(limit) || 20, 100);
    const skip = (parseInt(page) - 1) * take;
    const where = { user_id: req.user.id };
    if (unread_only === 'true') where.is_read = false;

    const [total, items] = await Promise.all([
      prisma.rp_notifications.count({ where }),
      prisma.rp_notifications.findMany({
        where, orderBy: { created_at: 'desc' }, take, skip,
        include: { project: { select: { id: true, title: true } } },
      }),
    ]);
    res.json({ success: true, data: items, meta: { total, page: parseInt(page), limit: take } });
  } catch (err) { next(err); }
};

// ── Unread count (for sidebar badge) ────────────────────────────────────────
const getUnreadCount = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const count = await prisma.rp_notifications.count({ where: { user_id: req.user.id, is_read: false } });
    res.json({ success: true, data: { count } });
  } catch (err) { next(err); }
};

// ── Mark a single notification as read ──────────────────────────────────────
const markRead = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const notifId = parseId(req.params.notifId);
    if (!notifId) return res.status(400).json({ success: false, message: 'Invalid notification ID' });
    const notif = await prisma.rp_notifications.findFirst({
      where: { id: notifId, user_id: req.user.id },
    });
    if (!notif) return res.status(404).json({ success: false, message: 'Notification not found' });
    const updated = await prisma.rp_notifications.update({
      where: { id: notifId },
      data: { is_read: true, read_at: new Date() },
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

// ── Mark all notifications as read ──────────────────────────────────────────
const markAllRead = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const now = new Date();
    const result = await prisma.rp_notifications.updateMany({
      where: { user_id: req.user.id, is_read: false },
      data: { is_read: true, read_at: now },
    });
    res.json({ success: true, data: { updated: result.count } });
  } catch (err) { next(err); }
};

// ── Delete a notification ────────────────────────────────────────────────────
const deleteNotification = async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const notifId = parseId(req.params.notifId);
    if (!notifId) return res.status(400).json({ success: false, message: 'Invalid notification ID' });
    const notif = await prisma.rp_notifications.findFirst({ where: { id: notifId, user_id: req.user.id } });
    if (!notif) return res.status(404).json({ success: false, message: 'Notification not found' });
    await prisma.rp_notifications.delete({ where: { id: notifId } });
    res.json({ success: true, message: 'Notification deleted' });
  } catch (err) { next(err); }
};

module.exports = { listNotifications, getUnreadCount, markRead, markAllRead, deleteNotification };
