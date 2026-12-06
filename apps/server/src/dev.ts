/**
 * `pnpm dev:server`: a development server in any shell, with no NODE_ENV to set by hand. Without
 * this the server would treat the unset NODE_ENV as production and refuse development sign-in.
 */
process.env.NODE_ENV ??= 'development';
await import('./index');

export {};
