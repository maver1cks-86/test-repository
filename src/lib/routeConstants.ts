export const ROUTES = {
  DASHBOARD: '/',
  RESEARCH_PROJECTS: '/research-project',
  FUNDED_PROJECTS: '/rp',
  CONSULTANCY_WORKS: '/consultancy',
  ACADEMIC_PROJECTS: '/academic-projects',
  PUBLICATIONS: '/publications',
  IPR_REPOSITORY: '/ipr',
  AWARDS: '/awards',
  GLOBAL_SEARCH: '/search',
  RESEARCH_LABS: '/research-labs',
  MATERIALS: '/materials',
} as const;

export function toAwardNumericId(achievementId: string | number): string {
  const raw = String(achievementId ?? '').trim();
  if (!raw) return raw;

  const numeric = raw.match(/^(?:ACH)?0*(\d+)$/i)?.[1];
  return numeric ?? raw;
}

export function awardDetailPath(achievementId: string | number): string {
  return `${ROUTES.AWARDS}/${toAwardNumericId(achievementId)}`;
}

export function awardEditPath(achievementId: string | number): string {
  return `${awardDetailPath(achievementId)}/edit`;
}
