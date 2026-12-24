/** Projects, the portfolio, and the pages behind it. */
export const PROJECTS = '/organisation/projects';
export const ARCHIVED = `${PROJECTS}?view=archived`;
/** What stands open, a row a project. */
export const OPEN = `${PROJECTS}?view=open`;
export const projectHref = (id: string): string => `${PROJECTS}/${id}`;
