import { ar, en, type Messages } from '@almodeer/i18n';

type ProjectRole = keyof Messages['projectRoles'];

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/**
 * A person's job title and project role, for the line under their name (UX-71). The role is left
 * out when the job title already says it, in either language: a title typed in English on an
 * Arabic page still repeats the role ("Project manager · مدير المشروع").
 */
export function roleParts(m: Messages, roleTitle: string | null, projectRole: ProjectRole | null): string[] {
  const role = projectRole ? m.projectRoles[projectRole] : null;
  const repeats = !!roleTitle && !!projectRole && [en.projectRoles[projectRole], ar.projectRoles[projectRole]].some((word) => same(word, roleTitle));
  return [roleTitle, repeats ? null : role].filter((part): part is string => !!part);
}

/** The same, as the one line shown: "Solution architect · Team member". */
export function roleLine(m: Messages, roleTitle: string | null, projectRole: ProjectRole | null): string {
  return roleParts(m, roleTitle, projectRole).join(' · ');
}
