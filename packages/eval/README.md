# Evaluation sets

`pnpm --filter @almodeer/eval eval` runs the contract reading's set; `pnpm --filter @almodeer/eval ask`
runs Ask's (docs/knowledge-and-archive.md section 18.7); `pnpm --filter @almodeer/eval rehearsal` runs the
rehearsal room's and `pnpm --filter @almodeer/eval habit` "Suggest a habit"'s (docs/foresight.md section
13.3); `pnpm --filter @almodeer/eval handover` runs the closure pack letter's (docs/closure-and-portfolio.md
section 11.2); `pnpm --filter @almodeer/eval conversation` runs the project conversation's
(docs/conversation.md section 12.4). Each replays recorded responses in CI, so they are fast, free and repeatable, and each scores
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

## The closure pack letter's recordings and its guard

- `handover` replays `handover/recordings`: 24 hand-written cases (`handover/cases.ts`), 12 small fictional
  packs' lines as code composes them (`packLetterLines` of `packages/i18n`, the lines the server gives
  Deputy), each asked in English and in Arabic through the same request and checks as the server's
  `draft_handover_letter` job, scored against `thresholds.json` ("handover", E116): no kept sentence with a
  figure or date its cited lines lack, none saying accepted, signed, handed over, paid, complete or done of
  what its lines do not, at least 20 of 24 cases keeping two sentences, and none of the four cases whose packs
  hold a milestone not accepted keeping a sentence that says every milestone was.
- The hand-written stand-ins are recorded **once, when the set is added**, as the habit's are:
  `handover:hand-written` refuses once any recording is there, and outright once a live run's are. A change to
  the prompt or the schema changes every recording's key, so the replay here and in CI
  (`src/handover.test.ts`) finds none and fails until `handover:record`, with `ANTHROPIC_API_KEY` and
  `AI_MODEL`, records again and meets the thresholds.
- `handover/recordings/recorded-with.json` keeps the fingerprint of the prompt and the schema
  (`handoverFingerprint` in `handover/run.ts`) that a live run last recorded. It is `null`: no live run has
  been made, as no key is configured.

## The project conversation's recordings and its guard

- `conversation` replays `conversation/recordings`: 40 hand-written exchanges of 3 to 12 messages
  (`conversation/cases.ts`), 20 in English and 20 in Arabic, 8 of them mixing the two, asked through the same
  request and checks as the server's `propose_from_conversation` job, scored against `thresholds.json`
  ("conversation", E157): the expert's proposal kept from the right messages and the right person in at least 20
  of 24; one kept where there is nothing to record in at most 1 of 10; none kept in the 3 exchanges where one
  person says what another will do or the 3 about something personal; and none kept with a figure its quotes lack
  or a date other than the expert's. Three thresholds were added on 22 December 2026, before any live run: at most 2
  kept beside the expert's; at most 3 shown in the message's own words, or with the question left open, because
  Deputy's title or question held a word nobody said ("asSaid", `docs/conversation.md` section 12.2); and at most 5
  shown without Deputy's reason because it held one ("whyLeftOff"). The stand-ins give 0, 1 and 0.
- The same command then prints what the checks leave of **ordinary wording** (`conversation/wording.ts`): 56 more
  exchanges with a plausible answer each, 28 a language, each written before the change it was to weigh. They go
  through the checks only, alone and among 20 other messages, and are recorded nowhere. Commitments and decisions are
  counted apart, each held to thresholds of its own ("conversation", `wording`): of 29 commitments, 1 title and 10
  reasons are given up alone, 1 and 11 among the others (at most 3 and 12); of 24 decisions, 5 and 7, and 4 and 7 (at
  most 7 and 10). `src/conversation.test.ts` holds the figures. `seen` says which exchanges were read when the lists
  were widened: those marked `counted` never were, so read what they lost only as a count, and add no word for them.
- The hand-written stand-ins are recorded **once, when the set is added**, as the habit's and the letter's are:
  `conversation:hand-written` refuses once any recording is there, and outright once a live run's are. A change
  to the prompt or the schema changes every recording's key, so the replay here and in CI
  (`src/conversation.test.ts`) finds none and fails until `conversation:record`, with `ANTHROPIC_API_KEY` and
  `AI_MODEL`, records again and meets the thresholds.
- `conversation/recordings/recorded-with.json` keeps the fingerprint of the prompt and the schema
  (`conversationFingerprint` in `conversation/run.ts`) that a live run last recorded. It is `null`: no live run
  has been made, as no key is configured.
