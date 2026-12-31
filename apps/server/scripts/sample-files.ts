/**
 * The files the samples hold, all made by us: agreements, scans, a photo, a sheet of values. They are in the
 * end-to-end tests' fixtures, and beside the program in the image of a demo copy (scripts/build-demo.ts).
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILES = [path.join(here, 'sample-files'), path.resolve(here, '../../e2e/fixtures')].find((folder) => existsSync(folder))!;

export const sampleFile = (name: string): Buffer => readFileSync(path.join(FILES, name));
