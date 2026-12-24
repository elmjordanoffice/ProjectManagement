/** Reports asked for in words, as the demo's server made them on 10 March 2027; Deputy's part of them was written by hand for the demo. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { ReportQueryDraft } from '@almodeer/domain';
import captured from '../answers/customReports.json';

type Of = AppRouterOutputs['customReports'];
type Asked = { a: Extract<Of['answer'], { state: 'answered' }>; run: Of['run'] | null };

export const custom = captured as unknown as {
  catalogue: Of['catalogue'];
  catalogueTeam: Of['catalogue'];
  asks: Record<'attention' | 'late' | 'quarter' | 'refused' | 'told', Asked>;
  phases: { query: ReportQueryDraft; run: Of['run'] };
  saved: Of['saved'];
  savedTeam: Of['saved'];
  opened: Of['open'];
  openedTeam: Of['open'];
};
/** Another report, kept: opened under its own name. */
export const keptAs = (name: string, { query, run }: { query: ReportQueryDraft; run: Of['run'] | null }): Of['open'] => ({ ...custom.opened, report: { ...custom.opened.report, name, request: null, query }, run: run! });
