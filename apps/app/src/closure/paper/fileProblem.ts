import { closurePaperWords, interpolate, isolateName, type Locale } from '@almodeer/i18n';

/** Why a file of the pack didn't download, as the server's answer says it: it changed, it is gone, its copy couldn't be printed, or where files are kept doesn't answer now. Nothing where it doesn't say. */
export function whyNoFile(locale: Locale, error: unknown, organisation: string): string | undefined {
  const w = closurePaperWords(locale).open;
  const status = Number(/status (\d+)/.exec(error instanceof Error ? error.message : '')?.[1] ?? 0);
  const words = status === 409 ? w.changed : status === 410 ? w.gone : status === 422 ? w.unprintable : status === 503 ? w.away : undefined;
  return words && interpolate(words, { organisation: isolateName(locale, organisation) });
}

/** The same beside the file's own name, where it always says something. */
export const downloadProblem = (locale: Locale, error: unknown, organisation: string): string => whyNoFile(locale, error, organisation) ?? closurePaperWords(locale).open.failed;
