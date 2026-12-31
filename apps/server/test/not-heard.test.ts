/**
 * Not heard yet through the routes (docs/foresight.md section 1.2, items 21 to 25): QPP's lines on
 * 10 March 2027 once the contract is read and its rules confirmed, as journey J1 confirms them, with the
 * dependency on the client's written approval of the hosting company confirmed as the registers'
 * fixture drafts it (written here by us, as demo data), where work that waits for something late is not
 * asked about; Yousef's line on 24 March and the ask that reaches him; the client's review once both
 * designs are done; the message to Qamar Health Cluster that reaches no one until Layla approves it and
 * marks it sent; "We heard" and "Not needed"; who is refused; that no response carries a person; and
 * the stakeholders ring's "Parties gone quiet".
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { notHeardCount, notHeardMoreThanToday, notHeardOnToday } from '@almodeer/domain';
import { planId } from '../../../packages/db/seed/plan';
import { code } from './helpers';
import { confirmContract, confirmJ1Rules, P, readAndConfirm, startLiving, stopLiving, type J1, type Living } from './living-setup';

let l: Living;
let rules: J1;
const DEPENDENCY = 'The client’s written approval of the hosting company.';
const QAMAR = DEMO.partyClient;

beforeAll(async () => {
  l = await startLiving();
  await readAndConfirm(l);
  await confirmContract(l);
  rules = await confirmJ1Rules(l);
  await l.owner.query(
    `insert into register_entry (id, org_id, project_id, kind, number, title, owner_person_id, status, raised_on, fields, state, origin, confirmed_by, confirmed_at, created_by)
     values (app.uuidv7(), $1, $2, 'dependency', 1, $3, $4, 'open', '2027-02-24', '{"neededBy": "2027-03-15"}', 'confirmed', 'manager', $5, now(), $5)`,
    [DEMO.org, P, DEPENDENCY, DEMO.people.hana, DEMO.users.layla.id],
  );
}, 240_000);

afterAll(() => stopLiving(l));

/** Each line as [kind, record, needed on, last word, under its party or alone], in the order the list gives them. */
type Line = [string, string, string, string | null, 'alone' | 'under'];
// The client's two duties stand alone: its review waits for our two late designs, so it owes nothing it could give yet.
const DUTIES: Line[] = [
  ['duty', 'Name a project sponsor and a single point of contact', '2027-01-17', null, 'alone'],
  ['duty', 'Give access to test environments of the hospital information system', '2027-02-07', null, 'alone'],
];
const LINES_10_MARCH: Line[] = [...DUTIES, ['dependency', DEPENDENCY, '2027-03-15', '2027-02-24', 'alone']];
const LINES_24_MARCH: Line[] = [
  ...DUTIES,
  ['commitment', 'UX design and clickable prototype', '2027-02-10', '2027-03-04', 'alone'],
  ['commitment', 'Write the solution design document', '2027-02-14', '2027-03-02', 'alone'],
  ['reply', 'Add a second developer to the integration with the hospital information system for eight weeks.', '2027-03-15', '2027-03-09', 'alone'],
  ['dependency', DEPENDENCY, '2027-03-15', '2027-02-24', 'alone'],
  ['reply', 'Ask Qamar for the interface specification of the hospital information system.', '2027-03-23', '2027-03-09', 'alone'],
];
/** Once both designs are done, the client's review can start and its silence counts; what waits for the review still waits. */
const CLIENT_LINES: Line[] = [
  ['party', 'Qamar Health Cluster', '2027-02-28', '2027-02-17', 'alone'],
  ['duty', 'Name a project sponsor and a single point of contact', '2027-01-17', null, 'under'],
  ['duty', 'Give access to test environments of the hospital information system', '2027-02-07', null, 'under'],
  ['commitment', 'Client review of the design', '2027-02-28', '2027-02-17', 'under'],
];
const said = (x: { kind: string; name: string; neededOn: string; lastWordOn: string | null; parentKey: string | null }): Line => [x.kind, x.name, x.neededOn, x.lastWordOn, x.parentKey === null ? 'alone' : 'under'];

/** Every person's id and name on the project but the reader's, none of which a response may hold. */
async function peopleWords(): Promise<string[]> {
  const rows = (await l.owner.query<{ id: string; name: string }>('select id, name from person where project_id = $1', [P])).rows;
  const users = (await l.owner.query<{ id: string }>('select user_id as id from project_member where project_id = $1', [P])).rows;
  return [...rows.flatMap((r) => [r.id, r.name]), ...users.map((u) => u.id)];
}

describe('on 10 March 2027', () => {
  it('reads the lines, the soonest needed first, each naming a record, and asks no one for work that waits for something late', async () => {
    l.setToday('2027-03-10');
    const { lines } = await l.api('layla').notHeard.list.query({ projectId: P });
    // Both designs are late, so the client's review, the milestone after it and the build cannot start: none is asked about.
    for (const key of ['review', 'm2', 'messaging'] as const) expect([key, lines.some((x) => x.recordId === planId(key))]).toEqual([key, false]);
    expect(lines.some((x) => x.kind === 'party')).toBe(false);
    // Owned on our side, the dependency stands alone.
    expect(lines.find((x) => x.kind === 'dependency')).toMatchObject({ name: DEPENDENCY, neededOn: '2027-03-15', lastWordOn: '2027-02-24', parentKey: null });
    expect(lines.find((x) => x.kind === 'duty' && x.recordId === rules['5.2'])).toMatchObject({ neededOn: '2027-02-07', clause: '5.2' });
    // Yousef's check-in on 2 March is six working days old: no line yet.
    expect(lines.some((x) => x.recordId === planId('sdd'))).toBe(false);
    // Soonest needed first, among the lines standing alone.
    const top = lines.filter((x) => x.parentKey === null).map((x) => x.neededOn);
    expect(top).toEqual([...top].sort());
  });

  it('lists, as section 14.4 gives them, the lines of 10 March 2027, and what others owe us next', async () => {
    const { lines, next, clientId } = await l.api('layla').notHeard.list.query({ projectId: P });
    expect(lines.map(said)).toEqual(LINES_10_MARCH);
    expect(clientId).toBe(QAMAR);
    expect(next).toEqual([
      { kind: 'commitment', recordId: planId('hosting'), name: 'Production environment ready', on: '2027-05-13', party: 'Bayan Hosting' },
      { kind: 'commitment', recordId: planId('data'), name: 'Anonymised test data from the client', on: '2027-05-23', party: 'Qamar Health Cluster' },
    ]);
  });

  it('holds no person, and the co-manager reads the same lines', async () => {
    const forLayla = await l.api('layla').notHeard.list.query({ projectId: P });
    const text = JSON.stringify(forLayla);
    for (const word of await peopleWords()) expect([word, text.includes(word)]).toEqual([word, false]);
    expect(await l.api('hana').notHeard.list.query({ projectId: P })).toEqual(forLayla);
  });

  it('refuses everyone else, a direct call included', async () => {
    for (const who of ['yousef', 'omar', 'salma', 'rami', 'faris', 'maha', 'noura'] as const) {
      const e = await l.api(who).notHeard.list.query({ projectId: P }).catch((x: unknown) => x);
      expect([who, code(e)]).toEqual([who, 'FORBIDDEN']);
    }
  });

  it('says when each party outside our organisation last gave a word, to the managers alone', async () => {
    const words = await l.api('layla').notHeard.lastWords.query({ projectId: P });
    const kinds = new Map((await l.owner.query<{ id: string; kind: string }>('select id, kind::text as kind from party where project_id = $1', [P])).rows.map((r) => [r.id, r.kind]));
    expect(words.parties.map((p) => [kinds.get(p.id), p.on])).toEqual(expect.arrayContaining([['client', '2027-02-17'], ['vendor', '2027-03-03']]));
    expect(words.parties).toHaveLength(2);
    for (const who of ['yousef', 'omar', 'salma', 'rami'] as const) {
      const e = await l.api(who).notHeard.lastWords.query({ projectId: P }).catch((x: unknown) => x);
      expect([who, code(e)]).toEqual([who, 'FORBIDDEN']);
    }
  });

  it('counts no party gone quiet in the stakeholders ring while the client can owe nothing yet', async () => {
    const health = await l.api('layla').status.health.query({ projectId: P });
    const check = health.rings.find((r) => r.domain === 'stakeholders')!.checks.find((c) => c.key === 'parties_quiet')!;
    expect(check).toMatchObject({ state: 'fine', count: 0 });
  });
});

describe('on 24 March 2027', () => {
  it('lists, as section 14.4 gives them, the lines of 24 March 2027', async () => {
    l.setToday('2027-03-24');
    const { lines } = await l.api('layla').notHeard.list.query({ projectId: P });
    expect(lines.map(said)).toEqual(LINES_24_MARCH);
  });

  it('counts the same things on the page, on Today with its "more", and on All my projects', async () => {
    const { lines } = await l.api('layla').notHeard.list.query({ projectId: P });
    const digest = await l.api('layla').today.project.query({ projectId: P });
    expect(notHeardCount(lines)).toBe(7);
    expect(notHeardOnToday(lines).length + notHeardMoreThanToday(lines)).toBe(7);
    expect(digest.notHeard!.lines.map((x) => x.key)).toEqual(notHeardOnToday(lines).map((x) => x.key));
    expect(digest.notHeard!.lines.length + digest.notHeard!.more).toBe(7);
  });

  it('Yousef’s line appears; Layla asks for word; Yousef reads it once beside the commitment; his check-in clears both', async () => {
    l.setToday('2027-03-24');
    const key = `commitment:${planId('sdd')}`;
    const before = await l.api('layla').notHeard.list.query({ projectId: P });
    expect(before.lines.find((x) => x.key === key)).toMatchObject({ lastWordOn: '2027-03-02', ask: 'owner', asked: null });
    await l.api('layla').notHeard.askForWord.mutate({ projectId: P, key });
    expect((await l.api('layla').notHeard.list.query({ projectId: P })).lines.find((x) => x.key === key)!.asked).toEqual({ on: '2027-03-24' });
    const e = await l.api('hana').notHeard.askForWord.mutate({ projectId: P, key }).catch((x: unknown) => x);
    expect(code(e)).toBe('BAD_REQUEST');
    expect(await l.api('yousef').notHeard.mine.query({ projectId: P })).toEqual([
      { id: expect.any(String), taskId: planId('sdd'), askedBy: 'Layla Haddad', askedOn: '2027-03-24' },
    ]);
    expect(await l.api('hana').notHeard.mine.query({ projectId: P })).toEqual([]);
    await l.api('yousef').commitments.checkIn.mutate({ projectId: P, taskId: planId('sdd'), personId: DEMO.people.yousef, confidence: 'likely', percent: 70 });
    expect(await l.api('yousef').notHeard.mine.query({ projectId: P })).toEqual([]);
    expect((await l.api('layla').notHeard.list.query({ projectId: P })).lines.some((x) => x.key === key)).toBe(false);
  });

  it('asks about the client’s review once both of our designs are done, and counts its records under one line', async () => {
    const tasks = (await l.api('layla').plan.get.query({ projectId: P })).tasks.filter((t) => t.id === planId('sdd') || t.id === planId('ux'));
    await l.api('layla').plan.setProgressMany.mutate({ projectId: P, tasks: tasks.map((t) => ({ taskId: t.id, version: t.version, status: 'done' as const })) });
    const { lines } = await l.api('layla').notHeard.list.query({ projectId: P });
    const at = lines.findIndex((x) => x.kind === 'party');
    expect(lines.slice(at, at + 4).map(said)).toEqual(CLIENT_LINES);
    // The environments waited for the design document too.
    expect(lines.slice(0, at).map((x) => x.name)).toEqual(['Set up development and test environments']);
    const digest = await l.api('layla').today.project.query({ projectId: P });
    expect(digest.notHeard!.lines.length + digest.notHeard!.more).toBe(notHeardCount(lines));
    expect(notHeardCount(lines)).toBe(lines.length - 3);
    const health = await l.api('layla').status.health.query({ projectId: P });
    const check = health.rings.find((x) => x.domain === 'stakeholders')!.checks.find((c) => c.key === 'parties_quiet')!;
    expect(check).toMatchObject({ state: 'attention', count: 1, items: [{ kind: 'party', id: QAMAR, name: 'Qamar Health Cluster', date: '2027-02-17' }] });
  });

  it('a message to Qamar Health Cluster names its records, reaches no one until approved and sent, then reads "Asked on"', async () => {
    const key = `party:${QAMAR}`;
    // The co-manager prepares it; only the project manager approves it.
    const { outgoingId } = await l.api('hana').notHeard.askForWord.mutate({ projectId: P, key });
    const message = await l.api('hana').notHeard.message.query({ id: outgoingId! });
    expect(message).toMatchObject({ status: 'draft', party: { id: QAMAR, name: 'Qamar Health Cluster' }, canApprove: false, project: 'Qamar patient portal', from: 'Layla Haddad' });
    expect(message.title).toMatch(/^Qamar patient portal: \w+ things? we need from you$/);
    expect(message.records.map((r) => r.name)).toContain('Client review of the design');
    expect((await l.api('salma').outgoing.list.query({ projectId: P, view: 'sent' })).some((d) => d.id === outgoingId)).toBe(false);
    expect((await l.api('layla').notHeard.list.query({ projectId: P })).lines.find((x) => x.key === key)!.asked).toEqual({ prepared: '2027-03-24' });
    const forLayla = await l.api('layla').notHeard.message.query({ id: outgoingId! });
    expect(forLayla.canApprove).toBe(true);
    const approved = await l.api('layla').notHeard.approveMessage.mutate({ id: outgoingId!, version: forLayla.version });
    await l.api('layla').notHeard.markMessageSent.mutate({ id: outgoingId!, version: approved.version, sentOn: '2027-03-24' });
    expect((await l.api('layla').notHeard.list.query({ projectId: P })).lines.find((x) => x.key === key)!.asked).toEqual({ on: '2027-03-24' });
  });

  it('one answer settles a party’s line with everything beneath it, and is taken back whole', async () => {
    const layla = l.api('layla');
    const read = async () => (await layla.notHeard.list.query({ projectId: P })).lines;
    const before = await read();
    const key = `party:${QAMAR}`;
    const group = before.filter((x) => x.key === key || x.parentKey === key).map((x) => x.key);
    expect(group.length).toBeGreaterThan(1);
    const { answerIds } = await layla.notHeard.answer.mutate({ projectId: P, key, answer: 'heard', how: 'phone' });
    expect(answerIds).toHaveLength(group.length);
    expect((await read()).filter((x) => group.includes(x.key))).toEqual([]);
    expect(code(await l.api('hana').notHeard.takeBack.mutate({ projectId: P, answerIds }).catch((x: unknown) => x))).toBe('FORBIDDEN');
    expect(code(await l.api('yousef').notHeard.takeBack.mutate({ projectId: P, answerIds }).catch((x: unknown) => x))).toBe('FORBIDDEN');
    await layla.notHeard.takeBack.mutate({ projectId: P, answerIds });
    // The message to Qamar went before the answer, and it stands again with its line.
    expect(await read()).toEqual(before);
  });

  it('is taken back whole though a part of it went back on its own before, and not when all of it has', async () => {
    const layla = l.api('layla');
    const read = async () => (await layla.notHeard.list.query({ projectId: P })).lines;
    const before = await read();
    const { answerIds } = await layla.notHeard.answer.mutate({ projectId: P, key: `party:${QAMAR}`, answer: 'heard', how: 'phone' });
    const [first, ...others] = answerIds;
    expect(others.length).toBeGreaterThan(0);
    const back = (ids: string[]) => layla.notHeard.takeBack.mutate({ projectId: P, answerIds: ids });
    expect(await back([first!])).toEqual({ takenBack: [first] });
    expect(await back(answerIds)).toEqual({ takenBack: others });
    expect(await read()).toEqual(before);
    expect(code(await back(answerIds).catch((x: unknown) => x))).toBe('NOT_FOUND');
  });

  it('a day the word came is its last word, what was said stays with it, and a reason given after "Not needed" takes its place', async () => {
    const layla = l.api('layla');
    const read = async () => (await layla.notHeard.list.query({ projectId: P })).lines;
    const before = await read();
    const [first, second] = before.filter((x) => x.parentKey === null && x.kind !== 'party' && !x.asked);
    const heard = await layla.notHeard.answer.mutate({ projectId: P, key: first!.key, answer: 'heard', how: 'phone', on: '2027-03-23', note: ' The second draft comes next week. ' });
    const reason = await layla.notHeard.answer.mutate({ projectId: P, key: second!.key, answer: 'not_needed' });
    const with_ = await layla.notHeard.answer.mutate({ projectId: P, key: second!.key, answer: 'not_needed', note: 'It moved into the next contract.', replaces: reason.answerIds });
    const kept = (await l.owner.query('select line_key, note, heard_on::text from not_heard_answer where id = any($1::uuid[]) order by line_key = $2 desc', [[...heard.answerIds, ...reason.answerIds, ...with_.answerIds], first!.key])).rows;
    expect(kept).toEqual([
      { line_key: first!.key, note: 'The second draft comes next week.', heard_on: '2027-03-23' },
      { line_key: second!.key, note: 'It moved into the next contract.', heard_on: null },
    ]);
    // Neither day is taken for a line that still stands.
    const refused = async (on: string) => (await layla.notHeard.answer.mutate({ projectId: P, key: `party:${QAMAR}`, answer: 'heard', how: 'phone', on }).catch((x: unknown) => x)) as { message: string };
    expect([(await refused('2027-03-25')).message, (await refused('2019-01-01')).message]).toEqual(['dateInFuture', 'beforeItBegan']);
    l.setToday('2027-04-08');
    expect((await read()).find((x) => x.key === first!.key)).toMatchObject({ lastWordOn: '2027-03-23', heard: { on: '2027-03-23', how: 'phone', note: 'The second draft comes next week.' } });
    l.setToday('2027-03-24');
    await layla.notHeard.takeBack.mutate({ projectId: P, answerIds: [...heard.answerIds, ...with_.answerIds] });
    expect(await read()).toEqual(before);
  });

  it('"We heard" quiets a line for 10 working days; "Not needed" closes it; both are kept with who answered', async () => {
    const { lines } = await l.api('layla').notHeard.list.query({ projectId: P });
    const [first, second] = lines.filter((x) => x.parentKey === null && x.kind !== 'party' && !x.asked);
    expect(first && second).toBeTruthy();
    await l.api('layla').notHeard.answer.mutate({ projectId: P, key: first!.key, answer: 'heard', how: 'phone' });
    await l.api('hana').notHeard.answer.mutate({ projectId: P, key: second!.key, answer: 'not_needed' });
    const after = (await l.api('layla').notHeard.list.query({ projectId: P })).lines.map((x) => x.key);
    expect(after).not.toContain(first!.key);
    expect(after).not.toContain(second!.key);
    const kept = (await l.owner.query('select line_key, answer, answered_by from not_heard_answer where project_id = $1 and answer <> $2 order by answered_at', [P, 'asked'])).rows;
    expect(kept).toEqual([
      { line_key: first!.key, answer: 'heard', answered_by: DEMO.users.layla.id },
      { line_key: second!.key, answer: 'not_needed', answered_by: DEMO.users.hana.id },
    ]);
    // Ten working days on, the heard line returns.
    l.setToday('2027-04-08');
    expect((await l.api('layla').notHeard.list.query({ projectId: P })).lines.map((x) => x.key)).toContain(first!.key);
  });
});
