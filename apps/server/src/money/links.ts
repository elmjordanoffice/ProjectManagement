/**
 * Download links for the budget, the decision log and the change log as Excel, Word or PDF (docs/
 * spaces-and-registers.md section 14): signed for one person, one project, one register, one format
 * and language, for five minutes, after a permission check, and checked again when used. A link names
 * what it is for, so one signed for the decision log never opens the budget.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Locale } from '@almodeer/i18n';
import { LINK_LIFETIME_MS } from '../files';

export const REGISTER_FORMATS = ['xlsx', 'docx', 'pdf'] as const;
export type RegisterFormat = (typeof REGISTER_FORMATS)[number];

export const MONEY_REGISTERS = ['budget', 'decisions', 'changes'] as const;
export type MoneyRegister = (typeof MONEY_REGISTERS)[number];

export const REGISTER_MEDIA_TYPES: Record<RegisterFormat, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
};

export interface RegisterGrant {
  projectId: string;
  register: MoneyRegister;
  format: RegisterFormat;
  language: Locale;
  userId: string;
  orgId: string;
}

export const registerExportPath = (projectId: string, register: MoneyRegister) => `/api/projects/${projectId}/registers/${register}/export`;

function signature(secret: string, g: RegisterGrant, expires: number): Buffer {
  return createHmac('sha256', secret).update(`register:${g.projectId}:${g.register}:${g.format}:${g.language}:${g.userId}:${g.orgId}:${expires}`).digest();
}

export function signRegisterLink(secret: string, grant: RegisterGrant, now = Date.now()): string {
  const expires = now + LINK_LIFETIME_MS;
  const params = new URLSearchParams({
    f: grant.format,
    l: grant.language,
    u: grant.userId,
    o: grant.orgId,
    e: String(expires),
    s: signature(secret, grant, expires).toString('base64url'),
  });
  return `${registerExportPath(grant.projectId, grant.register)}?${params}`;
}

/** The grant a link carries, or null if it was altered, has expired, or was signed for something else. */
export function verifyRegisterLink(secret: string, projectId: string, register: string, query: Record<string, string | undefined>, now = Date.now()): RegisterGrant | null {
  const { f, l, u, o, e, s } = query;
  if (!f || !l || !u || !o || !e || !s || !/^\d{1,15}$/.test(e)) return null;
  if (!(REGISTER_FORMATS as readonly string[]).includes(f) || (l !== 'en' && l !== 'ar')) return null;
  if (!(MONEY_REGISTERS as readonly string[]).includes(register)) return null;
  const expires = Number(e);
  if (expires < now || expires > now + LINK_LIFETIME_MS) return null;
  const grant: RegisterGrant = { projectId, register: register as MoneyRegister, format: f as RegisterFormat, language: l, userId: u, orgId: o };
  const expected = signature(secret, grant, expires);
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return grant;
}
