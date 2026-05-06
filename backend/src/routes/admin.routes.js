const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const pool = require('../../config/db');

const RECENT_USERS_LIMIT = 5;

/**
 * GET /api/v1/admin/stats
 * Returns aggregate system stats + recent activity for the admin profile dashboard.
 */
router.get('/stats', async (req, res, next) => {
  try {
    const [
      totalAchievements,
      totalProjects,
      totalIPR,
      totalConsultancy,
      recentAchievements,
      recentProjects,
    ] = await Promise.all([
      prisma.achievements.count().catch(() => 0),
      prisma.researchProject.count().catch(() => 0),
      prisma.ipr_details.count().catch(() => 0),
      prisma.ongoing_consultancy_projects.count().catch(() => 0),
      prisma.achievements.findMany({
        take: 8,
        orderBy: { created_at: 'desc' },
        include: { person: true, department: true, category: true },
      }).catch(() => []),
      prisma.researchProject.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, department: true, status: true, createdAt: true },
      }).catch(() => []),
    ]);

    // User stats from legacy pool
    let userStats = { total: 0, admins: 0, students: 0, recentUsers: [] };
    try {
      const [countRes, adminRes, studentRes, recentRes] = await Promise.all([
        pool.query('SELECT COUNT(*) FROM users'),
        pool.query("SELECT COUNT(*) FROM users WHERE role = 'admin'"),
        pool.query("SELECT COUNT(*) FROM users WHERE role = 'student'"),
        pool.query(
          `SELECT id, email, COALESCE(name, split_part(email,'@',1)) AS name, role, created_at FROM users ORDER BY created_at DESC LIMIT $1`,
          [RECENT_USERS_LIMIT]
        ),
      ]);
      userStats = {
        total: parseInt(countRes.rows[0].count, 10),
        admins: parseInt(adminRes.rows[0].count, 10),
        students: parseInt(studentRes.rows[0].count, 10),
        recentUsers: recentRes.rows,
      };
    } catch (_) { /* users table unavailable */ }

    res.json({
      success: true,
      data: {
        totals: {
          achievements: totalAchievements,
          projects: totalProjects,
          ipr: totalIPR,
          consultancy: totalConsultancy,
        },
        users: userStats,
        recentActivity: {
          achievements: recentAchievements.map((a) => ({
            id: a.achievement_id,
            title: a.achievement_title,
            person: a.person?.person_name ?? null,
            dept: a.department?.dept_code ?? null,
            category: a.category?.category_name ?? null,
            created_at: a.created_at,
          })),
          projects: recentProjects.map((p) => ({
            id: p.id,
            title: p.title,
            department: p.department,
            status: p.status,
            created_at: p.createdAt,
          })),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
