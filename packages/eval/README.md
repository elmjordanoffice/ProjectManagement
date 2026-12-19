# Evaluation sets

`pnpm --filter @almodeer/eval eval` runs the contract reading's set; `pnpm --filter @almodeer/eval ask`
runs Ask's (docs/knowledge-and-archive.md section 18.7). Both replay recorded responses in CI, so they are
fast, free and repeatable, and both score against `thresholds.json`.

## Ask's recordings and the "fails on change" guard

- `ask` replays `ask/recordings`. A recording is keyed by the model, the effort, the prompt version, the
  system prompt, the input and the output schema, so a change to any of them finds no recording.
- `ask/recordings/recorded-with.json` also keeps the fingerprint of Ask's prompts and schemas
  (`askFingerprint` in `ask/run.ts`) that a **live** run last recorded. The replay, here and in CI
  (`src/ask.test.ts`), fails when the current prompts and schemas do not match it.
- Only a live recording run moves the fingerprint: `ask:record`, with `ANTHROPIC_API_KEY` and `AI_MODEL`,
  which writes the recordings and the fingerprint only if the model meets the thresholds.
- `ask:hand-written` re-records the hand-written stand-ins of `ask/cases.ts`. They answer by the question's
  words alone, so they would pass against any prompt; re-recording them keeps the fingerprint as it was,
  and after a change to a prompt or a schema the replay and CI keep failing until a live run.
- The fingerprint now in `recorded-with.json` was set once, when this guard was added, for the prompts the
  hand-written stand-ins were recorded against; from then on only `ask:record` changes it.
