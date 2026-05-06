'use strict';
/**
 * Review Reminder Job
 * Runs once per day (every 24 h).
 * For each upcoming review (scheduled, not cancelled) that is within
 * REMINDER_DAYS_BEFORE (default 7) days:
 *   1. Creates an in-app rp_notifications row for each PI/Co-PI of the project.
 *   2. Sends an email to REVIEW_REMINDER_EMAILS and ACCOUNTS_TEAM_EMAILS (if EMAIL_ENABLED).
 */

const prisma = require('../lib/prisma');
const { sendMail, parseEnvEmails, isEmailEnabled } = require('./email.service');

const REMINDER_DAYS_BEFORE = parseInt(process.env.REVIEW_REMINDER_DAYS || '7', 10);
const INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

let jobTimer = null;

async function runReminderJob() {
  try {
    const now   = new Date();
    const limit = new Date(now.getTime() + REMINDER_DAYS_BEFORE * 24 * 60 * 60 * 1000);

    // Find upcoming reviews in the reminder window that haven't been reminded yet
    const reviews = await prisma.rp_reviews.findMany({
      where: {
        status:      'scheduled',
        due_date:    { gte: now, lte: limit },
        reminded_at: null,
      },
      include: {
        project: {
          select: {
            id: true, title: true, department: true,
            members: {
              where: { is_current: true, role: { in: ['PI', 'Co-PI'] } },
              select: { name: true, email: true, created_by: true },
            },
          },
        },
      },
    });

    for (const review of reviews) {
      const { project } = review;
      const reviewDateStr = review.due_date
        ? review.due_date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : 'TBD';

      // ── 1. Create in-app notifications for PI / Co-PI users ─────────────────
      const piUserIds = project.members
        .filter(m => m.created_by != null)
        .map(m => m.created_by);

      const uniqueUserIds = [...new Set(piUserIds)];
      for (const userId of uniqueUserIds) {
        // Avoid duplicate notifications (idempotency)
        const existing = await prisma.rp_notifications.findFirst({
          where: {
            user_id:      userId,
            project_id:   project.id,
            type:         'review_reminder',
            reference_id: review.id,
          },
        });
        if (!existing) {
          await prisma.rp_notifications.create({
            data: {
              user_id:      userId,
              project_id:   project.id,
              type:         'review_reminder',
              title:        `Upcoming ${review.review_quarter} Review`,
              message:      `The ${review.review_quarter} ${review.review_year} review for "${project.title}" is scheduled on ${reviewDateStr}.`,
              reference_id: review.id,
            },
          });
        }
      }

      // ── 2. Send emails (if EMAIL_ENABLED) ───────────────────────────────────
      if (isEmailEnabled()) {
        const envRecipients = [
          ...parseEnvEmails('REVIEW_REMINDER_EMAILS'),
          ...parseEnvEmails('ACCOUNTS_TEAM_EMAILS'),
        ];
        // Also add PI email addresses collected from rp_members
        const piEmails = project.members
          .filter(m => m.email)
          .map(m => m.email);

        const allRecipients = [...new Set([...envRecipients, ...piEmails])];

        if (allRecipients.length > 0) {
          const subject = `[Academic Archives] Review Reminder: ${project.title} — ${review.review_quarter} ${review.review_year}`;
          const html = `
            <h3>Review Reminder</h3>
            <p>This is a reminder that the <strong>${review.review_quarter} ${review.review_year}</strong> quarterly review
            for the project <strong>"${project.title}"</strong> (${project.department || 'N/A'})
            is scheduled on <strong>${reviewDateStr}</strong>.</p>
            <p>Please make sure the progress update and required documents are ready.</p>
            <hr/>
            <p style="color:#888;font-size:12px;">Academic Archives — Research Project Management</p>
          `;
          await sendMail({ to: allRecipients.join(', '), subject, html });
        }
      }

      // ── 3. Mark the review as reminded ──────────────────────────────────────
      await prisma.rp_reviews.update({
        where: { id: review.id },
        data: { reminded_at: new Date() },
      });
    }

    if (reviews.length > 0) {
      console.log(`[ReminderJob] Sent reminders for ${reviews.length} upcoming review(s).`);
    }
  } catch (err) {
    console.error('[ReminderJob] Error:', err.message);
  }
}

function startReminderJob() {
  if (jobTimer) return; // already running
  console.log(`[ReminderJob] Starting review reminder job (interval: 24h, window: ${REMINDER_DAYS_BEFORE}d).`);
  // Run once immediately, then every 24 hours
  runReminderJob();
  jobTimer = setInterval(runReminderJob, INTERVAL_MS);
}

function stopReminderJob() {
  if (jobTimer) {
    clearInterval(jobTimer);
    jobTimer = null;
  }
}

module.exports = { startReminderJob, stopReminderJob, runReminderJob };
