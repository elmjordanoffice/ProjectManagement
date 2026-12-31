/**
 * The responsibility matrix (docs/spaces-and-registers.md section 6.1; migration 0021): one letter,
 * R, A, C or I, per subject and person, where a subject is a deliverable, a Schedule task or an
 * activity named in words. The managers edit it; team members and the sponsor read every confirmed
 * letter; nobody else reads any. A confirmed deliverable is a row of the matrix whether or not it
 * has letters, so an empty row is never stored.
 */
import { RACI, subjectKey, type RaciLetter, type RaciLetterView, type RaciSubjectKind, type RegisterOrigin, type RegisterState } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { z } from 'zod';
import { requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { currentFacts, factById } from '../living/load';
import { peopleOf, personRef, registerRole } from '../registers/load';

const projectInput = z.object({ projectId: z.uuid() });
const subjectInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('deliverable'), factId: z.uuid() }),
  z.object({ kind: z.literal('task'), taskId: z.uuid() }),
  z.object({ kind: z.literal('activity'), activity: z.string().trim().min(1).max(200) }),
]);

type Row = {
  id: string; subject_kind: RaciSubjectKind; subject_key: string; subject: string; task_id: string | null; person_id: string; letter: RaciLetter;
  state: RegisterState; origin: RegisterOrigin; why: string | null; version: number;
};

async function readLetters(tx: Tx, projectId: string): Promise<Row[]> {
  return (
    await tx.execute<Row>(
      sql`select r.id, r.subject_kind, r.subject_key, coalesce(r.deliverable_fact_label, t.name, r.activity) as subject, r.task_id, r.person_id, r.letter,
                 r.state, r.origin, r.why, r.version
          from raci_assignment r left join plan_task t on t.id = r.task_id
          where r.project_id = ${projectId} and r.state <> 'set_aside'
          order by array_position(array['deliverable', 'task', 'activity'], r.subject_kind), subject, array_position(array['A', 'R', 'C', 'I'], r.letter), r.created_at, r.id`,
    )
  ).rows;
}

export const matrixRouter = router({
  /** The letters the reader may read: every confirmed one for the managers, team members and the sponsor, and the drafts for the managers. */
  letters: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      if (!role) return { canManage: false, letters: [] as RaciLetterView[], drafts: [] as RaciLetterView[] };
      const people = await peopleOf(tx, input.projectId);
      const view = (r: Row): RaciLetterView => ({
        id: r.id,
        subjectKind: r.subject_kind,
        subjectKey: r.subject_key,
        subject: r.subject,
        taskId: r.task_id,
        person: personRef(people, r.person_id) ?? { id: r.person_id, name: '', onProject: false },
        letter: r.letter,
        state: r.state,
        origin: r.origin,
        why: role === 'manager' ? r.why : null,
        version: r.version,
      });
      const rows = await readLetters(tx, input.projectId);
      return {
        canManage: role === 'manager',
        letters: rows.filter((r) => r.state === 'confirmed').map(view),
        drafts: rows.filter((r) => r.state === 'draft').map(view),
      };
    }),
  ),

  /**
   * A manager gives a person a letter on a subject, changes it or takes it away (null). The letter is
   * confirmed as theirs: a draft letter for the same person and subject is replaced.
   */
  setLetter: orgProcedure
    .input(projectInput.extend({ subject: subjectInput, personId: z.uuid(), letter: z.enum(RACI).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const s = input.subject;
        const fact = s.kind === 'deliverable' ? factById(await currentFacts(tx, input.projectId), s.factId, ['deliverable']).link : null;
        const key =
          s.kind === 'deliverable' ? subjectKey({ kind: 'deliverable', factKey: fact!.key }) : s.kind === 'task' ? subjectKey({ kind: 'task', taskId: s.taskId }) : subjectKey({ kind: 'activity', activity: s.activity });
        await tx.execute(
          sql`delete from raci_assignment where project_id = ${input.projectId} and subject_key = ${key} and person_id = ${input.personId} and state <> 'set_aside'`,
        );
        if (input.letter === null) return { id: null };
        const row = (
          await tx.execute<{ id: string }>(
            sql`insert into raci_assignment (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash, deliverable_fact_label,
                  task_id, activity, person_id, letter, state, origin, created_by)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${s.kind}, ${fact?.id ?? null}, ${fact?.key ?? null}, ${fact?.hash ?? null}, ${fact?.label ?? null},
                  ${s.kind === 'task' ? s.taskId : null}, ${s.kind === 'activity' ? s.activity : null}, ${input.personId}, ${input.letter}, 'confirmed', 'manager', app.user_id())
                returning id`,
          )
        ).rows[0]!;
        return { id: row.id };
      }),
    ),
});
