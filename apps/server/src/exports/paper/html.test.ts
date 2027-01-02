import { describe, expect, it } from 'vitest';
import type { ReportPaper } from '@almodeer/domain';
import { layoutReport, reportTitle } from '../../reports/layout';
import { titleIn } from '../../reports/frozen';
import { sheetFor } from '../../reports/measure';
import { papersOf } from '../../reports/onPaper';
import { clientSample, sponsorSample } from '../../reports/paperSample';
import type { ReportContent } from '../../reports/content';
import { paperHtml, type PaperDress } from './html';

const DRESS: PaperDress = { organisation: 'Sarab Systems', project: 'Qamar patient portal', logo: null, accent: null, header: null, footer: null };
const papers = (c: ReportContent) => papersOf(c, (['en', 'ar'] as const).map((locale) => layoutReport(c, { locale, title: titleIn(c, reportTitle('en', c.reportKind, c.date, null), locale) })));
const [client, sponsor] = [papers(clientSample()), papers(sponsorSample())];
const page = (of: ReportPaper[], dress: Partial<PaperDress> = {}, how = {}) => paperHtml(of.map((paper) => ({ paper, approved: 'Approved by Layla Haddad on 10 March 2027' })), { ...DRESS, ...dress }, sheetFor(of, false), how);
const body = (html: string) => html.slice(html.indexOf('<body>'));
const styles = (html: string) => html.slice(0, html.indexOf('<body>'));
const words = (html: string) => html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<\/(?:p|h\d|td|th|tr|li|div)>/g, '\n').replace(/<[^>]+>/g, '').replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('a report’s paper for the PDF', () => {
  it('is read by whoever hears it as by whoever sees it: one title, a heading for each part, and a head for every column', () => {
    const html = body(page([sponsor.en!]));
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(html).toContain('<h1>One page for Omar Saleh, sponsor</h1>');
    expect([...html.matchAll(/<h2[^>]*>([^<]+)</g)].map((m) => m[1])).toEqual(['What we need from you', 'The finish and the cost', 'The dates', 'What could make it worse']);
    const tables = html.split('<table').slice(1);
    expect(tables).toHaveLength(3);
    for (const table of tables) {
      const heads = table.match(/role="columnheader"/g)!.length;
      for (const row of table.split('<tr').slice(2).filter((r) => !/class="(?:now|fold)/.test(r))) {
        expect(row.match(/role="rowheader"/g)).toHaveLength(1);
        expect(row.match(/role="(?:cell|rowheader)"/g)).toHaveLength(heads);
      }
    }
    // The heads that aren't printed are still there.
    expect(words(html)).toMatch(/By\s+What is needed\s+Asked for/);
  });

  it('reads each language through, in its own direction, and lines their rows up', () => {
    const html = body(page([client.en!, client.ar!]));
    expect(html.indexOf('lang="ar" dir="rtl"')).toBeGreaterThan(html.indexOf('Nothing this period'));
    expect(html).toContain('<div class="pair lined">');
    const spans = [...html.matchAll(/grid-row:span (\d+)/g)].map((m) => m[1]);
    expect(spans).toHaveLength(2);
    expect(spans[0]).toBe(spans[1]);
    // An English name on the Arabic half keeps its own direction and stands where the line starts.
    expect(html).toContain('<b><bdi dir="ltr" lang="en">Solution design accepted</bdi></b>');
    // Two halves with other rows are still both there, each at its own pace.
    const other = { ...client.ar!, parts: client.ar!.parts.slice(1) };
    expect(body(page([client.en!, other]))).toContain('<div class="pair">');
  });

  it('marks a passed date in red with its word on our own side’s papers, and never on a client’s', () => {
    expect(body(page([sponsor.en!]))).toMatch(/<tr role="row" class="[^"]*passed[^"]*"><td role="cell" class="d">7.March<\/td>[\s\S]*?<span class="state">Late<\/span>/);
    expect(body(page([client.en!, client.ar!]))).not.toContain('passed');
  });

  it('gives a pale colour to the line and not to words', () => {
    const now = (html: string) => ({ line: /\.now i\{[^}]*background:([^}]+)\}/.exec(styles(html))![1], words: /\.now \.line\{[^}]*color:([^;]+);/.exec(styles(html))![1] });
    expect(now(page([client.en!], { accent: '0F6E6E' }))).toEqual({ line: '#0F6E6E', words: '#0F6E6E' });
    expect(now(page([client.en!], { accent: 'F5D76E' }))).toEqual({ line: '#F5D76E', words: '#111113' });
    expect(now(page([client.en!]))).toEqual({ line: '#111113', words: '#111113' });
  });

  it('keeps what closes a clause on the line of the name before it', () => {
    const calm = { ...client.ar!, head: 'المَعلَم التالي \u2068Integration complete\u2069، وموعده 30\u00a0أبريل.' };
    expect(body(page([calm]))).toContain('<span class="k"><bdi dir="ltr" lang="en">Integration complete</bdi>،</span> وموعده');
  });

  it('fetches nothing, and writes what people wrote as words', () => {
    const paper = { ...client.en!, head: 'Is <b>5 > 4</b> & "so"?' };
    const html = page([paper]);
    expect(html.replace(/url\(data:[^)]+\)/g, '')).not.toMatch(/url\(|https?:|<script|<link/);
    expect(body(html)).toContain('Is &lt;b&gt;5 &gt; 4&lt;/b&gt; &amp; &quot;so&quot;?');
  });

  it('carries a template’s header and footer in the margins, and numbers the pages of a paper with more than one', () => {
    const margins = styles(page([client.en!], { header: 'Sarab "Systems"\nRiyadh', footer: 'Confidential' }, { numbered: true }));
    expect(margins).toContain('@top-left{content:"Sarab \\"Systems\\"\\a Riyadh"');
    expect(margins).toContain('@bottom-left{content:"Confidential"');
    expect(margins).toContain('content:"" counter(page) " of " counter(pages) ""');
    const arabic = styles(page([client.ar!], {}, { numbered: true })).replace(/[\u2066-\u2069]/g, '');
    expect(arabic).toMatch(/@top-right\{content:"تقرير[\s\S]*@bottom-left\{content:"" counter\(page\) " من " counter\(pages\)/);
  });

  it('prints a word without an end in one go', () => {
    const spent = process.cpuUsage();
    expect(body(page([client.en!], { project: 'a'.repeat(100_000) }))).toContain('a'.repeat(100_000));
    expect(process.cpuUsage(spent).user / 1_000_000).toBeLessThan(5);
  });
});
