import { errorCode } from '../../lib/trpc';
import { useLook } from '../../kit';

/** Why the server refused a step of a report, in words. Nothing for one that it gives no reason for. */
export function useReportRefusal(): (error: unknown) => string | undefined {
  const { m } = useLook();
  return (error) => {
    const code = errorCode(error);
    const words: Record<string, string> = { ...m.reportDelivery.errors, ...m.reports.errors };
    if (code === 'FORBIDDEN') return words.notAllowed;
    if (code === 'NOT_FOUND') return words.notFound;
    if (code === 'CONFLICT') return words.changedElsewhere;
    return code && code !== 'generic' ? words[code] : undefined;
  };
}
