/**
 * The outline of a paper, for whoever opens a link to one: the same sheet that its page draws until the paper is there
 * (apps/app/src/links/Arriving.tsx), sent with the page itself, so nobody looks at an empty window while the app is on its way.
 * It holds no word: whose the paper is comes with the paper, once the link is known to open.
 */
import { columns, heights, layout, roles, styleOf, tileColours, type Appearance, type LayoutClass } from '@almodeer/tokens';

/** The addresses that a link has: an approved report, and a closure pack. */
export const opensPaper = (address: string): boolean => /^\/[pr]\/[^/]+$/.test(address);

const [desktop, tablet, phone] = [columns.desktop.end, columns.tablet.end, columns.phone.end];
/** The sheet, what is said beside it, and the room between them; from where a window has room for both (`Paper`, apps/app/src/kit/Paper.tsx). */
const [SHEET, BESIDE, BETWEEN] = [720, 300, 44];
const WITH_BOTH = 1000 + desktop * 2;

const colours = (look: Appearance) => `--under:${tileColours(look).under};--sheet:${roles[look].raised};--bar:${roles[look].fill};--hair:${roles[look].hair};--lift:${heights[look].lift}`;

/** The two lines of the paper's name, as high as the page draws them (`Loading`, apps/app/src/kit/parts/States.tsx): Arabic has its own lines. */
const name = (size: LayoutClass) =>
  (['', '[dir=rtl]'] as const).map((of) => `${of}.outline article>b{height:${Math.round(styleOf('lead', of ? 'ar' : 'en', size).line * 0.62)}px}`).join('');

const STYLE = `
.outline{${colours('light')};position:fixed;inset:0;overflow:hidden;background:var(--under);padding:68px 0 0}
@media (prefers-color-scheme:dark){.outline{${colours('dark')}}}
.outline *{box-sizing:border-box;margin:0}
.outline i{display:block;height:12px;border-radius:12px;background:var(--bar)}
.outline p{display:grid;gap:14px;padding:7px 0}
.outline p i:nth-child(1){width:96%}
.outline p i:nth-child(3){width:58%}
.outline p+p{margin-top:22px}
.outline aside{padding:12px ${phone}px 28px}
.outline article{background:var(--sheet);border:solid var(--hair);border-width:1px 0;padding:28px ${phone}px 32px}
.outline article>i{width:44%}
.outline article>b{display:block;max-width:560px;width:78%;margin-top:12px;border-radius:12px;background:var(--bar)}
.outline article>b+b{max-width:410px;width:56%}
.outline article>div{padding-top:24px}
${name('phone')}
@media (min-width:${layout.phoneMax + 1}px){
.outline{padding:85px ${tablet}px 0}
.outline aside{padding-inline:0}
.outline article{border:0;border-radius:4px;box-shadow:var(--lift);padding:56px 48px 64px}
${name('tablet')}
}
@media (min-width:${layout.tabletMax + 1}px){
.outline{padding-inline:${desktop}px}
.outline>div{max-width:${SHEET}px;margin:0 auto}
.outline article{padding-inline:72px}
${name('desktop')}
}
@media (min-width:${WITH_BOTH}px){
.outline>div{max-width:${SHEET + BETWEEN + BESIDE}px;display:flex;flex-direction:row-reverse;gap:${BETWEEN}px;align-items:flex-start}
.outline aside{flex:none;width:${BESIDE}px;padding:16px 0 0}
.outline article{flex:1}
}`.replaceAll('\n', '');

const LINES = '<p><i></i><i></i><i></i></p>';

/** `spoken` is what the browser asks for its pages in, the best first. */
export function outline(spoken: string | undefined): string {
  const dir = /^\s*ar\b/i.test(spoken ?? '') ? 'rtl' : 'ltr';
  return `<style>${STYLE}</style><div class="outline" dir="${dir}" aria-hidden="true"><div><aside>${LINES}</aside><article><i></i><b></b><b></b><div>${LINES.repeat(6)}</div></article></div></div>`;
}
