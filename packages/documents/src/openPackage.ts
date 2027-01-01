/**
 * Opens an Office file, which is a zip of parts. This is the one place that unpacks what somebody sent: a file of a few
 * hundred kilobytes can say it holds gigabytes, so what its wanted parts come to is added up first, from what the file
 * itself says of them, and nothing is unpacked where that is more than any true file needs. A part that turns out longer
 * than it said is not read past that.
 */
import { unzipSync } from 'fflate';

const MB = 1024 * 1024;

/** The most the parts read from one file may come to: a spreadsheet of 5 MB, or a template of 10 MB with its pictures, holds less. */
export const MAX_UNPACKED = 40 * MB;

/** The same for a Word file's text, which takes some 30 times its own size to read. 600 pages of a contract are about 6 MB. */
export const MAX_WORD_TEXT = 20 * MB;

/** What a file's list of its own parts may come to. */
const MAX_TYPES = MB;

export class PackageTooLarge extends Error {}

export type Parts = Record<string, Uint8Array>;

/** The parts of a package that are `wanted`, all of them where it isn't said. Throws `PackageTooLarge`, or what the library throws of a file that is no zip. */
export function openPackage(bytes: Uint8Array, wanted: (name: string) => boolean = () => true, most = MAX_UNPACKED): Parts {
  let total = 0;
  const parts = new Set<string>();
  const count = (f: { name: string; size: number; originalSize: number }): false => {
    if (!wanted(f.name)) return false;
    // A part that isn't packed takes the room it has in the file, whatever it says it comes to.
    total += Math.max(f.size, f.originalSize);
    if (total > most) throw new PackageTooLarge();
    parts.add(f.name);
    return false;
  };
  unzipSync(bytes, { filter: count });
  return unzipSync(bytes, { filter: (f) => parts.has(f.name) });
}

/** The part that says what the package holds, and so which program's file it is; undefined where it has none. */
export const contentTypes = (bytes: Uint8Array): Uint8Array | undefined => openPackage(bytes, (name) => name === '[Content_Types].xml', MAX_TYPES)['[Content_Types].xml'];
