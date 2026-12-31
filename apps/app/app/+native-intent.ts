import { BACK_IN_APP } from '../src/lib/authClient.native';

/**
 * Where a link leads that the system hands to the phone app. The way back from signing in is no page: whoever began it is waiting
 * for it (`authClient.native.ts`), and takes the session from it. One that nobody waits for opens the app and nothing more, so
 * a link can't sign anybody in.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (!path.startsWith(BACK_IN_APP)) return path;
  return initial ? '/' : null;
}
