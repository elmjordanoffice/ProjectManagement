/**
 * Printing a page made for paper, on the web, through the browser's print dialog, where "Save as
 * PDF" is one of the printers. The page goes into a hidden frame so the app around it is not
 * printed, and it borrows the app's own font faces so Arabic prints in the type it has on screen.
 * The native apps have no print dialog here, so screens offer printing only where `canPrint` is true.
 */
import { Platform } from 'react-native';

export const canPrint = Platform.OS === 'web';

/** The frame's id, so a second print replaces the first frame rather than adding another. */
export const PRINT_FRAME_ID = 'almodeer-print';

/** The @font-face rules the app has loaded, for the frame. */
function fontFaces(): string {
  const rules: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let list: CSSRuleList;
    try {
      list = sheet.cssRules;
    } catch {
      // A style sheet from another origin cannot be read; the app's own faces are not in one.
      continue;
    }
    for (const rule of Array.from(list)) if (rule instanceof CSSFontFaceRule) rules.push(rule.cssText);
  }
  return rules.join('\n');
}

/** Opens the print dialog for a whole HTML document, once its fonts have loaded. */
export function printHtml(html: string, title: string): void {
  document.getElementById(PRINT_FRAME_ID)?.remove();
  const frame = document.createElement('iframe');
  frame.id = PRINT_FRAME_ID;
  frame.title = title;
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  // Off screen rather than hidden, so the browser lays the page out and loads its fonts.
  Object.assign(frame.style, { position: 'fixed', top: '0', insetInlineStart: '-10000px', width: '800px', height: '600px', border: '0' });
  frame.addEventListener('load', () => {
    const win = frame.contentWindow;
    if (!win) return;
    // Some browsers return from print() before the page has gone to the printer, so the frame goes once printing is over.
    win.addEventListener('afterprint', () => frame.remove());
    // Letters are asked for once the page is laid out, which nothing else makes certain here.
    win.document.body.getBoundingClientRect();
    void win.document.fonts.ready.then(() => {
      win.focus();
      win.print();
    });
  });
  frame.srcdoc = html.replace('</head>', `<style>${fontFaces()}</style>\n</head>`);
  document.body.appendChild(frame);
}
