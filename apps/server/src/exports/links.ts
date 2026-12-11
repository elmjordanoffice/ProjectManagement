/**
 * Download links for exported files: signed for one person, one document, one format and language,
 * for five minutes (LINK_LIFETIME_MS). A link names what it is for, so a link signed for a plan
 * never opens a payment request with the same id, or the reverse. A report's link also takes
 * PowerPoint, both languages side by side, and the organisation template chosen, if any.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { REPORT_FORMATS, type ReportFormat, type ReportLanguage } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { LINK_LIFETIME_MS } from '../files';

export const EXPORT_FORMATS = ['docx', 'pdf'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const MEDIA_TYPES: Record<ExportFormat, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
};

/** What a link may download. */
export type LinkScope = 'plan' | 'outgoing';

export interface LinkGrant {
  id: string;
  format: ExportFormat;
  language: Locale;
  userId: string;
  orgId: string;
}

const PATHS: Record<LinkScope, (id: string) => string> = {
  plan: (id) => `/api/plans/${id}/export`,
  outgoing: (id) => `/api/outgoing/${id}/export`,
};

function signature(secret: string, scope: LinkScope, g: LinkGrant, expires: number): Buffer {
  return createHmac('sha256', secret).update(`${scope}:${g.id}:${g.format}:${g.language}:${g.userId}:${g.orgId}:${expires}`).digest();
}

export function signLink(secret: string, scope: LinkScope, grant: LinkGrant, now = Date.now()): string {
  const expires = now + LINK_LIFETIME_MS;
  const params = new URLSearchParams({
    f: grant.format,
    l: grant.language,
    u: grant.userId,
    o: grant.orgId,
    e: String(expires),
    s: signature(secret, scope, grant, expires).toString('base64url'),
  });
  return `${PATHS[scope](grant.id)}?${params}`;
}

/** The grant a link carries, or null if it was altered, has expired, or was signed for something else. */
export function verifyLink(secret: string, scope: LinkScope, id: string, query: Record<string, string | undefined>, now = Date.now()): LinkGrant | null {
  const { f, l, u, o, e, s } = query;
  if (!f || !l || !u || !o || !e || !s || !/^\d{1,15}$/.test(e)) return null;
  if (!(EXPORT_FORMATS as readonly string[]).includes(f) || (l !== 'en' && l !== 'ar')) return null;
  const expires = Number(e);
  if (expires < now || expires > now + LINK_LIFETIME_MS) return null;
  const grant: LinkGrant = { id, format: f as ExportFormat, language: l, userId: u, orgId: o };
  const expected = signature(secret, scope, grant, expires);
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return grant;
}

/** What a report's download link grants: one approved report, in one format and language, with or without a template. */
export interface ReportLinkGrant {
  id: string;
  format: ReportFormat;
  language: ReportLanguage;
  /** The organisation template chosen, or null for Almodeer's own layout. */
  template: string | null;
  userId: string;
  orgId: string;
}

export const reportExportPath = (id: string) => `/api/reports/${id}/export`;

function reportSignature(secret: string, g: ReportLinkGrant, expires: number): Buffer {
  return createHmac('sha256', secret).update(`report:${g.id}:${g.format}:${g.language}:${g.template ?? '-'}:${g.userId}:${g.orgId}:${expires}`).digest();
}

export function signReportLink(secret: string, grant: ReportLinkGrant, now = Date.now()): string {
  const expires = now + LINK_LIFETIME_MS;
  const params = new URLSearchParams({
    f: grant.format,
    l: grant.language,
    t: grant.template ?? '-',
    u: grant.userId,
    o: grant.orgId,
    e: String(expires),
    s: reportSignature(secret, grant, expires).toString('base64url'),
  });
  return `${reportExportPath(grant.id)}?${params}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The grant a report's link carries, or null if it was altered, has expired, or was signed for something else. */
export function verifyReportLink(secret: string, id: string, query: Record<string, string | undefined>, now = Date.now()): ReportLinkGrant | null {
  const { f, l, t, u, o, e, s } = query;
  if (!f || !l || !t || !u || !o || !e || !s || !/^\d{1,15}$/.test(e)) return null;
  if (!(REPORT_FORMATS as readonly string[]).includes(f) || (l !== 'en' && l !== 'ar' && l !== 'both')) return null;
  if (t !== '-' && !UUID.test(t)) return null;
  const expires = Number(e);
  if (expires < now || expires > now + LINK_LIFETIME_MS) return null;
  const grant: ReportLinkGrant = { id, format: f as ReportFormat, language: l, template: t === '-' ? null : t, userId: u, orgId: o };
  const expected = reportSignature(secret, grant, expires);
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return grant;
}
