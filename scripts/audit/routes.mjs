/** Routes covered by the audits (both languages). */
export const ROUTES = [
  '/',
  '/es/',
  '/experience/',
  '/es/experience/',
  '/spaces/',
  '/es/spaces/',
  '/spaces/metro-cdmx/',
  '/es/spaces/metro-cdmx/',
  '/about-project/',
  '/es/about-project/',
  '/press/',
  '/es/press/',
];
export const BASE = process.env.BASE ?? 'http://localhost:4321';
export const REPORTS = new URL('../../audit-reports/', import.meta.url);
