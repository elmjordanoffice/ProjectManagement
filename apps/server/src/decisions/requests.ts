/**
 * Recording a client request as received: the one place it is made, whoever asks for it. The scope guard calls
 * it (routers/changes.ts), and so do something a client's or vendor's person said, turned into a request from the
 * project conversation (conversationRecords/record.ts; docs/conversation.md section 6.2), and what the client said
 * at a sprint's review (routers/sprintReview.ts; docs/delivery-and-agile.md section 10.2). What the client's product
 * owner asks for in the app is recorded beside it, for them (section 13.3 there). Code sets the date
 * to assess it by from the contract's rule for requests and opens its decision with the three options it words;
 * Deputy, when set up, is asked to read it against the contract.
 */
import type { ChangeOrigin } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { requireManager } from '../access';
import { todayOf } from '../living/load';
import { latestRun } from '../reading/shared';
import { assessmentFor, requestOptions } from './changes';
import { queueDecisionJob } from './jobs';
import type { Acting } from './record';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

export interface NewRequest {
  projectId: string;
  request: string;
  receivedOn: string;
  fromPersonId: string | null;
  origin: ChangeOrigin;
  language: 'en' | 'ar';
}

export async function recordRequest(tx: Tx, who: Acting & { deputy: boolean }, input: NewRequest): Promise<{ id: string; number: number; assessBy: string | null }> {
  await requireManager(tx, input.projectId);
  const today = await todayOf(tx, input.projectId, who.pinned);
  if (input.receivedOn > today) throw bad('dateInFuture');
  const assess = await assessmentFor(tx, input.projectId, input.receivedOn);
  const change = (
    await tx.execute<{ id: string; number: number }>(
      sql`insert into change_request (id, org_id, project_id, number, origin, request, received_on, from_person_id, assess_by, assess_rule_id, created_by)
          values (app.uuidv7(), ${who.orgId}, ${input.projectId}, 1, ${input.origin}, ${input.request}, ${input.receivedOn}, ${input.fromPersonId},
                  ${assess?.on ?? null}, ${assess?.ruleId ?? null}, app.user_id())
          returning id, number`,
    )
  ).rows[0]!;
  const decision = (
    await tx.execute<{ id: string }>(
      sql`insert into decision (id, org_id, project_id, kind, question, change_request_id, decide_by, options, raised_on, created_by)
          values (app.uuidv7(), ${who.orgId}, ${input.projectId}, 'request', ${input.request.slice(0, 500)}, ${change.id}, ${assess?.on ?? null},
                  ${JSON.stringify(requestOptions(input.language))}::jsonb, ${today}, app.user_id())
          returning id`,
    )
  ).rows[0]!;
  // Deputy reads the request against the contract's reading; before the first reading there is nothing to read it against.
  if (who.deputy && (await latestRun(tx, input.projectId, true))) await queueDecisionJob(tx, who.orgId, 'check_request', decision.id, input.language);
  return { id: change.id, number: change.number, assessBy: assess?.on ?? null };
}

/**
 * The same for the client's product owner, who asks for something new in the app (routers/backlog.ts) and may read and
 * write neither a request nor a decision: the database records both for them, from their person, received today. They are
 * told that it was asked, and nothing of the date, the rule or the decision; Deputy's reading is asked for as the project
 * manager, whose it is.
 */
export async function askRequest(tx: Tx, who: { deputy: boolean }, input: { projectId: string; request: string; today: string; language: 'en' | 'ar' }): Promise<{ id: string }> {
  const assess = await assessmentFor(tx, input.projectId, input.today);
  const id = (
    await tx.execute<{ id: string }>(
      sql`select app.client_request(${input.projectId}, ${input.request}, ${input.today}::date, ${assess?.on ?? null}::date, ${assess?.ruleId ?? null}::uuid) as id`,
    )
  ).rows[0]!.id;
  await tx.execute(sql`select app.open_client_decision(${id}, ${JSON.stringify(requestOptions(input.language))}::jsonb, ${who.deputy})`);
  return { id };
}
