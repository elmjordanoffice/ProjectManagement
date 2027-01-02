import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { fileNameFrom } from './disposition';
import { request } from './request.native';
import { onceThereIsRoom } from './room';

/** What was opened stays here while it is being read, in the folder that is no part of a backup and that the system may empty. */
const folder = new Directory(Paths.cache, 'opened');

/** The longest name that both systems keep a file under is 255 bytes, and a letter of Arabic is two of them. */
const LONGEST = 100;

/** A name that a file can have on the phone, with the end that says what kind of file it is. */
function named(name: string): string {
  const safe = name.replace(/[/\\:*?"<>|\u0000-\u001f\u007f]/g, '_').replace(/^\.+/, '');
  const end = /\.[A-Za-z0-9]{1,8}$/.exec(safe)?.[0] ?? '';
  return `${safe.slice(0, safe.length - end.length).trim().slice(0, LONGEST) || 'file'}${end}`;
}

/** Takes away the files that were opened here: when the next one is, as only one is read at a time, and when their person goes. */
export function forgetOpened(): void {
  try {
    if (folder.exists) folder.delete();
  } catch {
    // It goes the next time.
  }
}

/**
 * Opens a file from a signed, short-lived link: it is fetched into the app's own folder and shown by the system, which can also
 * keep it, print it or send it on. Where the phone has nothing that shows such a file, the system asks where it is to go. A refused
 * or failed link is reported by throwing.
 */
export async function openFileLink(path: string): Promise<void> {
  const answer = await onceThereIsRoom(
    () => request(path),
    (given) => given.status,
  );
  if (!answer.ok) throw new Error(`download failed with status ${answer.status}`);
  const bytes = new Uint8Array(await answer.arrayBuffer());
  forgetOpened();
  folder.create({ intermediates: true, idempotent: true });
  const title = named(fileNameFrom(answer.headers.get('content-disposition')) ?? '');
  const file = new File(folder, title);
  await file.write(bytes);
  const kind = answer.headers.get('content-type')?.split(';')[0]?.trim();
  // The server calls any file that isn't for showing in a page by this one word. Its name then says more.
  const type = kind && kind !== 'application/octet-stream' ? { mimeType: kind } : {};
  if (await file.canPreview(type).catch(() => false)) await file.preview({ title, ...type });
  else await shareAsync(file.uri, { dialogTitle: title, ...type });
}
