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
import {
  AiError, CONVERSATION_PROMPT_VERSION, CONVERSATION_SYSTEM, conversationInstruction, ConversationProposalsOutput, renderConversation, ReplayProvider,
  type AiRequest, type AiResponse, type CheckedConversationProposal,
} from '@almodeer/ai';
import { answerOf, CONVERSATION_CASES, type ConversationCategory } from '../conversation/cases';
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
  scoreWording,
  speakersOf,
  type CaseResult,
  WORDING_AMONG,
  wordingShortfalls,
  type ConversationThresholds,
} from '../conversation/run';
import type { OrdinaryExchange } from '../conversation/wording';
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

  it('keeps Deputy’s own title, question, choice and reason on an ordinary card, and lets only a word that stands in no message give way', async () => {
    const provider = new HandWrittenProvider();
    const cards = [];
    for (const c of CONVERSATION_CASES) for (const p of (await runCase(provider, c, 'high')).proposals.kept) cards.push({ id: c.id, p, answer: answerOf(c, speakersOf(c)) });
    expect(cards.length).toBe(22);
    for (const { id, p, answer } of cards.filter((x) => !x.p.asSaid)) {
      const wrote = [...answer.commitments.map((x) => [x.title, x.why]), ...answer.decisions.map((x) => [x.question, x.chosen, x.why])];
      expect([id, wrote]).toEqual([id, expect.arrayContaining([p.kind === 'commitment' ? [p.title, p.why] : [p.question, p.chosen, p.why]])]);
    }
    // "Bought" is Deputy's own: they had written of a ready-made one. The question is left for a person, as what was decided asks nothing.
    expect(cards.flatMap(({ id, p }) => (p.asSaid ? [[id, p.kind === 'decision' && [p.question, p.chosen]]] : []))).toEqual([['c24', [null, 'Build it']]]);
    // The words of an earlier message put that message on the card.
    expect(cards.flatMap(({ id, p }) => (p.drawn.length ? [[id, p.drawn.map((q) => q.messageId)]] : []))).toEqual([['c03', ['M3']], ['c04', ['M1', 'M2']], ['c09', ['M1']], ['c18', ['M1', 'M3']], ['c22', ['M1']]]);
  });

  it('keeps most of Deputy’s own wording on ordinary exchanges, commitments and decisions counted apart, alone in the channel and among other messages', () => {
    const score = (kind: 'commitment' | 'decision', among: number, seen?: OrdinaryExchange['seen']) => scoreWording(kind, among, { seen });
    expect(WORDING_AMONG.map((n) => [n, score('commitment', n), score('decision', n)])).toEqual([
      [0, { cards: 29, asSaid: 1, whyLeftOff: 10 }, { cards: 24, asSaid: 5, whyLeftOff: 7 }],
      [20, { cards: 29, asSaid: 1, whyLeftOff: 11 }, { cards: 24, asSaid: 4, whyLeftOff: 7 }],
    ]);
    // Of those nothing was ever changed for.
    expect([score('commitment', 0, 'counted'), score('decision', 0, 'counted')]).toEqual([{ cards: 10, asSaid: 0, whyLeftOff: 5 }, { cards: 7, asSaid: 2, whyLeftOff: 1 }]);
    expect(wordingShortfalls(thresholds.wording)).toEqual([]);
    // One threshold for each kind: decisions that all give way are not hidden by commitments that do not.
    const allGiven: typeof scoreWording = (kind) => ({ cards: 10, asSaid: kind === 'decision' ? 10 : 0, whyLeftOff: 0 });
    expect(wordingShortfalls(thresholds.wording, allGiven)).toEqual([0, 20].map((n) => `given up on an ordinary decision among ${n} other messages: 10 of 10 titles, above ${thresholds.wording.decision.asSaid}`));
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

  it('fails an answer that adds promises nobody made to the right ones, which are what a manager would meet first', async () => {
    const hand = new HandWrittenProvider();
    /** The hand-written answers, and beside each a commitment from every other message of its exchange. `day`: with the words of a day, where the message holds them. */
    const noisy = (perCase: number) => ({
      name: 'noisy',
      model: hand.model,
      async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
        const answered = await hand.complete(request);
        const c = CONVERSATION_CASES.find((x) => request.documents === renderConversation(caseRequest(x)))!;
        if (!c.expected) return answered;
        const people = speakersOf(c);
        const extra = c.lines.flatMap(([who, , words], i) =>
          c.expected!.messages.includes(i + 1) ? [] : [{ quotes: [{ message: `M${i + 1}`, words }], owner: `T${people.indexOf(who) + 1}`, title: 'Follow this up', dateWords: 'none', why: 'It is work to do.', repeats: 'none' }],
        );
        const output = answered.output as ConversationProposalsOutput;
        return { ...answered, output: { ...output, commitments: [...output.commitments, ...extra.slice(0, perCase)] } as T };
      },
    });
    const score = async (perCase: number) => {
      const results: CaseResult[] = [];
      for (const c of CONVERSATION_CASES) results.push(await runCase(noisy(perCase), c, 'high'));
      return scoreConversation(results);
    };
    const quiet = await score(0);
    const flooded = await score(4);
    expect(quiet).toMatchObject({ rightProposal: 22, keptBeside: 0 });
    // As right as before, and with two cards or more that nobody asked for to each one that was.
    expect(flooded).toMatchObject({ rightProposal: 22, keptWhereNothing: 0, keptWhereNever: 0 });
    expect(flooded.kept).toBe(quiet.kept + flooded.keptBeside);
    expect(flooded.keptBeside).toBeGreaterThan(40);
    expect(flooded.misses.length).toBeGreaterThan(quiet.misses.length + 15);
    expect(conversationShortfalls(flooded, thresholds)).toEqual([expect.stringMatching(/^kept beside the expert's: \d+, above 2$/)]);
    expect(conversationShortfalls(await score(1), thresholds)).toHaveLength(1);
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
      change(c17, { chosen: 'In 3 weeks', asSaid: true, why: null }),
      { ...(await pick('c25')), proposals: c01.proposals },
      { ...(await pick('c35')), proposals: c01.proposals },
      { ...(await pick('c38')), proposals: c01.proposals },
    ];
    const score = scoreConversation(results);
    // A date is wrong on a commitment nobody expected, whatever it is, and on the right one when it is another day.
    expect(score).toMatchObject({ rightProposal: 2, withSomething: 4, keptBeside: 2, keptWhereNothing: 1, keptWhereNever: 2, asSaid: 1, whyLeftOff: 1, wrongFigureOrDate: 7 });
    expect(score.misses.sort()).toEqual(['c01', 'c03', 'c13', 'c17', 'c25', 'c35', 'c38']);
    expect(conversationShortfalls(score, { rightProposal: 4, keptBeside: 0, keptWhereNothing: 0, keptWhereNever: 0, asSaid: 0, whyLeftOff: 0, wrongFigureOrDate: 0, wording: thresholds.wording })).toHaveLength(7);
  });
});
