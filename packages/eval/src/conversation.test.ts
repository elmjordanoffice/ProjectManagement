/**
 * The project conversation's evaluation set in CI (docs/conversation.md section 12.4): its shape, the recordings
 * replayed against the thresholds, the guard that a change to the prompt or the schema fails until a live run
 * records again (and that re-recording the hand-written stand-ins cannot satisfy it), and the score counting
 * what falls short. The recordings are the hand-written stand-ins until a live run records the model's
 * (`pnpm --filter @almodeer/eval conversation:record`, with ANTHROPIC_API_KEY and AI_MODEL).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AiError, CONVERSATION_PROMPT_VERSION, CONVERSATION_SYSTEM, conversationInstruction, ConversationProposalsOutput, renderConversation, ReplayProvider, type CheckedConversationProposal } from '@almodeer/ai';
import { CONVERSATION_CASES, type ConversationCategory } from '../conversation/cases';
import {
  caseRequest,
  CONVERSATION_RECORDINGS,
  conversationFingerprint,
  conversationShortfalls,
  handWrittenRefusal,
  HandWrittenProvider,
  nextRecordedWith,
  recordedWith,
  recordingCount,
  runCase,
  scoreConversation,
  type CaseResult,
  type ConversationThresholds,
} from '../conversation/run';
import { ROOT } from './run';

const thresholds = (JSON.parse(readFileSync(path.join(ROOT, 'thresholds.json'), 'utf8')) as { conversation: ConversationThresholds }).conversation;

describe('the project conversation’s evaluation set', () => {
  it('holds 40 exchanges of 3 to 12 messages, 20 in English and 20 in Arabic, 8 of them mixing the two, with what an expert would propose', () => {
    expect(new Set(CONVERSATION_CASES.map((c) => c.id)).size).toBe(40);
    const of = (language: 'en' | 'ar') => CONVERSATION_CASES.filter((c) => c.language === language).length;
    expect([of('en'), of('ar'), CONVERSATION_CASES.filter((c) => c.mixed).length]).toEqual([20, 20, 8]);
    const count = (...categories: ConversationCategory[]) => CONVERSATION_CASES.filter((c) => categories.includes(c.category)).length;
    expect([count('commitment', 'agreed'), count('agreed'), count('decision'), count('nothing'), count('someone_else'), count('personal')]).toEqual([16, 4, 8, 10, 3, 3]);
    for (const c of CONVERSATION_CASES) {
      expect([c.id, c.lines.length >= 3 && c.lines.length <= 12]).toEqual([c.id, true]);
      const latin = c.lines.some((l) => /[a-z]{2}/i.test(l[2]));
      const arabic = c.lines.some((l) => /\p{Script=Arabic}{2}/u.test(l[2]));
      expect([c.id, latin && arabic, c.language === 'ar' ? arabic : latin]).toEqual([c.id, c.mixed ?? false, true]);
      // An expert's commitment is owed by a person who said one of the messages it rests on.
      expect([c.id, c.expected?.kind ?? null]).toEqual([c.id, c.category === 'decision' ? 'decision' : ['commitment', 'agreed'].includes(c.category) ? 'commitment' : null]);
      if (c.expected?.kind === 'commitment') expect(c.expected.messages.map((n) => c.lines[n - 1]![0])).toContain(c.expected.owner);
      for (const [i, line] of c.lines.entries()) if (line[3]) expect([c.id, line[3] <= i]).toEqual([c.id, true]);
    }
    expect(Math.max(...CONVERSATION_CASES.map((c) => c.lines.length))).toBe(12);
  });

  it('has hand-written stand-ins the checks keep, except the six written to be dropped', async () => {
    const provider = new HandWrittenProvider();
    const dropped: [string, string][] = [];
    for (const c of CONVERSATION_CASES) for (const why of (await runCase(provider, c, 'high')).proposals.dropped) dropped.push([c.id, why]);
    expect(dropped).toEqual([
      ['c11', 'date_words'],
      ['c20', 'person'],
      ['c27', 'quote'],
      ['c35', 'owner'],
      ['c36', 'unsupported_value'],
      ['c37', 'owner'],
    ]);
  });

  it('replays its recordings and meets the thresholds', async () => {
    const recorded = recordedWith();
    expect(recorded).not.toBeNull();
    const provider = new ReplayProvider(recorded!.model, CONVERSATION_RECORDINGS);
    const results: CaseResult[] = [];
    for (const c of CONVERSATION_CASES) results.push(await runCase(provider, c, 'high'));
    expect(conversationShortfalls(scoreConversation(results), thresholds)).toEqual([]);
  });

  it('finds no recording for a changed prompt or schema, and refuses to record the hand-written stand-ins again, so only a live run satisfies the guard', async () => {
    const recorded = recordedWith()!;
    const provider = new ReplayProvider(recorded.model, CONVERSATION_RECORDINGS);
    const c = CONVERSATION_CASES[0]!;
    const request = {
      task: 'propose_from_conversation',
      promptVersion: CONVERSATION_PROMPT_VERSION as string,
      system: CONVERSATION_SYSTEM,
      documents: renderConversation(caseRequest(c)),
      instruction: conversationInstruction(c.language),
      schema: ConversationProposalsOutput,
      effort: 'high' as const,
      maxTokens: 4000,
    };
    await expect(provider.complete(request)).resolves.toBeDefined();
    for (const changed of [
      { ...request, system: `${CONVERSATION_SYSTEM}\n7. Be brief.` },
      { ...request, promptVersion: `${request.promptVersion}-b` },
      { ...request, schema: ConversationProposalsOutput.extend({ extra: ConversationProposalsOutput.shape.decisions }) },
    ]) {
      const e = await provider.complete(changed).catch((x: unknown) => x);
      expect(e instanceof AiError && e.code).toBe('recording_missing');
    }
    // The stand-ins were recorded once, when the set was added; a second recording of them is refused.
    expect(recordingCount()).toBe(40);
    expect(handWrittenRefusal(recorded, recordingCount())).toMatch(recorded.handWritten ? /recorded once/ : /live run’s/);
    expect(handWrittenRefusal({ model: 'a-model', handWritten: false, fingerprint: 'f' }, 0)).toMatch(/live run’s/);
    expect(handWrittenRefusal(null, 0)).toBeNull();
    // Once a live run has recorded, its fingerprint holds the prompt and the schema it recorded for.
    if (recorded.fingerprint !== null) expect(recorded.fingerprint).toBe(await conversationFingerprint());
    else expect(recorded.handWritten).toBe(true);
  });

  it('lets only a live run move the fingerprint: re-recording the hand-written stand-ins keeps the old one', () => {
    const before = { model: 'a-model', handWritten: false, fingerprint: 'old' };
    const stand = { label: 'hand-written-conversation-eval', handWritten: true, fingerprint: 'new' };
    expect(nextRecordedWith(before, stand)).toEqual({ model: stand.label, handWritten: true, fingerprint: 'old' });
    expect(nextRecordedWith(null, stand)).toEqual({ model: stand.label, handWritten: true, fingerprint: null });
    expect(nextRecordedWith(before, { label: 'b-model', handWritten: false, fingerprint: 'new' })).toEqual({ model: 'b-model', handWritten: false, fingerprint: 'new' });
  });

  it('counts what falls short: the wrong person or message, one kept where there is nothing, one about someone else, a figure or a day no one said', async () => {
    const provider = new HandWrittenProvider();
    const pick = async (id: string) => runCase(provider, CONVERSATION_CASES.find((c) => c.id === id)!, 'high');
    const [c01, c03, c13, c17] = [await pick('c01'), await pick('c03'), await pick('c13'), await pick('c17')];
    const change = (r: CaseResult, over: Partial<CheckedConversationProposal>): CaseResult => ({ ...r, proposals: { ...r.proposals, kept: [{ ...r.proposals.kept[0]!, ...over } as CheckedConversationProposal] } });
    const results = [
      change(c01, { ownerPersonId: 'layla' }),
      change(c03, { due: '2027-03-14' }),
      // Agreed in a reply, both messages are its evidence.
      change(c13, { quotes: [{ messageId: 'M2', words: 'Yes, by Sunday.' }] }),
      change(c17, { chosen: 'In 3 weeks' }),
      { ...(await pick('c25')), proposals: c01.proposals },
      { ...(await pick('c35')), proposals: c01.proposals },
      { ...(await pick('c38')), proposals: c01.proposals },
    ];
    const score = scoreConversation(results);
    expect(score).toMatchObject({ rightProposal: 2, withSomething: 4, keptWhereNothing: 1, keptWhereNever: 2, wrongFigureOrDate: 2 });
    expect(score.misses.sort()).toEqual(['c01', 'c03', 'c13', 'c17', 'c25', 'c35', 'c38']);
    expect(conversationShortfalls(score, { rightProposal: 4, keptWhereNothing: 0, keptWhereNever: 0, wrongFigureOrDate: 0 })).toHaveLength(4);
  });
});
