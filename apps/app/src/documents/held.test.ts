import { describe, expect, it } from 'vitest';
import { messages } from '@almodeer/i18n';
import type { ArchiveItem } from '../archive/data';
import { heldOf, inOrder, isNarrowed, monthsOf, named, narrowed, plainCover, shelvesOf, sorted, upTo, waysToNarrow, WHOLE } from './held';

const item = (over: Partial<ArchiveItem>): ArchiveItem => ({
  type: 'file', id: 'f', title: 'Hosting approval letter', subKind: 'correspondence', label: null, stage: 'executing', lifecycle: 'received', datedOn: '2026-05-24', addedOn: '2026-05-24', version: 1, versions: 1,
  tags: [], addedBy: 'Hana Aziz', access: 'content', textState: 'text', contentType: 'application/pdf', size: 1, taskId: null, taskName: null, linkedId: null, hasThumbnail: false, description: null, fileName: null, waits: false, ...over,
}) as ArchiveItem;
const held = (over: Partial<ArchiveItem>, cover?: Parameters<typeof heldOf>[3]) => heldOf('en', messages('en'), item(over), cover);

describe('what a file is called', () => {
  it('is what it calls itself, without the project after it', () => {
    const contract = { type: 'source' as const, subKind: 'contract', title: 'Services agreement: Qamar patient portal' };
    expect(held(contract, { language: 'en', lines: [{ as: 'title', text: 'Services agreement' }] }).name).toBe('Services agreement');
    expect(held(contract, { language: 'en', lines: [{ as: 'title', text: 'An agreement' }] }).name).toBe('Services agreement: Qamar patient portal');
  });
  it('is a change request’s number with what it changes, and a payment request’s number with what it asks for', () => {
    expect(held({ type: 'outgoing', subKind: 'change_request', label: '2' }, { language: 'en', lines: [], about: 'Add a results history screen.' }).name).toBe('CR-2: Add a results history screen');
    expect(held({ type: 'outgoing', subKind: 'change_request', label: '2' }).name).toBe('CR-2');
    expect(held({ type: 'outgoing', subKind: 'payment_request', label: '1', title: 'Go-live' }, { language: 'en', lines: [], sum: { minor: '84000000', digits: 2, currency: 'SAR' } })).toMatchObject({ name: 'Payment request 1', about: 'SAR\u00a0840,000 · \u2068Go-live\u2069' });
    // An old one, whose first words weren't asked for, still says what it is for.
    expect(held({ type: 'outgoing', subKind: 'payment_request', label: '1', title: 'Go-live' }).about).toBe('\u2068Go-live\u2069');
    // What it is for may be a sentence, which ends nothing between two dots.
    expect(held({ type: 'outgoing', subKind: 'payment_request', label: '1', title: 'The agreement was signed.' }, { language: 'en', lines: [], sum: { minor: '48000000', digits: 2, currency: 'SAR' } }).about).toBe('SAR\u00a0480,000 · \u2068The agreement was signed\u2069');
    expect(held({ type: 'outgoing', subKind: 'change_request', label: '2' }).about).toBeNull();
  });
  it('tells a plan’s versions apart only when there are two', () => {
    expect(held({ type: 'plan', subKind: 'charter' }).name).toBe('Charter');
    expect(held({ type: 'plan', subKind: 'schedule', version: 2, versions: 2 }).name).toBe('Schedule baseline 2');
  });
});

describe('where it opens', () => {
  it('is its own home', () => {
    expect(held({ id: 'a' }).href).toBe('/plan/documents/a');
    expect(held({ type: 'outgoing', subKind: 'report', id: 'a' }).href).toBe('/report/reports/a');
    expect(held({ type: 'outgoing', subKind: 'closure_pack', id: 'a' }).href).toBe('/report/stages/closure/a');
    expect(held({ type: 'outgoing', subKind: 'payment_request', id: 'a' }).href).toBe('/plan/documents/outgoing/a');
    // Whoever isn't given the request itself reads the paper that was sent.
    expect(held({ type: 'outgoing', subKind: 'change_request', id: 'a', linkedId: 'c' }).href).toBe('/plan/scope/changes/c');
    expect(held({ type: 'outgoing', subKind: 'change_request', id: 'a' }).href).toBe('/plan/documents/outgoing/a');
    expect(held({ type: 'task_file', id: 'a', taskId: 't' }).href).toBeNull();
    // A file sent in the conversation is read at its message, and stands on a shelf of its own.
    expect(held({ type: 'conversation_file', id: 'a', linkedId: 'm', fileName: 'Notice.png', lifecycle: 'in_conversation', addedBy: null })).toMatchObject({ href: '/run/conversation?message=m', name: 'Notice.png', shelf: 'talk', what: 'Conversation file', state: 'in_conversation' });
  });
});

describe('the shelves', () => {
  const files = [
    held({ id: 'old', datedOn: '2026-01-01' }),
    held({ id: 'plan', type: 'plan', subKind: 'charter', stage: 'initiating', datedOn: '2026-03-01' }),
    held({ id: 'waits', type: 'outgoing', subKind: 'change_request', label: '2', waits: true, datedOn: '2025-01-01', lifecycle: 'approved' }),
    held({ id: 'new', datedOn: '2026-06-01', tags: ['موافقات'], addedBy: 'Yousef' }),
    held({ id: 'guide', subKind: 'deliverable', title: 'User guide' }),
  ];
  it('put what waits first and then the newest', () => expect(inOrder(files).map((f) => f.id)).toEqual(['waits', 'new', 'guide', 'plan', 'old']));
  it('are only those that hold something, and Delivery comes before our plans on a tablet', () => {
    expect(shelvesOf(files, 'kind').map((s) => [s.id, s.files.length])).toEqual([['agreed', 3], ['plans', 1], ['out', 1]]);
    expect(shelvesOf(files, 'kind', true).map((s) => s.id)).toEqual(['agreed', 'out', 'plans']);
  });
  it('say of every stage what it holds, nothing included', () => expect(shelvesOf(files, 'stage').map((s) => s.files.length)).toEqual([1, 0, 4, 0]));
  it('are the months too, the newest first, each file in its own and what waits first in it', () => {
    const more = [...files, held({ id: 'waitsToo', type: 'outgoing', subKind: 'report', waits: true, datedOn: '2026-05-02', lifecycle: 'draft' }), held({ id: 'lastYear', datedOn: '2025-05-30' })];
    expect(monthsOf(more).map((m) => [m.month, ...m.files.map((f) => f.id)])).toEqual([
      ['2026-06', 'new'],
      ['2026-05', 'waitsToo', 'guide'],
      ['2026-03', 'plan'],
      ['2026-01', 'old'],
      ['2025-05', 'lastYear'],
      ['2025-01', 'waits'],
    ]);
  });
  it('aren’t cut in a month for less than a line of files', () => {
    const month = (n: number) => ({ files: Array.from({ length: n }, (_, k) => held({ id: String(k) })) });
    expect(upTo([month(10), month(4), month(9)], 12, 4)).toBe(14);
    expect(upTo([month(10), month(2), month(9)], 12, 4)).toBe(12);
    expect(upTo([month(40)], 12, 4)).toBe(12);
    expect(upTo([month(3)], 12, 4)).toBe(3);
  });
  it('know what was approved and hasn’t gone', () => expect(files.filter((f) => f.toGo).map((f) => f.id)).toEqual(['waits']));
  it('call a report and a pack given, as their buttons do, and a letter or a request sent', () => {
    const sent = (['report', 'closure_pack', 'payment_request', 'word_request', 'change_request'] as const).map((subKind) => held({ id: subKind, type: 'outgoing', subKind, label: '1', lifecycle: 'sent' }));
    expect(sent.map((f) => f.state)).toEqual(['given', 'given', 'sent', 'sent', 'sent']);
    expect(waysToNarrow(sent).states).toEqual(['sent', 'given']);
    expect(narrowed(sent, { ...WHOLE, state: 'given' }).map((f) => f.id)).toEqual(['report', 'closure_pack']);
    expect(held({ type: 'outgoing', subKind: 'report', lifecycle: 'approved' }).toGo).toBe('toGive');
    expect(held({ type: 'outgoing', subKind: 'payment_request', lifecycle: 'approved' }).toGo).toBe('toSend');
    expect(held({ type: 'file', subKind: 'correspondence', lifecycle: 'approved' }).toGo).toBeNull();
  });
  it('narrow by a tag however it was written, a state or a person', () => {
    expect(narrowed(files, { ...WHOLE, tag: 'الموافقات' }).map((f) => f.id)).toEqual(['new']);
    expect(narrowed(files, { ...WHOLE, state: 'approved' }).map((f) => f.id)).toEqual(['waits']);
    expect(waysToNarrow(files)).toEqual({ states: ['received', 'approved'], tags: ['موافقات'], people: ['Hana Aziz', 'Yousef'] });
    expect(isNarrowed(WHOLE)).toBe(false);
  });
  it('find a file by every word of its name', () => {
    expect(named(files, 'user GUIDE').map((f) => f.id)).toEqual(['guide']);
    expect(named(files, '  ')).toEqual([]);
  });
  it('are a table in either order', () => {
    expect(sorted('en', files, 'date', false).map((f) => f.id)).toEqual(['new', 'guide', 'plan', 'old', 'waits']);
    expect(sorted('en', files, 'name', true)[0]!.id).toBe('plan');
  });
});

it('a page whose words aren’t known has its own name on it, in its own language', () => {
  expect(plainCover('ar', { name: 'Test report.xlsx' }).language).toBe('en');
  expect(plainCover('en', { name: 'تقرير الاختبار' }).language).toBe('ar');
});
