/**
 * What a portfolio read costs (docs/closure-and-portfolio.md sections 6.4 and 13.1; review of Phase 5, finding 12):
 * each project's status run and figures are kept under a digest of what was recorded about the project and the day,
 * as the replay is kept under its inputs, so a read with nothing recorded since works nothing out again, for the
 * list and the export alike, and a project with something new is worked out again alone (a new day works every
 * project out again: portfolio.test.ts). Seen through the server's log, which names each project worked out by its
 * id alone.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEMO } from '@almodeer/db';
import { DEPUTY_OFF, startHarness, type Harness } from './new-project-setup';

let h: Harness;
const made: string[] = [];

beforeAll(async () => {
  h = await startHarness();
  h.setAi(DEPUTY_OFF);
  for (const [name, code] of [['Cost fixture one', 'CFA'], ['Cost fixture two', 'CFB']] as const) {
    const created = await h.api('layla').newProject.create.mutate({
      name, code, client: 'Jabal Sahr Clinics', ourParty: null, startsOn: '2027-01-03', finishesOn: '2027-09-30', template: 'step_by_step', approach: 'step_by_step',
      managerId: null, clientPart: 'our_side', people: [], language: 'en',
    });
    made.push(created.projectId);
  }
}, 180_000);
afterAll(async () => h?.close());

/** The projects a read worked out, by the log's `portfolio.worked_out` lines. */
async function workedOut(read: () => Promise<unknown>): Promise<string[]> {
  const lines: string[] = [];
  const spy = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
  try {
    await read();
  } finally {
    spy.mockRestore();
  }
  return lines
    .flatMap((l) => l.split('\n'))
    .filter((l) => l.includes('"portfolio.worked_out"'))
    .map((l) => (JSON.parse(l) as { project: string }).project)
    .sort();
}

const list = () => h.api('noura').portfolio.list.query();
const exported = async () => {
  const { url } = await h.api('noura').portfolio.exportLink.mutate({ format: 'xlsx', language: 'en' });
  const res = await h.built.app.fetch(new Request(`http://localhost:8787${url}`));
  expect(res.status).toBe(200);
};

describe('a read with nothing recorded since (review finding 12)', () => {
  it('works each project out on the first read, and none again on the next read or the export', async () => {
    const all = [DEMO.project, ...made].sort();
    expect(await workedOut(list)).toEqual(all);
    expect(await workedOut(list)).toEqual([]);
    expect(await workedOut(exported)).toEqual([]);
  });

  it('works out again only the project something was recorded about', async () => {
    // A readiness item marked on one project: the audit trail records it, as it records every write the status and the figures read.
    await h.api('layla').readiness.mark.mutate({ projectId: made[0]!, key: 'objectiveStated', status: 'not_applicable', note: 'The client stated no objective of its own.' });
    expect(await workedOut(list)).toEqual([made[0]]);
    expect(await workedOut(list)).toEqual([]);
  });
});
