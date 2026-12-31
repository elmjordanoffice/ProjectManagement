/**
 * What only a demo copy's image holds, beside the server's own bundle (Dockerfile, AI_PROVIDER=fixture):
 * Deputy's hand-written answers, and the program that adds the demo's samples (src/demoSamples.ts) with the
 * files they hold. A real image has none of it.
 */
import { build } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';
import { bundled } from './bundled';

await build({ ...bundled, entryPoints: { 'demo-fixtures': '../e2e/fixtures/index.ts', 'add-samples': 'scripts/add-samples.ts' }, outdir: 'dist' });

rmSync('dist/sample-files', { recursive: true, force: true });
for (const kept of ['archive', 'contracts', 'conversation', 'qlr-benefit-values.xlsx']) {
  cpSync(`../e2e/fixtures/${kept}`, `dist/sample-files/${kept}`, { recursive: true });
}
