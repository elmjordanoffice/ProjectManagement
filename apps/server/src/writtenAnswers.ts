import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { FixtureSet } from '@almodeer/ai';
import { log } from './logger';

/**
 * Tests and the demo copy only: the hand-written answers for AI_PROVIDER=fixture, from the module AI_FIXTURES names.
 * Where an image was built without them the copy starts all the same, with Deputy off, and says so in its log.
 */
export async function writtenAnswers(module: string | undefined): Promise<FixtureSet | undefined> {
  if (!module) return undefined;
  const file = path.resolve(module);
  if (!existsSync(file)) {
    log('warn', 'server.no_written_answers', { setting: 'AI_FIXTURES' });
    return undefined;
  }
  return ((await import(pathToFileURL(file).href)) as { fixtures: FixtureSet }).fixtures;
}
