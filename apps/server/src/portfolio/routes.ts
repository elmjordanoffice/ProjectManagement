/**
 * The portfolio's export as a download (docs/closure-and-portfolio.md section 6.7): plain HTTP, because
 * files do not travel well through tRPC. A download takes a link signed for one person, one format and
 * one language, five minutes ago at most; the route checks again, as that person, that they lead the
 * organisation, and reads the portfolio as they would on the page.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { sql, withContext, type Db } from '@almodeer/db';
import type { Locale } from '@almodeer/i18n';
import type { Env } from '../env';
import type { PdfRenderer } from '../exports/render';
import { log } from '../logger';
import { todayIn } from '../plan/snapshot';
import { signLink, verifyLink, type LinkGrant } from '../transfer/links';
import { PORTFOLIO_EXPORT_FORMATS, PORTFOLIO_EXPORT_MEDIA, portfolioFile, type PortfolioExportFormat } from './export';
import { readPortfolio } from './read';

export const PORTFOLIO_EXPORT_PATH = '/api/portfolio/export';
const PARAMS = ['f', 'l'] as const;

/** A five-minute link to the portfolio in Excel or PDF, in English or Arabic, for one person. */
export function signPortfolioLink(secret: string, format: PortfolioExportFormat, language: Locale, grant: LinkGrant): string {
  return signLink(secret, PORTFOLIO_EXPORT_PATH, { f: format, l: language }, grant);
}

const refuse = (c: HonoContext, status: 400 | 403 | 500, error: string) => c.json({ error }, status);

/** "Portfolio 2027-03-10 EN.xlsx", with a plain fallback for programs that cannot read the UTF-8 name. */
function attachment(ascii: string, name: string): string {
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export function portfolioRoutes({ env, db, pdf }: { env: Env; db: Db; pdf: PdfRenderer }) {
  const routes = new Hono();
  routes.get(PORTFOLIO_EXPORT_PATH, async (c) => {
    const link = verifyLink(env.FILE_SIGNING_SECRET, PORTFOLIO_EXPORT_PATH, c.req.query(), PARAMS);
    if (!link) return refuse(c, 403, 'link_expired');
    const { f, l } = link.params;
    if (!(PORTFOLIO_EXPORT_FORMATS as readonly string[]).includes(f ?? '') || (l !== 'en' && l !== 'ar')) return refuse(c, 400, 'invalid');
    const facts = await withContext(db, link.grant, async (tx) => {
      const leads = (await tx.execute<{ ok: boolean }>(sql`select app.leads_organisation() as ok`)).rows[0]?.ok ?? false;
      const organisation = (await tx.execute<{ name: string }>(sql`select name from organisation where id = app.org_id()`)).rows[0]?.name ?? '';
      return { leads, organisation };
    });
    if (!facts.leads) return refuse(c, 403, 'not_allowed');
    const format = f as PortfolioExportFormat;
    try {
      const list = await readPortfolio({ db, orgId: link.grant.orgId, userId: link.grant.userId, pinned: env.ALMODEER_TODAY });
      const file = await portfolioFile(list.rows, { organisation: facts.organisation, today: todayIn('UTC', env.ALMODEER_TODAY) }, format, l, pdf);
      return c.body(file.bytes, 200, {
        'content-type': PORTFOLIO_EXPORT_MEDIA[format],
        'content-disposition': attachment(`portfolio.${format}`, `${file.name}.${format}`),
        'cache-control': 'private, no-store',
      });
    } catch (error) {
      log('error', 'portfolio.export_failed', { format, error: error instanceof Error ? error.name : 'unknown' });
      return refuse(c, 500, 'export_failed');
    }
  });
  return routes;
}
