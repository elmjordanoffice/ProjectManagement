import { sql, type Tx } from '@almodeer/db';
import type { Locale } from '@almodeer/i18n';

/** What a message to the client or a vendor is written in: the contract's own language, and English while no contract is here. */
export async function contractLanguage(tx: Tx, projectId: string): Promise<Locale> {
  const contract = await tx.execute<{ language: Locale }>(
    sql`select language from source_document where project_id = ${projectId} and kind = 'contract' and language in ('en', 'ar') order by created_at, id limit 1`,
  );
  return contract.rows[0]?.language ?? 'en';
}
