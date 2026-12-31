import { describe, expect, it } from 'vitest';
import { FSI, PDI } from './format';
import { heldUpText, lateByText, placeLabel, troubleLabel, troubleReason, waitsForText, waitsOnItText, whoWaitsText, type CauseForWords } from './troubleWords';

const plain = (s: string | null) => s?.replaceAll(FSI, '').replaceAll(PDI, '').replaceAll('\u00A0', ' ') ?? null;
const UX: CauseForWords = { name: 'UX design and clickable prototype', owners: ['Dana Yassin'], daysLate: 28 };
const SDD: CauseForWords = { name: 'Write the solution design document', owners: ['Yousef Karim'], daysLate: 24 };

describe('who holds up whom', () => {
  it('names every piece, its owners and its days late', () => {
    expect(heldUpText('en', [SDD])).toBe('Held up by Write the solution design document (Yousef Karim, 24 days late)');
    expect(heldUpText('en', [UX, SDD])).toBe('Held up by two late pieces: UX design and clickable prototype (Dana Yassin, 28 days) and Write the solution design document (Yousef Karim, 24 days)');
    expect(heldUpText('en', [UX, SDD, { name: 'Test plan', owners: [], daysLate: 1 }])).toBe(
      'Held up by 3 late pieces: UX design and clickable prototype (Dana Yassin, 28 days), Write the solution design document (Yousef Karim, 24 days) and Test plan (1 day)',
    );
    expect(plain(heldUpText('ar', [SDD]))).toBe('معطّل بسبب «Write the solution design document» (Yousef Karim، فات موعده قبل 24 يومًا)');
    expect(plain(heldUpText('ar', [UX, SDD]))).toBe('معطّل بسبب عملين فات موعدهما: «UX design and clickable prototype» (Dana Yassin، 28 يومًا) و«Write the solution design document» (Yousef Karim، 24 يومًا)');
  });

  it('calls a piece late only when it is, and says each one’s days when only some are', () => {
    const risky = { ...SDD, daysLate: 0 };
    expect(heldUpText('en', [risky])).toBe('Held up by Write the solution design document (Yousef Karim)');
    expect(heldUpText('en', [{ ...risky, owners: [] }])).toBe('Held up by Write the solution design document');
    expect(heldUpText('en', [UX, risky])).toBe('Held up by two pieces: UX design and clickable prototype (Dana Yassin, 28 days late) and Write the solution design document (Yousef Karim)');
    expect(plain(heldUpText('ar', [UX, risky]))).toBe('معطّل بسبب عملين: «UX design and clickable prototype» (Dana Yassin، فات موعده قبل 28 يومًا) و«Write the solution design document» (Yousef Karim)');
  });

  it('tells a person that they wait for their own earlier work, never that somebody holds them up', () => {
    const own = { name: 'Write the test plan', owners: ['Dana Yassin'], daysLate: 3, yours: true };
    expect(heldUpText('en', [own])).toBe('Waits for your own Write the test plan (3 days late)');
    expect(plain(heldUpText('ar', [own]))).toBe('ينتظر عملك «Write the test plan» (فات موعده قبل 3 أيام)');
    expect(heldUpText('en', [own, SDD])).toBe('Held up by two late pieces: your own Write the test plan (3 days) and Write the solution design document (Yousef Karim, 24 days)');
  });

  it('never says that somebody is held up by themselves: with the same owners, the work waits for the earlier work', () => {
    const same = { ...SDD, sameOwners: true };
    expect(heldUpText('en', [same])).toBe('Waits for Write the solution design document, 24 days late');
    expect(plain(heldUpText('ar', [same]))).toBe('ينتظر «Write the solution design document»، فات موعده قبل 24 يومًا');
    expect(heldUpText('en', [{ ...same, daysLate: 0 }])).toBe('Waits for Write the solution design document');
    expect(heldUpText('en', [same, { ...UX, owners: ['Yousef Karim'], sameOwners: true }])).toBe('Waits for Write the solution design document (24 days late) and UX design and clickable prototype (28 days late)');
    // Beside somebody else's late piece, each still says whose it is.
    expect(heldUpText('en', [UX, same])).toBe('Held up by two late pieces: UX design and clickable prototype (Dana Yassin, 28 days) and Write the solution design document (Yousef Karim, 24 days)');
  });

  it('with nothing late before it, says that it cannot start, and says nothing of work that is kept', () => {
    const c = { kept: false, heldUp: true, reasons: ['overdue', 'held_up'] as const, heldUpBy: [] };
    expect(troubleReason('en', c)).toBe('It cannot start until earlier work is done');
    expect(troubleReason('ar', c)).toBe('لا يمكن أن يبدأ حتى يُنجز عمل قبله');
    expect(troubleReason('en', { ...c, heldUp: false })).toBe('Past its due date');
    expect(troubleReason('en', { ...c, kept: true })).toBeNull();
    expect(troubleReason('en', { ...c, heldUp: false, reasons: [] })).toBeNull();
  });

  it('tells a client the pieces on their own page by name and anything else as the project team', () => {
    expect(waitsForText('en', [UX.name, SDD.name])).toBe('Waits for UX design and clickable prototype and Write the solution design document');
    expect(waitsForText('en', [SDD.name], true)).toBe('Waits for Write the solution design document and the project team');
    expect(waitsForText('en', [], true)).toBe('Waits for the project team');
    expect(plain(waitsForText('ar', [SDD.name], true))).toBe('ينتظر «Write the solution design document» وفريق المشروع');
    expect(waitsForText('ar', [], true)).toBe('ينتظر فريق المشروع');
    expect(waitsForText('en', [])).toBeNull();
  });

  it('tells a client who waits on their work: their own people by name, and ours as the project team (E165)', () => {
    expect(waitsOnItText('en', [], true)).toBe('The project team waits on it');
    expect(waitsOnItText('ar', [], true)).toBe('ينتظره فريق المشروع');
    expect(waitsOnItText('en', ['Nadia Haddadin'], false)).toBe('Nadia Haddadin waits on it');
    expect(waitsOnItText('en', ['Nadia Haddadin', 'Omar Saleh'], false)).toBe('Nadia Haddadin and Omar Saleh wait on it');
    expect(waitsOnItText('en', ['Nadia Haddadin'], true)).toBe('Nadia Haddadin and the project team wait on it');
    expect(plain(waitsOnItText('ar', ['نادية حدادين'], false))).toBe('بانتظاره: نادية حدادين');
    expect(plain(waitsOnItText('ar', ['نادية حدادين'], true))).toBe('بانتظاره: نادية حدادين وفريق المشروع');
    expect(waitsOnItText('en', [], false)).toBeNull();
  });

  it('lists the same for a cell of their spreadsheet', () => {
    expect(whoWaitsText('en', [], true)).toBe('The project team');
    expect(whoWaitsText('ar', [], true)).toBe('فريق المشروع');
    expect(whoWaitsText('en', ['Nadia Haddadin'], true)).toBe('Nadia Haddadin and the project team');
    expect(whoWaitsText('en', [], false)).toBe('');
  });
});

describe('the words of a place', () => {
  it('has one word for each, and keeps "stuck" for what a person said', () => {
    expect([placeLabel('en', 'late'), placeLabel('en', 'at_risk'), placeLabel('ar', 'late'), placeLabel('ar', 'at_risk')]).toEqual(['Late', 'At risk', 'فات موعده', 'معرّض للخطر']);
    expect([troubleLabel('en', 'stuck'), troubleLabel('ar', 'stuck'), troubleLabel('en', 'pastPlannedDay'), troubleLabel('en', 'shouldHaveStarted')]).toEqual(['Stuck', 'متعثّر', 'Past its planned day', 'Should have started']);
    expect([lateByText('en', 1), lateByText('en', 24), lateByText('ar', 2)]).toEqual(['1 day late', '24 days late', 'فات موعده قبل يومين']);
  });
});
