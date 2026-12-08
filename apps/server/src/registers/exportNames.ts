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

/** The parameters a signed link carries besides the grant: format, language, and whether only entries safe to share outside go in. */
export const REGISTER_EXPORT_PARAMS = ['f', 'l', 'x'] as const;

export const registerExportPath = (projectId: string, register: RegisterExport) => `/api/projects/${projectId}/registers/${register}/export`;
