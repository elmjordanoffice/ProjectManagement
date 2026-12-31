import { Directory, File, Paths } from 'expo-file-system';
import type { Device } from './device';
import { onFiles } from './deviceFiles';

/**
 * What a phone keeps by a name, in the app's own folder, which no other app can read. Android's backup leaves it out
 * (`allowBackup` in app.json). An iPhone's own backup holds it, drafts included, and never the session (`safe.native.ts`).
 */
const folder = new Directory(Paths.document, 'kept');

export const device: Device = onFiles({
  open: () => folder.create({ intermediates: true, idempotent: true }),
  names: () => folder.list().map(({ name }) => name),
  read: (name) => new File(folder, name).textSync(),
  write: (name, text) => new File(folder, name).writeSync(text),
  remove: (name) => new File(folder, name).delete(),
});
