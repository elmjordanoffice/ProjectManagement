/**
 * The demo's questions for the sponsor (docs/reports-and-sponsor.md section 18.1, item 1): two
 * decisions addressed to Omar Saleh, asked by Layla Haddad on Tuesday 9 March 2027, one to approve and
 * one escalated. Fictional demo data, written for the product like the demo contract and plan. The
 * figures they cite are the seed's own: the integration with the hospital information system takes
 * 40 working days in the plan and 35 in the baseline (packages/db/seed/plan.ts), and section 5 of the
 * solution design waits for the interface specification (Yousef Karim's comment on Write the solution
 * design document). Nothing is decided yet.
 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import type { DecisionOption } from '@almodeer/domain';
import { planId } from './plan';

/** Deterministic ids, so reseeding keeps links in the app stable. */
export function sponsorId(key: string): string {
  const h = createHash('sha256').update(`almodeer-demo-sponsor:${key}`).digest('hex');
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `01a2309e-${h.slice(0, 4)}-7${h.slice(5, 8)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** The choices of a question to the sponsor, worded by code in the reader's language from their ids. */
const choices = (ids: string[]): DecisionOption[] => ids.map((id) => ({ id, label: id, origin: 'code', consequence: null }));

export const SPONSOR_QUESTIONS = [
  {
    key: 'second-developer',
    asks: 'approve',
    question: 'Add a second developer to the integration with the hospital information system for eight weeks.',
    why: 'The integration now needs 40 working days, against 35 in the baseline.',
    task: 'his',
    decideBy: '2027-03-15',
    options: choices(['approve', 'decline']),
  },
  {
    key: 'interface-specification',
    asks: 'escalate',
    question: 'Ask Qamar for the interface specification of the hospital information system.',
    why: 'Section 5 of the solution design, the integration design, waits for it.',
    task: 'sdd',
    decideBy: '2027-03-24',
    options: choices(['take_on', 'back_to_project']),
  },
] as const;

/** The day Layla asked them, the day before the demo's pinned today. */
export const ASKED_ON = '2027-03-09';

export async function seedSponsor(
  client: pg.Client,
  ids: { org: string; project: string; users: { layla: string }; people: { omar: string } },
): Promise<void> {
  // A real timestamp a day back, as the plan's check-ins and comments carry, so anything done after seeding is newer.
  for (const q of SPONSOR_QUESTIONS) {
    await client.query(
      `insert into decision (id, org_id, project_id, kind, question, context, task_id, decide_by, options, raised_on, addressed_to_person_id, asks,
         asked_by, asked_at, created_by, created_at)
       values ($1, $2, $3, 'general', $4, $5, $6, $7, $8, $9, $10, $11, $12, now() - interval '1 day', $12, now() - interval '1 day')`,
      [
        sponsorId(`decision:${q.key}`),
        ids.org,
        ids.project,
        q.question,
        q.why,
        planId(q.task),
        q.decideBy,
        JSON.stringify(q.options),
        ASKED_ON,
        ids.people.omar,
        q.asks,
        ids.users.layla,
      ],
    );
  }
}
