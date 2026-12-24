import { closurePaperWords, interpolate, isolateName, type Locale } from '@almodeer/i18n';

/** Why a file of the pack didn't download, as the server's answer says it: it changed, it is gone, its copy couldn't be printed, or where files are kept doesn't answer now. */
export function downloadProblem(locale: Locale, error: unknown, organisation: string): string {
  const w = closurePaperWords(locale).open;
  const status = Number(/status (\d+)/.exec(error instanceof Error ? error.message : '')?.[1] ?? 0);
  const words = status === 409 ? w.changed : status === 410 ? w.gone : status === 422 ? w.unprintable : status === 503 ? w.away : w.failed;
  return interpolate(words, { organisation: isolateName(locale, organisation) });
}
