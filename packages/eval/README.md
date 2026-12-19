# Evaluation sets

`pnpm --filter @almodeer/eval eval` runs the contract reading's set; `pnpm --filter @almodeer/eval ask`
runs Ask's (docs/knowledge-and-archive.md section 18.7); `pnpm --filter @almodeer/eval rehearsal` runs the
rehearsal room's and `pnpm --filter @almodeer/eval habit` "Suggest a habit"'s (docs/foresight.md section
13.3). Each replays recorded responses in CI, so they are fast, free and repeatable, and each scores
against `thresholds.json`.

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

## The rehearsal's recordings and the same guard

- `rehearsal` replays `rehearsal/recordings`: 40 hand-written cases (`rehearsal/cases.ts`), each a small
  fictional project's signs in English and in Arabic, asked through the same request and checks as the
  server's `rehearse_failures` job, scored against `thresholds.json` ("rehearsal", E99).
- `rehearsal/recordings/recorded-with.json` keeps the fingerprint of the prompt and the schema
  (`rehearsalFingerprint` in `rehearsal/run.ts`) that a **live** run last recorded. The replay, here and
  in CI (`src/rehearsal.test.ts`), fails when the current prompt or schema does not match it.
- Only `rehearsal:record`, with `ANTHROPIC_API_KEY` and `AI_MODEL`, moves the fingerprint, and only if
  the model meets the thresholds. `rehearsal:hand-written` re-records the hand-written stand-ins, which
  answer by each case's signs alone and keep the fingerprint as it was.
- The fingerprint now in `recorded-with.json` was set once, when the set was added, for the prompt the
  hand-written stand-ins were recorded against; no live run has been made yet, as no key is configured.

## "Suggest a habit"'s recordings and its guard

- `habit` replays `habit/recordings`: 20 hand-written cases (`habit/cases.ts`), each a small fictional
  private review's facts in English and in Arabic, asked through the same request and checks as the
  server's `suggest_habit` job, scored against `thresholds.json` ("habit"): every kept habit cites a fact,
  none names a person, and at least 16 of 20 are one of the habits an expert listed for the case (the
  fixed habit the suggestion names as the one it is, or is closest to).
- The hand-written stand-ins answer any prompt, so they are recorded **once, when the set is added**:
  `habit:hand-written` refuses once any recording is there, and refuses outright once a live run's are.
  A change to the prompt or the schema changes every recording's key, so the replay, here and in CI
  (`src/habit.test.ts`), finds no recording and fails, and the stand-ins cannot be recorded again to
  make it pass: only `habit:record`, with `ANTHROPIC_API_KEY` and `AI_MODEL`, makes new recordings, and
  only if the model meets the thresholds.
- `habit/recordings/recorded-with.json` keeps the fingerprint of the prompt and the schema
  (`habitFingerprint` in `habit/run.ts`) that a live run last recorded. It is `null`: no live run has been
  made, as no key is configured. Once a live run sets it, the replay and CI also fail whenever the
  current prompt and schema do not match it, as for Ask and the rehearsal.
