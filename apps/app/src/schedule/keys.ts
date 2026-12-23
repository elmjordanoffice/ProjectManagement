/** The arrow that indents follows the reading direction: right in English, left in Arabic. */
export function outlineKeys(rtl: boolean): { indent: string; outdent: string } {
  return rtl ? { indent: 'ArrowLeft', outdent: 'ArrowRight' } : { indent: 'ArrowRight', outdent: 'ArrowLeft' };
}
