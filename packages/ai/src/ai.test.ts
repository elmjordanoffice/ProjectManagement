import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AnthropicProvider, FALLBACK_BETA } from './anthropic';
import { aiFromEnv } from './config';
import { renderDocuments, type SourceDocument } from './prompts';
import { AiError, type AiProvider, type AiRequest, type AiResponse } from './provider';
import { RecordingProvider, ReplayProvider } from './replay';
import { describeItems, ExtractOutput, readDocuments, type ExtractOutput as Extracted } from './tasks';
import { factHash, itemKey, verifyCitations, verifyFindings, verifyItems, verifyQuestions, type Rejection } from './verify';

const DOCS: SourceDocument[] = [
  {
    id: 'doc-contract',
    title: 'Services agreement',
    kind: 'contract',
    language: 'en',
    passages: [
      { id: 'p-43', clauseRef: '4.3', heading: 'Deliverables', pageStart: 2, text: 'The release for user acceptance testing is due on 15 June 2027.' },
      { id: 'p-82', clauseRef: '8.2', heading: 'Fees and payment', pageStart: 3, text: 'The fee is payable in instalments: 10% on signature; 20% on acceptance of the solution design document.' },
      { id: 'p-83', clauseRef: '8.3', heading: 'Fees and payment', pageStart: 3, text: 'The Client shall pay each valid invoice within forty-five (45) days of receipt.' },
    ],
  },
  {
    id: 'doc-annex',
    title: 'Annex B',
    kind: 'annex',
    language: 'en',
    passages: [{ id: 'p-b2', clauseRef: 'B.2', heading: 'Milestones', pageStart: 1, text: 'M4 Release for user acceptance testing: 22 June 2027. M6 Go-live: 31 August 2027.' }],
  },
];

const rendered = renderDocuments(DOCS);

describe('renderDocuments', () => {
  it('gives every passage a short id, with its clause, heading and page', () => {
    expect([...rendered.passages.keys()]).toEqual(['P1', 'P2', 'P3', 'P4']);
    expect(rendered.text).toContain('[P1] Clause 4.3 · Deliverables · Page 2\nThe release for user acceptance testing is due on 15 June 2027.');
    expect(rendered.text).toContain('Document D2: "Annex B" (annex, English)');
    expect(renderDocuments(DOCS).text).toBe(rendered.text);
  });
});

describe('describeItems', () => {
  it('describes an item the same way whatever order its fields and citations come back in', () => {
    const rendered = renderDocuments(DOCS);
    const cite = (passageId: string) => ({ passageId, documentId: 'doc-contract', quote: 'x', start: 0, end: 1 });
    const fields = { trigger: 'Each valid invoice', amount: null, currency: null, percentage: null, daysToPay: 45 };
    const reordered = { daysToPay: 45, percentage: null, currency: null, amount: null, trigger: 'Each valid invoice' };
    const a = describeItems([{ kind: 'payment_term', fields, citations: [cite('p-82'), cite('p-83')], needsConfirmation: null }], rendered);
    const b = describeItems([{ kind: 'payment_term', fields: reordered, citations: [cite('p-83'), cite('p-82'), cite('p-83')], needsConfirmation: null }], rendered);
    expect(b).toBe(a);
    expect(a).toContain('[P2, P3]');
  });
});

describe('verifyItems', () => {
  const milestone = (date: string | null, quote: string, passage = 'P1') => ({
    kind: 'milestone' as const,
    fields: { title: 'Release for user acceptance testing', date, dateRule: null },
    citations: [{ passage, quote }],
  });

  it('keeps an item whose quote is in its passage, with the exact stored text and offsets', () => {
    const { items, rejected } = verifyItems([milestone('2027-06-15', 'release for user acceptance testing is due on 15 June 2027')], rendered);
    expect(rejected).toEqual([]);
    expect(items[0]!.citations).toEqual([{ passageId: 'p-43', documentId: 'doc-contract', quote: 'release for user acceptance testing is due on 15 June 2027', start: 4, end: 62 }]);
    expect(items[0]!.needsConfirmation).toBeNull();
  });

  it('rejects an item whose only quote is not in the passage it names', () => {
    const { items, rejected } = verifyItems([milestone('2027-06-15', 'release for user acceptance testing is due on 15 June 2027', 'P4')], rendered);
    expect(items).toEqual([]);
    expect(rejected).toMatchObject([{ subject: 'milestone', reason: 'quote_not_found' }]);
  });

  it('rejects quotes that are reworded, cut with an ellipsis, or name a passage that does not exist', () => {
    expect(verifyItems([milestone('2027-06-15', 'UAT release due 15 June 2027')], rendered).rejected[0]?.reason).toBe('quote_not_found');
    expect(verifyItems([milestone('2027-06-15', 'The release … is due on 15 June 2027')], rendered).rejected[0]?.reason).toBe('quote_elided');
    expect(verifyItems([milestone('2027-06-15', 'is due on 15 June 2027', 'P9')], rendered).rejected[0]?.reason).toBe('unknown_passage');
  });

  it('drops a bad citation but keeps the item when another citation holds, recording the dropped one', () => {
    const item = milestone('2027-06-15', 'is due on 15 June 2027');
    item.citations.push({ passage: 'P4', quote: 'this text is nowhere in the annex' });
    const { items, rejected } = verifyItems([item], rendered);
    expect(items[0]!.citations).toHaveLength(1);
    expect(rejected).toMatchObject([{ subject: 'citation', reason: 'quote_not_found' }]);
  });

  it('takes a quote that stops short of its own sentence’s date or days on to them, so the fact isn’t said to lack them', () => {
    const annex = milestone('2027-06-22', 'M4 Release for user acceptance testing', 'P4');
    const one = (fields: object, quote: string, passage: string) => verifyItems([{ ...annex, fields: { ...annex.fields, ...fields }, citations: [{ passage, quote }] }], rendered).items[0]!;
    const m4 = one({}, 'M4 Release for user acceptance testing', 'P4');
    expect([m4.needsConfirmation, m4.citations[0]!.quote]).toEqual([null, 'M4 Release for user acceptance testing: 22 June 2027']);
    expect(DOCS[1]!.passages[0]!.text.slice(m4.citations[0]!.start, m4.citations[0]!.end)).toBe(m4.citations[0]!.quote);
    // The next sentence's date isn't this one's.
    const wrong = one({ date: '2027-08-31' }, 'M4 Release for user acceptance testing', 'P4');
    expect([wrong.needsConfirmation, wrong.citations[0]!.quote]).toEqual(['date_not_in_quote', 'M4 Release for user acceptance testing']);

    const days = (daysToPay: number, quote: string, text: string) => {
      const own = renderDocuments([{ ...DOCS[0]!, passages: [{ id: 'p', clauseRef: '8.3', heading: null, pageStart: 1, text }] }]);
      const fields = { trigger: 'each invoice', amount: null, currency: null, percentage: null, daysToPay };
      const { needsConfirmation, citations } = verifyItems([{ kind: 'payment_term', fields, citations: [{ passage: 'P1', quote }] }], own).items[0]!;
      return [needsConfirmation, citations[0]!.quote];
    };
    expect(days(45, 'pay each valid invoice', 'The Client shall pay each valid invoice within forty-five (45) days of receipt.')).toEqual([null, 'pay each valid invoice within forty-five (45) days']);
    // Written in words alone, the days are there all the same.
    expect(days(30, 'pay each invoice within thirty days', 'The Customer shall pay each invoice within thirty days of receiving it.')).toEqual([null, 'pay each invoice within thirty days']);
    // A sentence that gives two periods leaves it to somebody which of them is meant.
    const two = 'The Client shall pay each invoice within 30 days, and the last one within 60 days.';
    expect(days(60, 'pay each invoice', two)).toEqual(['number_not_in_quote', 'pay each invoice']);
  });

  it('marks an item for confirmation when its number or date is not in the quote', () => {
    const wrongDate = verifyItems([milestone('2027-06-22', 'is due on 15 June 2027')], rendered).items[0]!;
    expect(wrongDate.needsConfirmation).toBe('date_not_in_quote');
    const payment = {
      kind: 'payment_term' as const,
      fields: { trigger: 'each valid invoice', amount: null, currency: null, percentage: null, daysToPay: 45 },
      citations: [{ passage: 'P2', quote: 'The fee is payable in instalments' }],
    };
    expect(verifyItems([payment], rendered).items[0]!.needsConfirmation).toBe('number_not_in_quote');
    payment.citations[0] = { passage: 'P3', quote: 'pay each valid invoice within forty-five (45) days' };
    expect(verifyItems([payment], rendered).items[0]!.needsConfirmation).toBeNull();
  });

  it('rejects impossible values and items without citations', () => {
    expect(verifyItems([milestone('2027-02-30', 'is due on 15 June 2027')], rendered).rejected[0]?.reason).toBe('invalid_value');
    expect(verifyItems([{ ...milestone('2027-06-15', ''), citations: [] }], rendered).rejected[0]?.reason).toBe('no_citation');
  });

  it('merges the same item cited twice into one item with both citations', () => {
    const a = milestone('2027-06-15', 'is due on 15 June 2027');
    const b = milestone('2027-06-15', 'The release for user acceptance testing');
    const { items } = verifyItems([a, b], rendered);
    expect(items).toHaveLength(1);
    expect(items[0]!.citations).toHaveLength(2);
  });
});

describe('verifyFindings and verifyQuestions', () => {
  it('accepts a contradiction only when it cites two passages that hold', () => {
    const contradiction = {
      kind: 'contradiction' as const,
      severity: 'high' as const,
      title: 'Two dates for the testing release',
      explanation: 'Clause 4.3 says 15 June; Annex B says 22 June.',
      citations: [
        { passage: 'P1', quote: 'is due on 15 June 2027' },
        { passage: 'P4', quote: 'M4 Release for user acceptance testing: 22 June 2027' },
      ],
    };
    expect(verifyFindings([contradiction], rendered).findings).toHaveLength(1);
    const oneSided = { ...contradiction, citations: [contradiction.citations[0]!] };
    expect(verifyFindings([oneSided], rendered).findings).toHaveLength(0);
  });

  it('keeps a question without citations, but not one whose citations all fail', () => {
    const q = { question: 'Who signs off the design on the client side?', why: 'Payment 2 depends on it.', citations: [] };
    expect(verifyQuestions([q], rendered).questions).toHaveLength(1);
    const bad = { ...q, citations: [{ passage: 'P2', quote: 'the Client project sponsor approves' }] };
    expect(verifyQuestions([bad], rendered).questions).toHaveLength(0);
  });
});

describe('a web or e-mail address in what is read from a contract', () => {
  const citations = [{ passage: 'P1', quote: 'is due on 15 June 2027' }];
  const read = (address: string, held = rendered) => [
    verifyItems([{ kind: 'scope', fields: { statement: `The release is accepted at ${address}`, boundary: 'included' }, citations }], held),
    verifyFindings([{ kind: 'ambiguity', severity: 'low', title: 'Where it is accepted', explanation: `Ask at ${address}`, citations }], held),
    verifyQuestions([{ question: `Did you confirm at ${address}?`, why: 'The contract is silent.', citations: [] }], held),
  ];

  it('is refused where the documents don’t hold it, whatever else the reading gives', () => {
    for (const address of ['https://example.com/accept', 'www.example.com', 'accept@example.com']) expect(read(address).map((r) => r.rejected.map((x) => x.reason)), address).toEqual([['invalid_value'], ['invalid_value'], ['invalid_value']]);
  });

  it('is kept where they do', () => {
    const held = renderDocuments([{ ...DOCS[0]!, passages: [...DOCS[0]!.passages, { id: 'p-99', clauseRef: '9.9', heading: 'Notices', pageStart: 4, text: 'Notices are sent to accept@example.com.' }] }]);
    expect(read('accept@example.com', held).map((r) => r.rejected)).toEqual([[], [], []]);
  });
});

describe('verifyCitations', () => {
  it('keeps a quote found word for word in its passage and records why the others were dropped', () => {
    const rejected: Rejection[] = [];
    const kept = verifyCitations(
      [
        { passage: 'p1', quote: 'is due on 15 June 2027' },
        { passage: 'P1', quote: 'is due on 16 June 2027' },
        { passage: 'P99', quote: 'is due on 15 June 2027' },
      ],
      rendered,
      rejected,
    );
    expect(kept.map((c) => c.quote)).toEqual(['is due on 15 June 2027']);
    expect(rejected.map((r) => r.reason)).toEqual(['quote_not_found', 'unknown_passage']);
  });
});

describe('factHash', () => {
  const term = { kind: 'payment_term' as const, fields: { trigger: 'Acceptance of the design', amount: null, currency: null, percentage: 20, daysToPay: null } };

  it('is the same whatever order the fields come in', () => {
    const reordered = { kind: 'payment_term' as const, fields: { daysToPay: null, percentage: 20, currency: null, amount: null, trigger: 'Acceptance of the design' } };
    expect(factHash(reordered)).toBe(factHash(term));
    expect(factHash(term)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('changes when a field changes', () => {
    const corrected = { ...term, fields: { ...term.fields, percentage: 25 } };
    expect(factHash(corrected)).not.toBe(factHash(term));
    expect(factHash({ ...term, fields: { ...term.fields, trigger: 'Acceptance of the design.' } })).not.toBe(factHash(term));
  });
});

describe('itemKey', () => {
  const term = { kind: 'payment_term' as const, fields: { trigger: 'Acceptance of the design', amount: null, currency: null, percentage: 20, daysToPay: null } };

  it('finds the same fact again whatever the order of its fields or the case of its words', () => {
    const reread = { kind: 'payment_term' as const, fields: { daysToPay: null, percentage: 20, currency: null, amount: null, trigger: 'ACCEPTANCE OF THE DESIGN' } };
    expect(itemKey(reread)).toBe(itemKey(term));
  });

  it('tells facts apart that differ in any field or in kind, so a link keeps the key of the fact as it was read', () => {
    // A correction changes the fields, not the key a link holds: links key on the fields as read
    // (extracted_fields), so a corrected fact is found again and shows as changed, never as gone.
    expect(itemKey({ ...term, fields: { ...term.fields, percentage: 25 } })).not.toBe(itemKey(term));
    expect(itemKey({ ...term, fields: { ...term.fields, trigger: 'Acceptance of the build' } })).not.toBe(itemKey(term));
    expect(itemKey({ kind: 'obligation' as const, fields: term.fields } as unknown as typeof term)).not.toBe(itemKey(term));
  });
});

/** A provider that answers from a fixed table, standing in for the model in pipeline tests. */
class TableProvider implements AiProvider {
  readonly name = 'table';
  readonly model = 'test-model';
  calls: AiRequest<unknown>[] = [];
  constructor(private answers: Record<string, unknown>) {}
  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    this.calls.push(request as AiRequest<unknown>);
    return { output: request.schema.parse(this.answers[request.task]), model: this.model, usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0 }, replayed: false };
  }
}

const EXTRACTED: Extracted = {
  scope: [],
  deliverables: [],
  acceptance_criteria: [],
  milestones: [
    { fields: { title: 'Release for user acceptance testing', date: '2027-06-15', dateRule: null }, citations: [{ passage: 'P1', quote: 'is due on 15 June 2027' }] },
    { fields: { title: 'M4 Release for user acceptance testing', date: '2027-06-22', dateRule: null }, citations: [{ passage: 'P4', quote: 'M4 Release for user acceptance testing: 22 June 2027' }] },
  ],
  payment_terms: [
    { fields: { trigger: 'signature', amount: null, currency: null, percentage: 10, daysToPay: null }, citations: [{ passage: 'P2', quote: '10% on signature' }] },
  ],
  penalties: [],
  obligations: [],
  parties: [],
  agreement: [],
};

const ANSWERS = {
  extract_contract: EXTRACTED,
  find_issues: {
    findings: [
      {
        kind: 'contradiction',
        severity: 'high',
        title: 'Two dates for the testing release',
        explanation: 'Clause 4.3 says 15 June 2027 and Annex B says 22 June 2027.',
        citations: [
          { passage: 'P1', quote: 'is due on 15 June 2027' },
          { passage: 'P4', quote: 'Release for user acceptance testing: 22 June 2027' },
        ],
      },
    ],
  },
  ask_questions: { questions: [{ question: 'Which date was agreed for the testing release?', why: 'Payment 3 and the test plan depend on it.', citations: [{ passage: 'P1', quote: 'is due on 15 June 2027' }] }] },
};

describe('readDocuments', () => {
  it('runs extraction, issues and questions over the same cached documents, passing verified results forward', async () => {
    const provider = new TableProvider(ANSWERS);
    const reading = await readDocuments(provider, DOCS, 'en', { effort: 'high' });
    expect(reading.items.map((i) => i.kind)).toEqual(['milestone', 'milestone', 'payment_term']);
    expect(reading.findings).toHaveLength(1);
    expect(reading.questions[0]!.citations[0]!.passageId).toBe('p-43');
    expect(reading.usage.inputTokens).toBe(30);
    expect(provider.calls.map((c) => c.task)).toEqual(['extract_contract', 'find_issues', 'ask_questions']);
    // One shared prefix: the same system text, documents and effort on every call.
    expect(new Set(provider.calls.map((c) => c.system + c.documents + c.effort)).size).toBe(1);
    expect(provider.calls[1]!.instruction).toContain('I1 milestone: Release for user acceptance testing');
    expect(provider.calls[2]!.instruction).toContain('F1 contradiction, high: Two dates for the testing release');
  });
});

describe('recordings', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'almodeer-rec-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('replays a recorded run exactly, and fails when the prompt or documents change', async () => {
    const recorder = new RecordingProvider(new TableProvider(ANSWERS), dir);
    const live = await readDocuments(recorder, DOCS, 'en', { effort: 'high' });
    expect(readdirSync(dir).sort()).toEqual(['ask_questions', 'extract_contract', 'find_issues']);

    const replay = new ReplayProvider('test-model', dir);
    const replayed = await readDocuments(replay, DOCS, 'en', { effort: 'high' });
    expect(replayed.items).toEqual(live.items);
    expect(replayed.replayed).toBe(true);

    const changed = [{ ...DOCS[0]!, title: 'Services agreement v2' }, DOCS[1]!];
    await expect(readDocuments(replay, changed, 'en', { effort: 'high' })).rejects.toMatchObject({ code: 'recording_missing' });
    await expect(readDocuments(replay, DOCS, 'en', { effort: 'max' })).rejects.toMatchObject({ code: 'recording_missing' });
  });
});

describe('aiFromEnv', () => {
  it('reads the provider, model and effort from the environment', () => {
    expect(aiFromEnv({})).toMatchObject({ available: false, reason: 'no_key', effort: 'high' });
    // The model comes only from AI_MODEL: no model id is written in the code.
    expect(aiFromEnv({ ANTHROPIC_API_KEY: 'test-key' })).toMatchObject({ available: false, reason: 'no_model' });
    const live = aiFromEnv({ ANTHROPIC_API_KEY: 'test-key', AI_MODEL: 'test-model', AI_EFFORT: 'xhigh' });
    expect(live).toMatchObject({ available: true, effort: 'xhigh' });
    if (live.available) expect([live.provider.name, live.provider.model]).toEqual(['anthropic', 'test-model']);
    expect(aiFromEnv({ AI_PROVIDER: 'replay', AI_RECORDINGS_DIR: '/tmp/x', AI_MODEL: 'other-test-model' })).toMatchObject({ available: true, provider: { name: 'replay', model: 'other-test-model' } });
    expect(aiFromEnv({ AI_PROVIDER: 'replay', AI_RECORDINGS_DIR: '/tmp/x' })).toMatchObject({ available: false, reason: 'no_model' });
    expect(aiFromEnv({ AI_PROVIDER: 'replay' })).toMatchObject({ available: false, reason: 'no_recordings_dir' });
    expect(aiFromEnv({ AI_PROVIDER: 'off', ANTHROPIC_API_KEY: 'k' })).toMatchObject({ available: false, reason: 'off' });
    expect(aiFromEnv({ ANTHROPIC_API_KEY: 'k', AI_EFFORT: 'extreme' })).toMatchObject({ available: false, reason: 'bad_setting' });
  });
});

/** Serves one streamed Messages API response, and keeps the request for inspection. */
function fakeApi(final: { text: string; stopReason: string; stopDetails?: object; model?: string }) {
  const requests: { url: string; headers: Headers; body: Record<string, unknown> }[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    requests.push({ url: String(url), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
    const model = final.model ?? 'test-model';
    const events = [
      ['message_start', { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1200, output_tokens: 1, cache_read_input_tokens: 1000, cache_creation_input_tokens: 0 } } }],
      ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }],
      ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: final.text } }],
      ['content_block_stop', { type: 'content_block_stop', index: 0 }],
      ['message_delta', { type: 'message_delta', delta: { stop_reason: final.stopReason, stop_sequence: null, stop_details: final.stopDetails ?? null }, usage: { output_tokens: 300 } }],
      ['message_stop', { type: 'message_stop' }],
    ];
    const body = events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join('');
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  return { fetch, requests };
}

const request: AiRequest<{ answer: string }> = {
  task: 'test_task',
  promptVersion: 'v1',
  system: 'System text.',
  documents: 'Documents text.',
  instruction: 'Instruction text.',
  schema: z.object({ answer: z.string() }),
  effort: 'high',
  maxTokens: 2000,
};

describe('AnthropicProvider', () => {
  it('streams a structured response with the fallback beta, effort and a cached document block', async () => {
    const api = fakeApi({ text: '{"answer":"42"}', stopReason: 'end_turn' });
    const provider = new AnthropicProvider('test-model', new Anthropic({ apiKey: 'test-key', fetch: api.fetch, maxRetries: 0 }));
    const response = await provider.complete(request);
    expect(response).toMatchObject({ output: { answer: '42' }, model: 'test-model', usage: { inputTokens: 1200, outputTokens: 300, cacheReadTokens: 1000 } });
    const sent = api.requests[0]!;
    expect(sent.headers.get('anthropic-beta')).toContain(FALLBACK_BETA);
    expect(sent.body).toMatchObject({
      model: 'test-model',
      max_tokens: 2000,
      stream: true,
      fallbacks: 'default',
      system: 'System text.',
      output_config: { effort: 'high', format: { type: 'json_schema' } },
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Documents text.', cache_control: { type: 'ephemeral' } }, { type: 'text', text: 'Instruction text.' }] }],
    });
    expect(sent.body).not.toHaveProperty('thinking');
  });

  it('reports a refusal, a cut-off answer and an answer that breaks the schema as errors, never as output', async () => {
    const run = (final: Parameters<typeof fakeApi>[0]) => new AnthropicProvider('test-model', new Anthropic({ apiKey: 'k', fetch: fakeApi(final).fetch, maxRetries: 0 })).complete(request);
    await expect(run({ text: '', stopReason: 'refusal', stopDetails: { type: 'refusal', category: 'cyber' } })).rejects.toMatchObject({ code: 'refused', detail: 'cyber' });
    await expect(run({ text: '{"answer":"4', stopReason: 'max_tokens' })).rejects.toMatchObject({ code: 'truncated' });
    await expect(run({ text: '{"wrong":1}', stopReason: 'end_turn' })).rejects.toBeInstanceOf(AiError);
  });

  it('turns a rejected key into "not configured" and an overload into a retryable error', async () => {
    const failing = (status: number) =>
      new AnthropicProvider('test-model', new Anthropic({ apiKey: 'k', maxRetries: 0, fetch: async () => new Response(JSON.stringify({ type: 'error', error: { type: 'x', message: 'x' } }), { status, headers: { 'content-type': 'application/json' } }) }));
    await expect(failing(401).complete(request)).rejects.toMatchObject({ code: 'not_configured' });
    const overloaded = await failing(529).complete(request).catch((e: AiError) => e);
    expect(overloaded).toMatchObject({ code: 'unavailable' });
    expect((overloaded as AiError).retryable).toBe(true);
  });
});

describe('output schema', () => {
  it('converts to a JSON schema the API accepts: no recursion, every item cited', () => {
    const schema = JSON.stringify(z.toJSONSchema(ExtractOutput));
    expect(schema).not.toContain('$ref');
    expect(schema).toContain('"citations"');
  });
});
