/**
 * The file name a download's Content-Disposition header gives, preferring the UTF-8 form, which
 * keeps an Arabic name such as "QPP ميثاق المشروع v1.pdf"; the plain form is ASCII only. Null when
 * the header gives none.
 */
export function fileNameFrom(disposition: string | null): string | null {
  if (!disposition) return null;
  const utf8 = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposition)?.[1];
  if (utf8) {
    try {
      return decodeURIComponent(utf8.trim());
    } catch {
      // A malformed encoding: the plain name below still names the file.
    }
  }
  const plain = /filename\s*=\s*"([^"]*)"/i.exec(disposition)?.[1] ?? /filename\s*=\s*([^;"]+)/i.exec(disposition)?.[1];
  return plain?.trim() || null;
}
