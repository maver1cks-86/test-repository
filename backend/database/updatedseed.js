const bcrypt = require('bcrypt');
const pool = require('../config/db');

async function seedDatabase() {
  console.log('🚀 Seeding started...');

  try {
    // ---------------- CLEAN ----------------
    await pool.query('DELETE FROM achievements');
    await pool.query('DELETE FROM ipr_details');
    await pool.query('DELETE FROM academic_project');
    await pool.query('DELETE FROM ongoing_consultancy_projects');
    await pool.query('DELETE FROM funded_projects');
    await pool.query('DELETE FROM journal');
    await pool.query('DELETE FROM conference');
    await pool.query('DELETE FROM bookchapter');
    await pool.query('DELETE FROM users');

    console.log('✓ Cleared all tables');

    // ---------------- USERS ----------------
    const password = await bcrypt.hash('Admin@123', 10);

    await pool.query(`
      INSERT INTO users (email, password, role)
      VALUES ($1, $2, 'admin')
    `, ['admin@college.com', password]);

    console.log('✓ User inserted');

    // ================= PUBLICATIONS =================

    // -------- JOURNAL (20) --------
    for (let i = 1; i <= 20; i++) {
      await pool.query(`
        INSERT INTO journal (
          "S.No.",
          "Faculty_name",
          "Name of author/s",
          "Title of the paper",
          "Name of the Journal",
          "National/ International",
          "Date of Publication (DDMMYYYY)",
          "Vol. no. , Issue no., Pg. no.,ISBN/ISSN Nnmber",
          "Indexing",
          "Name of the publisher",
          "DOI of paper",
          "journal.Vol.",
          "abstract",
          "keywords"
        )
        VALUES ($1,$2,$3,$4,$5,'International',$6,$7,'Scopus','IEEE',$8,$9,$10,$11)
      `, [
        i,
        `Dr. Faculty ${i}`,
        `Author ${i}`,
        `Journal Paper ${i}`,
        `Journal ${i}`,
        `01${String(i).padStart(2, '0')}2024`,
        `Vol ${i}, Issue ${i}`,
        `10.1000/j${i}`,
        `Vol ${i}`,
        `Abstract ${i}`,
        `AI,ML ${i}`
      ]);
    }

    console.log('✓ Journal inserted');

    // -------- CONFERENCE (20) --------
    for (let i = 1; i <= 20; i++) {
      await pool.query(`
        INSERT INTO conference (
          "S.No.",
          "Faculty name",
          "Name of author/s",
          "Title of the paper",
          "Name of the Conference",
          "National/ International",
          "Date of Publication (DDMMYYYY)",
          "Vol. no. , Issue no., Pg. no.,ISBN/ISSN Number",
          "Indexing",
          "Name of the publisher",
          "DOI of paper",
          "abstract",
          "keywords"
        )
        VALUES ($1,$2,$3,$4,$5,'International',$6,$7,'Scopus','Springer',$8,$9,$10)
      `, [
        i,
        `Dr. Faculty ${i}`,
        `Author ${i}`,
        `Conference Paper ${i}`,
        `Conference ${i}`,
        `02${String(i).padStart(2, '0')}2024`,
        `Pg ${i * 10}`,
        `10.1000/c${i}`,
        `Abstract ${i}`,
        `IoT,AI ${i}`
      ]);
    }

    console.log('✓ Conference inserted');

    // -------- BOOK CHAPTER (20) --------
    for (let i = 1; i <= 20; i++) {
      await pool.query(`
        INSERT INTO bookchapter (
          "S.No.",
          "Faculty name",
          "Journal/ Conference/Book Chapter",
          "Name of author/s",
          "Title of the paper",
          "Name of the Journal/ Conference",
          "National/ International",
          "Date of  Publication (DDMMYYYY)",
          "Vol. no. , Issue no., Pg. no.,ISBN/ISSN Nnmber",
          "Indexing",
          "Name of the publisher",
          "DOI of paper"
        )
        VALUES ($1,$2,'Book Chapter',$3,$4,$5,'International',$6,$7,'Scopus','Springer',$8)
      `, [
        i,
        `Dr. Faculty ${i}`,
        `Author ${i}`,
        `Book Chapter ${i}`,
        `Book ${i}`,
        `03${String(i).padStart(2, '0')}2024`,
        `ISBN${i}`,
        `10.1000/b${i}`
      ]);
    }

    console.log('✓ Book chapters inserted');

    // ================= FUNDED PROJECTS =================
    for (let i = 1; i <= 20; i++) {
  await pool.query(`
    INSERT INTO research_projects (
      title,
      department,
      abstract,
      funding_agency,
      sanction_date,
      sanctioned_amount_lakhs,
      start_date,
      end_date,
      duration_months,
      status,
      created_by
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
  `, [
    `Research Project ${i}`,
    'CSE',
    `This is abstract for research project ${i}`,
    'DST',
    '2023-01-01',
    20 + i,
    '2023-01-01',
    '2024-12-31',
    12 + i,
    'ongoing',
    1   // admin user id (make sure this exists)
  ]);
}

console.log('✓ Research projects inserted');

    // ================= CONSULTANCY =================
    for (let i = 1; i <= 20; i++) {
      await pool.query(`
        INSERT INTO ongoing_consultancy_projects (
          project_title, principal_investigator,
          department, estimated_amount_lakhs, status
        )
        VALUES ($1,$2,$3,$4,$5)
      `, [
        `Consultancy ${i}`,
        `Dr. Faculty ${i}`,
        'CSE',
        5 + i,
        'ongoing'
      ]);
    }

    console.log('✓ Consultancy inserted');

    // ================= ACADEMIC PROJECTS =================
    for (let i = 1; i <= 20; i++) {
      await pool.query(`
        INSERT INTO academic_project (
          "Student Name",
          "Project Title",
          "Guide Name",
          "Branch",
          "Academic Year",
          keywords,
          tech_stack
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7)
      `, [
        `Student ${i}`,
        `AI Project ${i}`,
        `Dr. Guide ${i}`,
        'CSE',
        '2023-24',
        ['AI', 'ML'],
        ['Node', 'React']
      ]);
    }

    console.log('✓ Academic projects inserted');

    // ================= IPR =================
    for (let i = 1; i <= 20; i++) {
      await pool.query(`
        INSERT INTO ipr_details (
          branch, academic_year,
          inventors, title_of_invention, status
        )
        VALUES ($1,$2,$3,$4,$5)
      `, [
        'CSE',
        '2023-24',
        `Dr. Faculty ${i}`,
        `Innovation ${i}`,
        'filed'
      ]);
    }

    console.log('✓ IPR inserted');

    // ================= ACHIEVEMENTS =================
    for (let i = 1; i <= 20; i++) {
      await pool.query(`
        INSERT INTO achievements (
          achievement_id,
          achievement_title,
          achievement_type,
          academic_year,
          prize_award
        )
        VALUES ($1,$2,$3,$4,$5)
      `, [
        `ACH${i}`,
        `Award ${i}`,
        'Academic',
        '2023-24',
        'First Prize'
      ]);
    }

    console.log('✓ Achievements inserted');

    console.log('\n✅ SEED COMPLETED SUCCESSFULLY');

  } catch (err) {
    console.error('❌ ERROR:', err);
  }
}

seedDatabase();