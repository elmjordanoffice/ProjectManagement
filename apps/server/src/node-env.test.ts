import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the server entry', () => {
  it('tells every library it runs in production when NODE_ENV is unset', async () => {
    vi.stubEnv('NODE_ENV', undefined);
    vi.resetModules();
    await import('./node-env');
    expect(process.env.NODE_ENV).toBe('production');
  });

  it('leaves a NODE_ENV that is set alone', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.resetModules();
    await import('./node-env');
    expect(process.env.NODE_ENV).toBe('development');
  });

  it('decides NODE_ENV before it imports anything else', () => {
    const source = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
    expect(source.match(/^import .*$/m)?.[0]).toBe("import './node-env';");
  });
});
