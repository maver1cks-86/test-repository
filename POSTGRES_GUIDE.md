# PostgreSQL Quick Reference Guide

> Database: `academic_archives_local` | User: `campus` | Socket: `/var/run/postgresql`

---

## 1. Connect to the Database

```bash
psql "postgresql://campus@localhost:5432/academic_archives_local?host=/var/run/postgresql&sslmode=disable"
```

Or equivalently:

```bash
psql -U campus -d academic_archives_local -h /var/run/postgresql
```

You'll land at the `psql` prompt:

```
academic_archives_local=#
```

---

## 2. View All Tables

```sql
-- List all user-created tables in the public schema
\dt

-- More detail (size, owner, description)
\dt+

-- Include views and sequences too
\d
```

---

## 3. View Table Structure (Columns & Types)

```sql
-- Replace <table> with the actual table name, e.g. users
\d users
\d projects
\d academic_projects
```

---

## 4. See All Rows in a Table

```sql
-- All rows, all columns
SELECT * FROM users;
SELECT * FROM academic_projects;

-- Limit output (useful for large tables)
SELECT * FROM academic_projects LIMIT 10;

-- With readable formatting for wide rows
\x on
SELECT * FROM academic_projects LIMIT 5;
\x off
```

---

## 5. Filter Rows (WHERE)

```sql
-- Find a user by email
SELECT * FROM users WHERE email = 'head.iie@vnrvjiet.in';

-- Find projects by batch
SELECT * FROM academic_projects WHERE batch_no = '2023-24';

-- Case-insensitive search
SELECT * FROM users WHERE email ILIKE '%vnrvjiet.in';

-- Multiple conditions
SELECT * FROM academic_projects
WHERE status = 'completed' AND academic_year = '2024-25';
```

---

## 6. Join Queries

### 6a. Students with their Project Title

```sql
SELECT
  s.id         AS student_id,
  s.roll_no,
  s.student_name,
  s.section,
  p.project_title,
  p.academic_year
FROM academic_project_students s
JOIN academic_projects p ON s.project_id = p.id
ORDER BY p.academic_year DESC, s.roll_no;
```

### 6b. Projects with Guide Info (from users table)

```sql
SELECT
  p.id,
  p.project_title,
  p.guide_email,
  u.name        AS guide_name,
  p.academic_year
FROM academic_projects p
LEFT JOIN users u ON LOWER(u.email) = LOWER(p.guide_email)
ORDER BY p.id DESC;
```

### 6c. Student count per project

```sql
SELECT
  p.id,
  p.project_title,
  COUNT(s.id) AS student_count
FROM academic_projects p
LEFT JOIN academic_project_students s ON s.project_id = p.id
GROUP BY p.id, p.project_title
ORDER BY student_count DESC;
```

### 6d. Full team listing (project + all students + guide)

```sql
SELECT
  p.project_title,
  p.academic_year,
  p.guide_email,
  s.roll_no,
  s.student_name,
  s.section,
  s.personal_email,
  s.phone
FROM academic_projects p
JOIN academic_project_students s ON s.project_id = p.id
ORDER BY p.id, s.roll_no;
```

---

## 7. Update a Row

```sql
-- Update a single field
UPDATE users
SET name = 'Dr. Smith'
WHERE email = 'head.iie@vnrvjiet.in';

-- Update multiple fields
UPDATE academic_projects
SET status = 'completed', runbook = 'See wiki page'
WHERE id = 42;

-- Verify the change
SELECT * FROM academic_projects WHERE id = 42;
```

> **Tip:** Always add a `WHERE` clause. Without it, every row in the table is updated.

---

## 8. Delete a Row

```sql
-- Delete a specific student record
DELETE FROM academic_project_students WHERE id = 7;

-- Delete a project (cascades to students if FK is ON DELETE CASCADE)
DELETE FROM academic_projects WHERE id = 42;

-- Delete by condition
DELETE FROM users WHERE email = 'test@vnrvjiet.in';
```

> **Tip:** Run a `SELECT` with the same `WHERE` first to confirm what will be deleted:
> ```sql
> SELECT * FROM academic_project_students WHERE id = 7;
> -- looks good? then:
> DELETE FROM academic_project_students WHERE id = 7;
> ```

---

## 9. Useful psql Meta-Commands

| Command | Description |
|---------|-------------|
| `\dt` | List all tables |
| `\d <table>` | Describe table (columns, types, indexes) |
| `\l` | List all databases |
| `\c <db>` | Connect to a different database |
| `\x` | Toggle expanded (vertical) row display |
| `\timing` | Show query execution time |
| `\e` | Open last query in `$EDITOR` |
| `\i file.sql` | Run SQL from a file |
| `\q` | Quit psql |

---

## 10. Quick Safety Pattern (Transactions)

Wrap destructive operations in a transaction so you can roll back if something goes wrong:

```sql
BEGIN;

DELETE FROM academic_projects WHERE id = 99;
-- Review the output: "DELETE 1" means one row affected

-- If all looks correct:
COMMIT;

-- If something went wrong:
ROLLBACK;
```

---

## 11. Connect String Reference

```
postgresql://campus@localhost:5432/academic_archives_local?host=/var/run/postgresql&sslmode=disable
│             │       │            │                          │                       │
│             user    port         database                   Unix socket dir         no SSL
│             │                                               (overrides TCP host)
└─ scheme
```

The `host=/var/run/postgresql` parameter tells the client to use a **Unix domain socket** instead of a TCP connection — this is why no password is needed (peer authentication).
