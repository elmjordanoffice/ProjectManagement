/**
 * Runs the evaluation set and fails if a score falls below its threshold or below the last
 * recorded baseline (docs/architecture.md section 5.3).
 *
 *   pnpm eval            replays recorded responses: fast, free, repeatable (CI)
 *   pnpm eval:record     calls the model, records every response, and writes the new baseline
 *   pnpm eval --live     calls the model without recording (the nightly check)
 *
 * Add contract ids to run part of the set. Settings: AI_MODEL, AI_EFFORT, ANTHROPIC_API_KEY.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { AiError, AnthropicProvider, EFFORTS, RecordingProvider, ReplayProvider, type AiProvider, type Effort } from '@almodeer/ai';
import { CONTRACT_ITEM_KINDS } from '@almodeer/domain';
import { evaluateContract, loadContracts, parseContract, RECORDINGS, ROOT, type ContractResult } from '../src/run';
import { shortfalls, summarise, type SetScore, type Thresholds } from '../src/score';

const args = process.argv.slice(2);
const record = args.includes('--record');
const live = args.includes('--live');
const only = args.filter((a) => !a.startsWith('--'));
const model = process.env.AI_MODEL?.trim() ?? '';
const effort = (process.env.AI_EFFORT?.trim() || 'high') as Effort;
if (!EFFORTS.includes(effort)) throw new Error(`AI_EFFORT must be one of ${EFFORTS.join(', ')}`);

const out = (line = '') => process.stdout.write(`${line}\n`);
const pct = (n: number) => `${(n * 100).toFixed(1)}%`.padStart(7);

if (!model) {
  out('AI_MODEL is not set. Set it in the environment to the model the recordings were made with, and run again.');
  process.exit(1);
}
if ((record || live) && !process.env.ANTHROPIC_API_KEY) {
  out('ANTHROPIC_API_KEY is not set. A live run needs it; add it to the environment and run again.');
  process.exit(1);
}
const provider: AiProvider = record ? new RecordingProvider(new AnthropicProvider(model), RECORDINGS) : live ? new AnthropicProvider(model) : new ReplayProvider(model, RECORDINGS);

const contracts = (await loadContracts()).filter((c) => only.length === 0 || only.includes(c.id));
const results: ContractResult[] = [];
const missing: string[] = [];
for (const contract of contracts) {
  const parsed = await parseContract(contract);
  try {
    results.push(await evaluateContract(provider, parsed, effort));
    out(`read ${contract.id}`);
  } catch (error) {
    if (error instanceof AiError && error.code === 'recording_missing') missing.push(contract.id);
    else throw error;
  }
}

if (missing.length > 0) {
  out();
  out(`No recorded responses for ${missing.length} of ${contracts.length} contracts (${missing.join(', ')}), for model ${model} at effort ${effort}.`);
  out('Recordings are made by a live run: set ANTHROPIC_API_KEY and run `pnpm --filter @almodeer/eval eval:record`.');
  out('A change to a prompt, a schema, a contract or the parser also needs new recordings.');
  process.exit(1);
}

const summary = summarise(results.map((r) => r.score));
out();
out(`Model ${model}, effort ${effort}, ${results.length} contracts`);
out(`${'kind'.padEnd(22)}expected  precision  recall`);
for (const k of CONTRACT_ITEM_KINDS) {
  const s = summary.kinds[k];
  out(`${k.padEnd(22)}${String(s.expected).padStart(8)}  ${pct(s.precision)}    ${pct(s.recall)}`);
}
out(`${'all items'.padEnd(22)}${''.padStart(8)}  ${pct(summary.precision)}    ${pct(summary.recall)}`);
out(`citation accuracy ${pct(summary.citationAccuracy)}   finding recall ${pct(summary.findingRecall)}`);
out();
for (const r of results) {
  const s = r.score;
  if (s.missed.length + s.extra.length + s.missedFindings.length + s.rejectedItems === 0) continue;
  out(`${r.id}: ${s.missed.length} missed, ${s.extra.length} extra, ${s.rejectedItems} rejected, ${s.missedFindings.length} findings missed`);
}

const thresholds = JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as Thresholds;
const baselineFile = path.join(ROOT, 'results', 'baseline.json');
const full = only.length === 0;
const baseline = full && !record && existsSync(baselineFile) ? (JSON.parse(readFileSync(baselineFile, 'utf8')) as { summary: SetScore }).summary : undefined;
const failures = full ? shortfalls(summary, thresholds, baseline) : [];

mkdirSync(path.join(ROOT, 'results'), { recursive: true });
const details = results.map((r) => ({ id: r.id, score: r.score, usage: r.reading.usage }));
writeFileSync(path.join(ROOT, 'results', 'latest.json'), `${JSON.stringify({ model, effort, summary, details }, null, 2)}\n`);
if (record && full) writeFileSync(baselineFile, `${JSON.stringify({ model, effort, recordedAt: new Date().toISOString(), summary }, null, 2)}\n`);

if (failures.length > 0) {
  out('The evaluation failed:');
  for (const f of failures) out(`- ${f}`);
  process.exit(1);
}
out(full ? 'The evaluation passed.' : 'Part of the set was run; thresholds apply to the whole set.');
