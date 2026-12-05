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

export function log(level: 'info' | 'warn' | 'error', event: string, fields: Record<string, Field> = {}): void {
  const line = JSON.stringify({ at: new Date().toISOString(), level, event, ...sanitise(fields) });
  process.stdout.write(`${line}\n`);
}
