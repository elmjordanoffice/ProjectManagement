/**
 * Exports what a PM corrected, rejected or added while reviewing a reading, as candidate
 * expectations for the evaluation set ("corrections feed the evaluation set").
 *
 *   pnpm --filter @almodeer/eval corrections -- --user <id> --org <id> --project <id>
 *
 * It reads as that person, under row-level security (DATABASE_URL, the app role), so it sees only
 * what they may see. The file goes to packages/eval/corrections/, which is not committed: a real
 * client's contract text must not enter the repository. A correction joins the set only as a
 * fictional rewrite, or with the client's written permission.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { ROOT } from '../src/run';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  const value = i >= 0 ? process.argv[i + 1] : undefined;
  if (!value || !/^[0-9a-f-]{36}$/.test(value)) throw new Error(`--${name} <uuid> is required`);
  return value;
};
const user = arg('user');
const org = arg('org');
const project = arg('project');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query('begin');
  await client.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [user, org]);
  const rows = (
    await client.query(
      `select ci.kind, ci.review_status, ci.origin, ci.fields, ci.extracted_fields, ci.rejection_reason, ci.review_note,
              coalesce(json_agg(json_build_object('document', d.title, 'clause', p.clause_ref, 'quote', c.quote)) filter (where c.id is not null), '[]') as citations
       from contract_item ci
       left join citation c on c.subject_type = 'contract_item' and c.subject_id = ci.id
       left join passage p on p.id = c.passage_id
       left join source_document d on d.id = p.document_id
       where ci.project_id = $1 and (ci.review_status in ('corrected', 'rejected') or ci.origin = 'manual')
         and (ci.origin = 'manual' or ci.run_id = (select id from extraction_run where project_id = $1 and status = 'succeeded' order by finished_at desc nulls last limit 1))
       group by ci.id order by ci.kind, ci.ordinal`,
      [project],
    )
  ).rows;
  await client.query('rollback');
  const dir = path.join(ROOT, 'corrections');
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${project}-${new Date().toISOString().slice(0, 10)}.json`);
  writeFileSync(file, `${JSON.stringify({ project, exportedAt: new Date().toISOString(), corrections: rows }, null, 2)}\n`);
  process.stdout.write(`${rows.length} corrections written to ${file}\nThis file may contain client text. Do not commit it; rewrite any case you add to the set as fiction.\n`);
} finally {
  await client.end();
}
