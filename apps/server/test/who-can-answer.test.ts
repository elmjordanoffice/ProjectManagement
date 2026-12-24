/**
 * Somebody who was removed can't answer for their work any more (migration 0188, docs/delivery-and-agile.md section 4.7), and every page
 * knows it by one rule: what they own is still theirs by name; the manager writes down what they said, under the manager's own name;
 * the client is asked through somebody who is still there; and invited again they are the person they were. What the database refuses
 * is held in packages/db/test/who-can-answer.test.ts; the stand-up, the product owner and the team lead in standup.test.ts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { uuidv7 } from '@almodeer/domain';
import { code, message } from './helpers';
import { P, startLiving, stopLiving, type Living, type Who } from './living-setup';

let l: Living;
const YOUSEF = DEMO.people.yousef;
const remove = (who: Who) => l.api('maha').organisation.removeMember.mutate({ userId: DEMO.users[who].id });
/** This person as Team, the plan and the registers name them. */
const named = async (id: string) => ({
  team: (await l.api('layla').projects.people.query({ projectId: P })).parties.flatMap((party) => party.people).find((p) => p.id === id),
  plan: (await l.api('layla').plan.get.query({ projectId: P }))!.people.find((p) => p.id === id),
});
/** Yousef's own open work, and nobody else's. */
let work: string;
/** What he said in the team's channel, and the sheet that makes work of it. */
let said: string;
const sheet = async (kind: 'commitment' | 'decision') => {
  const { draft, speaker } = await l.api('layla').conversationRecords.prefill.query({ projectId: P, messageId: said, proposalId: null, kind });
  return { speaker: speaker?.name, fields: draft.fields };
};
const checkIn = (who: Who) => l.api(who).commitments.checkIn.mutate({ projectId: P, taskId: work, personId: YOUSEF, confidence: 'likely' });

beforeAll(async () => {
  l = await startLiving();
  work = (
    await l.owner.query(
      `select t.id from plan_task t join task_assignment a on a.task_id = t.id
       where t.project_id = $1 and a.person_id = $2 and t.percent_complete < 100 and not exists (select 1 from plan_task c where c.parent_id = t.id)
         and (select count(*) from task_assignment b where b.task_id = t.id) = 1 order by t.id limit 1`,
      [P, YOUSEF],
    )
  ).rows[0].id as string;
  said = (await l.api('yousef').conversation.post.mutate({ projectId: P, channelId: null, id: uuidv7(), words: 'I will send the clinic list by Sunday.', files: [], records: [] })).id;
}, 180_000);
afterAll(() => stopLiving(l));

describe('somebody on the project with an account', () => {
  it('answers for their own work', async () => {
    const { team, plan } = await named(YOUSEF);
    expect([team, plan]).toEqual([expect.objectContaining({ hasAccount: true, onProject: true, projectRole: 'team' }), expect.objectContaining({ hasAccount: true, onProject: true })]);
    await expect(checkIn('layla')).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    expect(await sheet('commitment')).toMatchObject({ speaker: 'Yousef Karim', fields: { ownerPersonId: YOUSEF } });
    // And one without an account is on the project too, and is answered for.
    expect((await named(DEMO.people.dana)).plan).toMatchObject({ hasAccount: false, onProject: true });
  });
});

describe('once they are removed', () => {
  beforeAll(async () => {
    expect((await l.api('layla').matters.questions.query({ projectId: P })).for?.person).toEqual({ name: 'Salma Rahman', hasAccount: true });
    await remove('yousef');
    await remove('salma');
  });

  it('they own what is theirs, by name, and every page knows they aren’t on the project', async () => {
    const { team, plan } = await named(YOUSEF);
    expect(team).toMatchObject({ name: 'Yousef Karim', hasAccount: false, onProject: false, projectRole: null });
    expect(plan).toMatchObject({ name: 'Yousef Karim', hasAccount: false, onProject: false });
    const read = (await l.api('layla').plan.get.query({ projectId: P }))!;
    expect(JSON.stringify(read.tasks.find((t) => t.id === work))).toContain(YOUSEF);
  });

  it('what they said in the team’s channel is still theirs, and the work made of it asks for somebody else', async () => {
    expect(await sheet('commitment')).toMatchObject({ speaker: 'Yousef Karim', fields: { ownerPersonId: null } });
    expect(await sheet('decision')).toMatchObject({ speaker: 'Yousef Karim', fields: { involved: [] } });
  });

  it('the manager writes down what they said, and the check-in says who did', async () => {
    await expect(checkIn('yousef')).rejects.toSatisfy((e) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? ''));
    await expect(checkIn('omar')).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await checkIn('layla');
    const said = (await l.api('layla').tasks.activity.query({ taskId: work })).items.findLast((e) => e.kind === 'checkin');
    expect(said).toMatchObject({ personName: 'Yousef Karim', confidence: 'likely', recordedBy: 'Layla Haddad' });
  });

  it('the client is asked through somebody who is still there', async () => {
    expect((await l.api('layla').matters.questions.query({ projectId: P })).for?.person).toEqual({ name: 'Khalid Mansour', hasAccount: false });
  });

  it('they are invited again as anybody who isn’t there, and are the person they were', async () => {
    const people = async () => (await l.api('layla').projects.people.query({ projectId: P })).parties.flatMap((party) => party.people.map((p) => p.id)).sort();
    const before = await people();
    const { id } = await l.api('layla').invitations.create.mutate({ projectId: P, email: DEMO.users.yousef.email, orgRole: 'member', projectRole: 'team', partyId: DEMO.partyUs });
    await l.api('yousef').invitations.accept.mutate({ id });
    expect(await people()).toEqual(before);
    expect((await named(YOUSEF)).team).toMatchObject({ hasAccount: true, onProject: true, projectRole: 'team' });
    await expect(checkIn('layla')).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await checkIn('yousef');
    // Once they are there, a second invitation is refused.
    await expect(
      l.api('layla').invitations.create.mutate({ projectId: P, email: DEMO.users.yousef.email, orgRole: 'member', projectRole: 'team', partyId: DEMO.partyUs }),
    ).rejects.toSatisfy((e) => message(e) === 'alreadyMember');
  });
});
