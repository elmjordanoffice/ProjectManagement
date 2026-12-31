/**
 * Whose paper it is, at its head: the organisation's logo on every paper that leaves (a report, a closure pack, a payment request),
 * and on the sheet that its manager approves, so that what is approved is what is sent. A draft has the logo as it is now.
 * Approving writes it into the content (`organisationLogo`), so the paper keeps it when the organisation takes another.
 */
import { sql, type Tx } from '@almodeer/db';
import type { ReportContentLogo } from '@almodeer/domain';
import type { Env } from '../env';
import type { ExportBranding } from '../exports/render';
import { checkLogo } from '../exports/reportTemplates';
import type { FileStore } from '../files';
import { fault, log } from '../logger';
import { signLink } from '../transfer/links';

/** Where a logo is read from, with a link signed for one member. */
export const LOGO_PATH = '/api/organisation/logo';

/** The logo as a sheet draws it. */
export interface SheetLogo {
  uri: string;
  width: number;
  height: number;
}

/** The organisation's logo as it is now, as a paper's content names it. */
export async function organisationLogo(tx: Tx): Promise<ReportContentLogo | null> {
  const org = (
    await tx.execute<{ logo_key: string | null; logo_sha256: string | null; logo_type: ReportContentLogo['type'] | null }>(
      sql`select logo_key, logo_sha256, logo_type from organisation where id = app.org_id()`,
    )
  ).rows[0];
  return org?.logo_key && org.logo_sha256 && org.logo_type ? { key: org.logo_key, sha256: org.logo_sha256, type: org.logo_type } : null;
}

/** For whoever is signed in: a link of five minutes, signed for them. Its address is the server's, as every file's is. */
export async function logoFor({ files, config, userId, orgId }: { files: FileStore; config: Env; userId: string; orgId: string }, logo: ReportContentLogo | null | undefined): Promise<SheetLogo | null> {
  if (!logo) return null;
  // The paper is read without it where files can't be reached, as it is without any other picture.
  const bytes = await files.get(logo.key).catch((error: unknown) => (log('error', 'files.not_read', fault(error)), null));
  const check = bytes && checkLogo(bytes);
  return check?.ok ? { uri: signLink(config.FILE_SIGNING_SECRET, LOGO_PATH, { k: logo.key }, { userId, orgId }), width: check.width, height: check.height } : null;
}

/** For whoever holds a link and has no account: the picture itself. */
export const logoIn = (logo: ExportBranding['logo']): SheetLogo | null => (logo ? { uri: `data:image/${logo.type};base64,${Buffer.from(logo.data).toString('base64')}`, width: logo.width, height: logo.height } : null);
