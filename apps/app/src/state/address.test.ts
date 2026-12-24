import { describe, expect, it } from 'vitest';
import { linkTo, projectIn, recordIn } from './address';

const PROJECT = '01a2309e-3f58-7912-b3c2-0ce960fb1f33';
const RECORD = '01a2309e-5ab0-7a99-8926-695991c7e895';
const asked = (link: string) => Object.fromEntries(new URL(link).searchParams);

describe('a link to something in a project', () => {
  it('names its project, beside what it is a link to', () => {
    const link = linkTo('https://almodeer.example', PROJECT, '/run/conversation', { message: RECORD });
    expect(new URL(link).pathname).toBe('/run/conversation');
    expect(asked(link)).toEqual({ in: PROJECT, message: RECORD });
    expect(projectIn(asked(link))).toBe(PROJECT);
  });

  it('names none where what stands there is no project’s id', () => {
    for (const it of [{}, { in: '' }, { in: 'qpp' }, { in: [PROJECT, PROJECT] }]) expect(projectIn(it)).toBeNull();
  });

  it('is asked for by its record where it was copied from the browser', () => {
    expect(recordIn('/plan/risks', { entry: RECORD })).toBe(RECORD);
    expect(recordIn('/plan/schedule', { task: RECORD, filter: 'late' })).toBe(RECORD);
    expect(recordIn('/run/conversation', { message: RECORD })).toBe(RECORD);
    expect(recordIn('/plan/backlog', { item: RECORD })).toBe(RECORD);
    expect(recordIn(`/plan/decisions/${RECORD}`, { id: RECORD })).toBe(RECORD);
    // An address from before the pages moved holds it as well.
    expect(recordIn(`/documents/${RECORD}`, { documentId: RECORD })).toBe(RECORD);
    // The page itself comes before the task that is open over it.
    expect(recordIn(`/plan/what-if/${RECORD}`, { task: PROJECT })).toBe(RECORD);
  });

  it('is left as it is on the pages of no project, and where it names no record', () => {
    for (const path of ['/knowledge', `/knowledge/library/${RECORD}`, `/organisation/projects/${RECORD}`, '/portfolio', '/settings/project', '/sponsor'])
      expect(recordIn(path, { entry: RECORD, project: PROJECT }), path).toBeNull();
    for (const path of ['/today', '/plan/risks', '/run/sprint/4', '/plan/plans/quality']) expect(recordIn(path, { view: 'raid', number: '4' }), path).toBeNull();
  });
});
