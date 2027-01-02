import { apiUrl } from './config';
import { fileNameFrom } from './disposition';
import { onceThereIsRoom } from './room';

/**
 * Downloads a file from a signed, short-lived link. The file is fetched first and saved from memory, so a refused or failed link
 * is reported by throwing instead of replacing the app with the server's error page. The phones' is `openFile.native.ts`.
 */
export async function openFileLink(path: string): Promise<void> {
  const response = await onceThereIsRoom(
    () => fetch(`${apiUrl()}${path}`),
    (answer) => answer.status,
  );
  if (!response.ok) throw new Error(`download failed with status ${response.status}`);
  const href = URL.createObjectURL(await response.blob());
  const a = document.createElement('a');
  a.href = href;
  a.download = fileNameFrom(response.headers.get('content-disposition')) ?? '';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Kept a while after the click, since some browsers read the file only once saving has started.
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}

/** Takes away the files that were opened here, when their person goes. What a browser downloaded is the person's own. */
export function forgetOpened(): void {}
