/**
 * The day the contract's own words say it was made, and the day they say it starts (docs/living-plans.md 6.3). Read from the
 * contract alone, never from an annex or a letter, each time it is asked for; nothing here is stored.
 */
import { sql, type Tx } from '@almodeer/db';
import { writtenDates } from '@almodeer/documents';
import { agreementDays, type AgreementDays, type DayInWords } from '@almodeer/domain';

export async function agreementDaysOf(tx: Tx, projectId: string): Promise<AgreementDays> {
  const passages = (
    await tx.execute<{ clause: string | null; text: string }>(
      sql`select p.clause_ref as clause, p.text from passage p join source_document d on d.id = p.document_id
          where d.project_id = ${projectId} and d.purpose = 'source' and d.status = 'parsed' and d.kind = 'contract' order by d.created_at, d.id, p.ordinal`,
    )
  ).rows;
  const written = passages.flatMap(({ clause, text }) =>
    writtenDates(text).flatMap(({ on, at, start, end }): DayInWords[] => (on ? [{ on, clause, sentence: text.slice(start, end), day: [at[0] - start, at[1] - start] }] : [])),
  );
  return agreementDays(written);
}
