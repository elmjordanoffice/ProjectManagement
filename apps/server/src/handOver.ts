/**
 * Hands the folder of uploaded files to the user the server goes on as. A host may mount it as root's, and a copy that
 * was started from an earlier image holds companies' folders of the user that image had: its files could still be read,
 * and none could be added beside them.
 */
import { lchownSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

type Give = (what: string, uid: number, gid: number) => void;

/** Each company's folder is handed over after what it holds, so that a start that was cut off begins with it again, and one that is theirs is passed over. */
export function handOver(folder: string, uid: number, gid: number, give: Give = lchownSync): void {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const company = path.join(folder, entry.name);
    if (statSync(company).uid === uid) continue;
    for (const file of readdirSync(company)) give(path.join(company, file), uid, gid);
    give(company, uid, gid);
  }
  give(folder, uid, gid);
}
