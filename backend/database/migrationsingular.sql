-- Run the entire migration at once using:
-- psql -U <username> -d <database_name> -f combined_migration.sql
--
-- Example:
-- psql -U postgres -d research_portal_db2 -f combined_migration.sql
ALTER TABLE journal
  ADD COLUMN IF NOT EXISTS "Faculty_name" VARCHAR(512);

CREATE TABLE IF NOT EXISTS conference (
  "S.No."                                              INTEGER PRIMARY KEY,
  "Faculty_name"                                       VARCHAR(512),
  "Name of author/s"                                   VARCHAR(512),
  "Title of the paper"                                 VARCHAR(512),
  "Name of the Conference"                             VARCHAR(512),
  "National/ International"                            VARCHAR(512),
  "Date of Publication (DDMMYYYY)"                     VARCHAR(512),
  "Vol. no. , Issue no., Pg. no.,ISBN/ISSN Number"     VARCHAR(512),
  "Indexing"                                           VARCHAR(512),
  "Name of the publisher"                              VARCHAR(512),
  "DOI of paper"                                       VARCHAR(512)
);

CREATE TABLE IF NOT EXISTS bookchapter (
  "S.No."                                              INTEGER PRIMARY KEY,
  "Faculty_name"                                       VARCHAR(512),
  "Journal/ Conference/Book Chapter"                   VARCHAR(512),
  "Name of author/s"                                   VARCHAR(512),
  "Title of the paper"                                 VARCHAR(512),
  "Name of the Journal/ Conference"                    VARCHAR(512),
  "National/ International"                            VARCHAR(512),
  "Date of Publication (DDMMYYYY)"                     VARCHAR(512),
  "Vol. no. , Issue no., Pg. no.,ISBN/ISSN Number"     VARCHAR(512),
  "Indexing"                                           VARCHAR(512),
  "Name of the publisher"                              VARCHAR(512),
  "DOI of paper"                                       VARCHAR(512)
);

CREATE TABLE IF NOT EXISTS ongoing_consultancy (
  id                      SERIAL PRIMARY KEY,
  project_title           VARCHAR(512),
  principal_investigator  VARCHAR(512),
  co_investigators        TEXT,
  department              VARCHAR(200),
  institute_level         VARCHAR(200),
  estimated_amount_lakhs  NUMERIC(12,2),
  received_amount_lakhs   NUMERIC(12,2),
  remarks                 TEXT,
  status                  VARCHAR(50) DEFAULT 'active',
  created_at              TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ongoing_consultancy_status
  ON ongoing_consultancy (status);

CREATE INDEX IF NOT EXISTS idx_ongoing_consultancy_department
  ON ongoing_consultancy (department);

CREATE TABLE IF NOT EXISTS "researchProject" (
  id                        SERIAL PRIMARY KEY,
  title                     VARCHAR(512) NOT NULL,
  abstract                  TEXT,
  department                VARCHAR(200),
  "fundingAgency"           VARCHAR(200),
  "agencyScientist"         VARCHAR(200),
  "fileNumber"              VARCHAR(100),
  "sanctionedAmount"        DOUBLE PRECISION,
  "startDate"               TIMESTAMPTZ,
  "endDate"                 TIMESTAMPTZ,
  "principalInvestigator"   VARCHAR(200),
  "coPrincipalInvestigator" VARCHAR(200),
  "teamMembers"             JSONB,
  deliverables              TEXT,
  outcomes                  TEXT,
  attachments               JSONB,
  status                    VARCHAR(50),
  duration                  VARCHAR(100),
  "createdAt"               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt"               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_research_project_department
  ON "researchProject" (department);

CREATE INDEX IF NOT EXISTS idx_research_project_status
  ON "researchProject" (status);

CREATE INDEX IF NOT EXISTS idx_research_project_funding_agency
  ON "researchProject" ("fundingAgency");

CREATE INDEX IF NOT EXISTS idx_research_project_start_date
  ON "researchProject" ("startDate");

CREATE INDEX IF NOT EXISTS idx_research_project_pi
  ON "researchProject" ("principalInvestigator");

ALTER TABLE journal
  ADD COLUMN IF NOT EXISTS "Vol. no. , Issue no., Pg. no.,ISBN/ISSN Number" VARCHAR(512);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS name VARCHAR(120);

UPDATE users
SET name = split_part(email, '@', 1)
WHERE name IS NULL;

ALTER TABLE academic_project
  ADD COLUMN IF NOT EXISTS personal_email    VARCHAR(200),
  ADD COLUMN IF NOT EXISTS phone             VARCHAR(30),
  ADD COLUMN IF NOT EXISTS runbook_type      VARCHAR(20) DEFAULT 'inline',
  ADD COLUMN IF NOT EXISTS willing_to_mentor BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS demo_file_url     VARCHAR(500);

ALTER TABLE academic_project
  ADD COLUMN IF NOT EXISTS guide_email    VARCHAR(200),
  ADD COLUMN IF NOT EXISTS project_source VARCHAR(50) DEFAULT 'Major Project',
  ADD COLUMN IF NOT EXISTS demo_type      VARCHAR(20);