import { Directory, File, Paths } from 'expo-file-system';

/**
 * The offline read cache in the phone apps: one file for each key, in the folder the system may empty when it needs the room and
 * never backs up. What a person wrote is not here (`device.native.ts`).
 */
const folder = new Directory(Paths.cache, 'pages');
const fileOf = (key: string, end = '') => new File(folder, `${encodeURIComponent(key)}${end}`);

/** One after the other, so that nothing is put back by a write that was still on its way when it was taken away. */
let before: Promise<unknown> = Promise.resolve();
function inTurn<T>(does: () => T | Promise<T>): Promise<T> {
  const mine = before.then(does, does);
  before = mine.catch(() => undefined);
  return mine;
}

export const kv = {
  available: true,
  getItem: (key: string): Promise<string | null> => inTurn(async () => (fileOf(key).exists ? await fileOf(key).text() : null)),
  setItem: (key: string, value: string): Promise<void> =>
    inTurn(async () => {
      folder.create({ intermediates: true, idempotent: true });
      // Written beside it first: an app that is stopped in the middle leaves the copy before, or none, and never half of one.
      const fresh = fileOf(key, '.new');
      await fresh.write(value);
      await fresh.move(fileOf(key), { overwrite: true });
    }),
  removeItem: (key: string): Promise<void> =>
    inTurn(() => {
      for (const file of [fileOf(key), fileOf(key, '.new')]) if (file.exists) file.delete();
    }),
  clear: (): Promise<void> =>
    inTurn(() => {
      if (folder.exists) folder.delete();
    }),
};
