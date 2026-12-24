/**
 * The only logger in the server. It accepts identifiers, numbers and short codes, never free text,
 * so contract passages, names and messages cannot reach the logs (docs/architecture.md section 9).
 */
type Field = string | number | boolean | null | undefined;

const SAFE = /^[\w.:@/-]{1,80}$/;

export function sanitise(fields: Record<string, Field>): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    if (typeof value === 'string' && !SAFE.test(value)) {
      out[key] = '[redacted]';
    } else {
      out[key] = value;
    }
  }
  return out;
}

/**
 * What went wrong, as the log may keep it: the error's kind, and the code the database, the system or a
 * library gave it, both of the first error where one caused another. Never what it says: a failed query's
 * words hold the values it was given, and a refused row's its contents.
 */
export function fault(error: unknown): { error: string; code?: string } {
  let kind = 'unknown';
  let code: string | undefined;
  for (let at: unknown = error, deep = 0; at instanceof Error && deep < 8; at = at.cause, deep += 1) {
    kind = at.name;
    const own = (at as { code?: unknown }).code;
    if (typeof own === 'string') code = own;
  }
  return { error: kind, code };
}

export function log(level: 'info' | 'warn' | 'error', event: string, fields: Record<string, Field> = {}): void {
  const line = JSON.stringify({ at: new Date().toISOString(), level, event, ...sanitise(fields) });
  process.stdout.write(`${line}\n`);
}
