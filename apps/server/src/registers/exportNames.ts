/**
 * The registers that export (docs/spaces-and-registers.md section 14), the formats, and where a
 * register's download is served. Kept apart from the route so the routers can sign links without
 * reaching for the route's dependencies.
 */
import { INTERNAL_ONLY_EXPORTS } from '@almodeer/domain';

export const REGISTER_EXPORTS = [
  'risks',
  'raid',
  'issues',
  'assumptions',
  'dependencies',
  'lessons',
  'benefits',
  'stakeholders',
  'communication',
  'responsibilities',
  'quality',
] as const;
export type RegisterExport = (typeof REGISTER_EXPORTS)[number];

/** Whether a register's export may hold only the entries safe to share outside: never one whose rows are all internal. */
export const sharesOutside = (register: RegisterExport) => !(INTERNAL_ONLY_EXPORTS as readonly string[]).includes(register);

export const REGISTER_EXPORT_FORMATS = ['xlsx', 'docx', 'pdf'] as const;
export type RegisterExportFormat = (typeof REGISTER_EXPORT_FORMATS)[number];

export const REGISTER_EXPORT_MEDIA: Record<RegisterExportFormat, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
};

/** The registers whose rows are the log's entries, from which some can be chosen. */
export const ENTRY_EXPORTS = ['risks', 'raid', 'issues', 'assumptions', 'dependencies', 'lessons', 'benefits'] as const satisfies readonly RegisterExport[];
export type EntryExport = (typeof ENTRY_EXPORTS)[number];
export const isEntryExport = (register: RegisterExport): register is EntryExport => (ENTRY_EXPORTS as readonly string[]).includes(register);

/** The most entries one file of chosen entries holds. A register longer than this is exported whole. */
export const MOST_CHOSEN = 200;

/**
 * The parameters a signed link carries besides the grant: format, language, whether only entries safe to
 * share outside go in, and the entries chosen (`chosenParam`), or none for the whole register.
 */
export const REGISTER_EXPORT_PARAMS = ['f', 'l', 'x', 'i'] as const;

export const chosenParam = (ids: readonly string[]): string => ids.join('.');
export const chosenOf = (param: string | undefined): string[] | null => (param ? param.split('.') : null);

export const registerExportPath = (projectId: string, register: RegisterExport) => `/api/projects/${projectId}/registers/${register}/export`;
