/**
 * What a person has open: the organisation, and in each one the project and Today's scope. What they chose last is kept on this
 * device, for the tabs opened after it. A tab holds its own (`tab.ts`), and keeps to that when it is loaded again.
 */
import type { TodayScope } from '../shell/navOrder';
import { kept, keptKey } from './kept';
import { tab } from './tab';

export const theirOrg = (userId: string) => keptKey(userId, 'none', 'org');
export const lastProject = (userId: string, orgId: string) => keptKey(userId, orgId, 'project');
export const lastScope = (userId: string, orgId: string) => keptKey(userId, orgId, 'todayScope');

/** The project open in an organisation, and Today's scope there. */
export interface Choice {
  project: string | null;
  scope: TodayScope;
}

/** What they last chose there on this device, in whichever tab. */
export const lastChosen = (userId: string, orgId: string): Choice => ({ project: kept.get(lastProject(userId, orgId)), scope: kept.get(lastScope(userId, orgId)) === 'project' ? 'project' : 'all' });

const TABS = { org: (userId: string) => keptKey(userId, 'here', 'org'), choices: (userId: string) => keptKey(userId, 'here', 'choices') };

/** What this tab has open for them: its organisation, and its choice in each. */
export const here = {
  org: (userId: string): string | null => tab.get(TABS.org(userId)),
  setOrg: (userId: string, orgId: string): void => tab.set(TABS.org(userId), orgId),
  choices: (userId: string): Record<string, Choice> => JSON.parse(tab.get(TABS.choices(userId)) ?? '{}') as Record<string, Choice>,
  setChoices: (userId: string, choices: Record<string, Choice>): void => tab.set(TABS.choices(userId), JSON.stringify(choices)),
};

/** They just joined it: it opens next, also in a tab that stood in another organisation, or on another project of the same one. */
export function openJoined(userId: string, orgId: string, projectId: string | null): void {
  kept.set(theirOrg(userId), orgId);
  here.setOrg(userId, orgId);
  if (projectId === null) return;
  kept.set(lastProject(userId, orgId), projectId);
  const choices = here.choices(userId);
  here.setChoices(userId, { ...choices, [orgId]: { ...(choices[orgId] ?? lastChosen(userId, orgId)), project: projectId } });
}
