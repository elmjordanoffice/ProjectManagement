/** A file somebody chose for a panel. It may be there only a while after they chose it, and they go on filling in the panel meanwhile. */
import type { KeptFields } from './FileFields';

const PICTURE = /\.(png|jpe?g|heic)$/i;
export const isPicture = (file: string) => PICTURE.test(file);

/** What a file is called by its own name, without what says how it is written. */
export const nameFrom = (file: string) =>
  (file.split(/[\\/]/).pop() ?? file)
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_\s]+/g, ' ')
    .trim()
    .slice(0, 200);

/** What is said of a file, `now` as it stands when the file is there: it takes the file's name, and a picture is a photo that was received. What somebody typed or chose stays as it is. */
export function withFile<T extends Pick<KeptFields, 'title' | 'named' | 'kind' | 'lifecycle' | 'kindChosen' | 'stateChosen'>>(now: T, file: string): T {
  const named = nameFrom(file);
  const title = !now.title.trim() || now.title === now.named ? named : now.title;
  if (!isPicture(file) || now.kindChosen) return { ...now, named, title };
  return { ...now, named, title, kind: 'photo', lifecycle: now.stateChosen ? now.lifecycle : 'received' };
}

/** Somebody is writing in a field now, so the keyboard isn't taken from there to the file that has come. */
export const isWriting = () => typeof document !== 'undefined' && document.activeElement?.matches('input, textarea') === true;
