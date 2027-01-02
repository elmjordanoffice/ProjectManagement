/** Where the pages of reports are. */
export const REPORTS_PAGE = '/report/reports';
export const CUSTOM_PAGE = '/report/reports/custom';
export const reportPage = (id: string): string => `${REPORTS_PAGE}/${id}`;
/** The report that was approved today already, for whoever pressed for a new one: the page says so. */
export const AGAIN = 'again';
export const todaysPage = (id: string): string => `${reportPage(id)}?asked=${AGAIN}`;

export const packPage = (id: string): string => `/report/stages/closure/${id}`;

/** Another paper that went out, on its own page. */
export function paperPage(of: { id: string; kind: string; changeRequestId: string | null }): string {
  if (of.kind === 'closure_pack') return packPage(of.id);
  return of.changeRequestId ? `/plan/scope/changes/${of.changeRequestId}` : `/plan/documents/outgoing/${of.id}`;
}
