/** A report's paper as a PDF: one language upright, English and Arabic together across. */
import { sheetFor } from '../../reports/measure';
import type { PdfRenderer } from '../render';
import { paperHtml, type PaperDress } from './html';
import type { PaperVersion } from './versions';

/** How many pages the browser printed. */
export const pagesIn = (pdf: Buffer): number => pdf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g)?.length ?? 0;

/** The sizes that a paper which must be one page is tried in, should its words take more room than was worked out for them. */
const SIZES = [1, 0.95, 0.9, 0.85];

/** The file, and the page it was printed from. `one`: it must be a single page. One of more is printed again with its pages numbered, which moves nothing on them. */
export async function paperPdf(versions: readonly PaperVersion[], dress: PaperDress, one: boolean, pdf: PdfRenderer): Promise<{ bytes: Buffer; html: string }> {
  const sheet = sheetFor(versions.map((v) => v.paper), one);
  for (const size of one ? SIZES : [1]) {
    const html = paperHtml(versions, dress, sheet, { size });
    const bytes = await pdf.paper(html, size);
    if (pagesIn(bytes) === 1) return { bytes, html };
  }
  const html = paperHtml(versions, dress, sheet, { numbered: true });
  return { bytes: await pdf.paper(html), html };
}
