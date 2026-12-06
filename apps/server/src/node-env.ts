/**
 * The server's first import. Libraries read NODE_ENV for themselves, and most treat an unset value
 * as development: Better Auth decides as it loads whether it runs in production, and tRPC whether
 * error responses carry stack traces. The server treats unset as production (env.ts), so the whole
 * process is told the same here, before any library loads. The build keeps this a separate file
 * that the bundle imports first, because a module's imports run before its own code.
 */
process.env.NODE_ENV ??= 'production';

export {};
