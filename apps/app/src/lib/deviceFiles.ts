import type { Device } from './device';

/** A folder of small files, as the system has it. Each of these may throw. */
export interface Folder {
  open: () => void;
  names: () => string[];
  read: (name: string) => string;
  write: (name: string, text: string) => void;
  remove: (name: string) => void;
}

type Kept = Map<string, { number: number; value: string }>;

/**
 * A store that answers at once, made of small files: one for each thing that is kept, read all together the first time anything
 * is asked for.
 *
 * A phone may stop the app at any moment, also in the middle of a write, and a draft must outlive that. So nothing is written
 * over: a new value goes into a new file with a higher number, and only then the old file goes. A file that was cut short
 * doesn't read as one, and is thrown away; of two for one name the higher number is the later.
 */
export function onFiles(folder: Folder): Device {
  let last = 0;
  let files = null as Kept | null;

  /** It is read whole already, so one that can't be taken away is only untidy: it is tried again the next time the app opens. */
  const tidy = (number: number | string) => {
    try {
      folder.remove(`${number}.json`);
    } catch {
      // Gone already, or it stays.
    }
  };

  const read = (name: string): { key: string; value: string } | null => {
    try {
      const { key, value } = JSON.parse(folder.read(name)) as { key?: unknown; value?: unknown };
      return typeof key === 'string' && typeof value === 'string' ? { key, value } : null;
    } catch {
      return null;
    }
  };

  const all = () => {
    if (files) return files;
    const found: Kept = new Map();
    folder.open();
    for (const name of folder.names()) {
      const number = Number(/^(\d+)\.json$/.exec(name)?.[1]);
      if (!number) continue;
      last = Math.max(last, number);
      const it = read(name);
      const other = it && found.get(it.key);
      if (!it || (other && other.number > number)) {
        tidy(number);
        continue;
      }
      if (other) tidy(other.number);
      found.set(it.key, { number, value: it.value });
    }
    return (files = found);
  };

  return {
    get length() {
      return all().size;
    },
    key: (at) => [...all().keys()][at] ?? null,
    getItem: (key) => all().get(key)?.value ?? null,
    setItem(key, value) {
      const was = all().get(key);
      if (was?.value === value) return;
      const number = (last += 1);
      // Where there is no room, this throws as a browser's store does, and what was kept before stays.
      folder.write(`${number}.json`, JSON.stringify({ key, value }));
      all().set(key, { number, value });
      if (was) tidy(was.number);
    },
    removeItem(key) {
      const was = all().get(key);
      if (!was) return;
      all().delete(key);
      folder.remove(`${was.number}.json`);
    },
  };
}
