'use strict';
const nodemailer = require('nodemailer');

let transporter = null;

function isEmailEnabled() {
  return process.env.EMAIL_ENABLED === 'true';
}

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
  return transporter;
}

/**
 * Send an email. Silently no-ops when EMAIL_ENABLED != 'true'.
 * @param {object} opts - {to, subject, html, text}
 */
async function sendMail({ to, subject, html, text }) {
  if (!isEmailEnabled()) return;

  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  try {
    await getTransporter().sendMail({ from, to, subject, html, text });
  } catch (err) {
    // Log but do not throw — email failures should never crash a request
    console.error('[email] Failed to send email:', err.message);
  }
}

/**
 * Parse a comma-separated list of emails from an env var.
 * Returns [] if the var is not set or empty.
 */
function parseEnvEmails(envKey) {
  const val = process.env[envKey];
  if (!val) return [];
  return val.split(',').map((e) => e.trim()).filter(Boolean);
}

module.exports = { sendMail, parseEnvEmails, isEmailEnabled };
