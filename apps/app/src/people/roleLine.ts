import { ar, en, type Messages } from '@almodeer/i18n';
import type { ProjectRole } from '@almodeer/domain';

/** How people type these roles as a job title in Arabic, where the app's own words name the role: «إدارة المشروع», «إدارة مشاركة». */
const TYPED: Partial<Record<ProjectRole, readonly string[]>> = {
  manager: ['مدير المشروع', 'مديرة المشروع', 'مدير مشروع', 'مديرة مشروع'],
  co_manager: ['مدير مشارك', 'مديرة مشاركة'],
};

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/**
 * What a person does in the project, for the line under their name (UX-71): the part they have where they run it, pay for it
 * or only read it, then their job title. A title says it by itself for everyone else, and where it already says the part, in
 * either language: "Project manager" typed on an Arabic page still repeats it.
 */
export function rolesOf(m: Messages, { roleTitle, projectRole }: { roleTitle: string | null; projectRole: ProjectRole | null }): string[] {
  const role = projectRole ? m.projectRoles[projectRole] : null;
  const plain = projectRole === 'team' || projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const repeats = !!roleTitle && !!projectRole && [en.projectRoles[projectRole], ar.projectRoles[projectRole], ...(TYPED[projectRole] ?? [])].some((word) => same(word, roleTitle));
  return [roleTitle && (plain || repeats) ? null : role, roleTitle].filter((part): part is string => !!part);
}
