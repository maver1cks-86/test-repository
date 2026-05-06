'use strict';
/**
 * One-time migration: copy 105 rows from old `researchprojects` table
 * into the new `research_projects` + `rp_members` tables.
 *
 * Run once: node database/migrate_researchprojects_to_rp.js
 *
 * Safe to re-run: it first deletes any rows already migrated
 * (identified by the `_migrated_from_old` flag in the abstract field).
 */
require('dotenv').config();
const pool = require('../config/db');

function parseDurationMonths(str) {
  if (!str || !str.trim()) return null;
  const s = str.trim().toLowerCase();

  // Match patterns like "3 years", "1.5 years", "18 months", "10months"
  const yearsMatch = s.match(/^([\d.]+)\s*years?$/);
  if (yearsMatch) return Math.round(parseFloat(yearsMatch[1]) * 12);

  const monthsMatch = s.match(/^([\d.]+)\s*months?$/);
  if (monthsMatch) return Math.round(parseFloat(monthsMatch[1]));

  return null;
}

function mapStatus(s) {
  if (!s) return 'ongoing';
  return s.toLowerCase(); // 'ONGOING' → 'ongoing', 'COMPLETED' → 'completed'
}

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── Fetch all old projects ──────────────────────────────────────────────
    const { rows: oldProjects } = await client.query(
      'SELECT * FROM researchprojects ORDER BY id'
    );
    console.log(`Found ${oldProjects.length} records in researchprojects`);

    // ── Remove previously migrated entries to allow safe re-run ────────────
    const { rowCount: deleted } = await client.query(
      `DELETE FROM research_projects WHERE abstract LIKE '%[migrated from legacy]%'`
    );
    if (deleted > 0) console.log(`Removed ${deleted} previously migrated entries`);

    let inserted = 0;
    let membersInserted = 0;

    for (const p of oldProjects) {
      const durationMonths = parseDurationMonths(p.duration);
      const status = mapStatus(p.status);

      // Insert project row
      const { rows: [newProject] } = await client.query(
        `INSERT INTO research_projects
           (title, department, abstract, funding_agency, sanction_date,
            sanctioned_amount_lakhs, duration_months, status,
            is_public_visible, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)
         RETURNING id`,
        [
          p.title,
          p.department || null,
          // Embed a migration tag in abstract so we can clean up on re-run
          // and preserve the original duration string for reference
          p.duration ? `[migrated from legacy] Duration: ${p.duration}` : '[migrated from legacy]',
          p.funding_agency || null,
          p.sanction_date || null,
          p.amount_lakhs ? parseFloat(p.amount_lakhs) : null,
          durationMonths,
          status,
          true,
          p.created_at || new Date(),
        ]
      );
      inserted++;
      const newId = newProject.id;

      // Create rp_members for PI
      if (p.principal_investigator && p.principal_investigator.trim()) {
        // The PI field sometimes has multiple names comma-separated; take the first
        const piName = p.principal_investigator.split(',')[0].trim();
        await client.query(
          `INSERT INTO rp_members (project_id, name, role, is_current, created_at)
           VALUES ($1,$2,'PI',true,$3)`,
          [newId, piName, new Date()]
        );
        membersInserted++;

        // If there are more names in the PI field, add them as Co-PI
        const extraPIs = p.principal_investigator.split(',').slice(1).map(n => n.trim()).filter(Boolean);
        for (const name of extraPIs) {
          await client.query(
            `INSERT INTO rp_members (project_id, name, role, is_current, created_at)
             VALUES ($1,$2,'Co-PI',true,$3)`,
            [newId, name, new Date()]
          );
          membersInserted++;
        }
      }

      // Create rp_members for co-investigators
      if (p.co_investigators && p.co_investigators.trim()) {
        // Split on comma or newline
        const coIs = p.co_investigators.split(/[,\n]/).map(n => n.trim()).filter(Boolean);
        for (const name of coIs) {
          // Skip if looks like it's just a number prefix ("1.", "2.")
          const cleaned = name.replace(/^\d+\.\s*/, '').trim();
          if (cleaned.length > 2) {
            await client.query(
              `INSERT INTO rp_members (project_id, name, role, is_current, created_at)
               VALUES ($1,$2,'Co-PI',true,$3)`,
              [newId, cleaned, new Date()]
            );
            membersInserted++;
          }
        }
      }
    }

    await client.query('COMMIT');
    console.log(`✅ Migration complete: ${inserted} projects, ${membersInserted} members inserted`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed, rolled back:', err.message);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
}

run();
