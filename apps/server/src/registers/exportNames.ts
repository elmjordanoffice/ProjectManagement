/**
 * The registers that export (docs/spaces-and-registers.md section 14), the formats, and where a
 * register's download is served. Kept apart from the route so the routers can sign links without
 * reaching for the route's dependencies.
 */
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
