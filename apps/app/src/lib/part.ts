/**
 * The parts of the app that a browser fetches one by one: a page, or what opens over one. Each has a name that a new version
 * changes, so a part that can't be had is either gone, because this tab is older than the app is by now, or out of reach.
 */

/** Before it is asked for once more. */
const ONCE_MORE = 600;

/** What the browser's loader says of a part that didn't come: the address it was asked at. */
const addressOf = (error: unknown): string | null => {
  const { request } = (error ?? {}) as { request?: unknown };
  return typeof request === 'string' ? request : null;
};

/** What the server answers for that address by now, or null where it can't be reached. */
export const statusAt = (address: string): Promise<number | null> =>
  fetch(address, { method: 'HEAD', cache: 'no-store' }).then(
    ({ status }) => status,
    () => null,
  );

/** `gone`: the app has a new version, and this one's parts are no longer there. `line`: no answer came. `ours`: it came and doesn't work. */
export type Why = 'gone' | 'line' | 'ours';

/** A part that can't be had. */
export class PartLost extends Error {
  readonly name = 'PartLost';
  constructor(
    readonly why: Why,
    cause: unknown,
  ) {
    super(cause instanceof Error ? cause.message : 'A part of the app did not come', { cause });
  }
}

/** Why a part didn't come, for whoever has only the loader's own error. */
export async function lostBy(error: unknown, status = statusAt): Promise<PartLost> {
  if (error instanceof PartLost) return error;
  const address = addressOf(error);
  if (address === null) return new PartLost('ours', error);
  const now = await status(address);
  return new PartLost(now === null ? 'line' : now === 404 ? 'gone' : 'ours', error);
}

/** Fetches a part, and once more if it doesn't come. */
export async function getPart<T>(code: () => Promise<T>, status = statusAt): Promise<T> {
  try {
    return await code();
  } catch {
    await new Promise((then) => setTimeout(then, ONCE_MORE));
    try {
      return await code();
    } catch (error) {
      throw await lostBy(error, status);
    }
  }
}
