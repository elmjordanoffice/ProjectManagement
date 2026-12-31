import { printAsync } from 'expo-print';

/** Opens the phone's own print sheet for a whole HTML document; it can make a PDF of the page too. The web's is `print.ts`. */
export function printHtml(html: string, _title: string): void {
  // An iPhone calls it a failure when the sheet is closed without printing.
  void printAsync({ html }).catch(() => undefined);
}
