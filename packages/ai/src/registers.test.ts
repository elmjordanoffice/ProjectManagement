import { describe, expect, it } from 'vitest';
import { unsupportedIn, withoutNoteWords } from './registers';

/**
 * The check-in scrub (docs/spaces-and-registers.md section 6.4; docs/architecture.md section 4.1):
 * an issue drafted from a check-in keeps no run of six or more of the note's words. The note and the
 * issue are read the same way, so punctuation inside a word, an Arabic mark or another way of writing
 * a hamza does not hide a run.
 */
describe('removing a check-in note’s words from an issue drafted from it', () => {
  it('finds the run however apostrophes are written, on either side', () => {
    const note = 'The booking screen can’t be finished until the hospital’s API arrives';
    expect(withoutNoteWords("The booking screen can't be finished until the hospital's API arrives.", note)).toBe('');
    expect(withoutNoteWords("Work waits: the booking screen can't be finished until the hospital's API arrives.", note)).toBe('Work waits:');
    expect(withoutNoteWords("The booking screen can't be finished until the hospital's API arrives", "The booking screen can't be finished until the hospital's API arrives")).toBe('');
  });

  it('finds the run across a hyphen written as a hyphen or as a space', () => {
    const note = 'The go-live date moves if the sign-off slips again';
    expect(withoutNoteWords('The go-live date moves if the sign-off slips again.', note)).toBe('');
    expect(withoutNoteWords('Risk: the go live date moves if the sign off slips again.', note)).toBe('Risk:');
  });

  it('finds an Arabic run whether a word is vowelled or not', () => {
    const note = 'لن تكتمل شاشة الحجز قبل نهاية الأسبوع لأن واجهة المواعيد لم تُسلَّم بعد';
    expect(withoutNoteWords('لن تكتمل شاشة الحجز قبل نهاية الأسبوع لأن واجهة المواعيد لم تسلم بعد', note)).toBe('');
    expect(withoutNoteWords('لن تكتمل شاشة الحجز قبل نهاية الأسبوع لأن واجهة المواعيد لم تُسلَّم بعد', 'لن تكتمل شاشة الحجز قبل نهاية الأسبوع لأن واجهة المواعيد لم تسلم بعد')).toBe('');
  });

  it('finds an Arabic run however its hamza, alef maqsura or ta marbuta is written, and its digits', () => {
    expect(withoutNoteWords('شاشة الحجز تنتظر واجهة المواعيد من ادارة المستشفى', 'شاشة الحجز تنتظر واجهة المواعيد من إدارة المستشفى')).toBe('');
    expect(withoutNoteWords('تنتظر الشاشه واجهه المواعيد منذ ٣ اسابيع على الاقل', 'تنتظر الشاشة واجهة المواعيد منذ 3 أسابيع على الأقل')).toBe('');
  });

  it('keeps a text that shares fewer than six words with the note, and removes confidence levels', () => {
    const note = 'The booking flow needs another round with the clinicians before we can sign it off.';
    expect(withoutNoteWords('The booking flow needs a further design round with the clinicians.', note)).toBe('The booking flow needs a further design round with the clinicians.');
    expect(withoutNoteWords('The booking flow needs another round with the clinicians, so the design is at risk.', note)).toBe('so the design is.');
  });
});

describe('an entry for a register', () => {
  it('is dropped for a web or e-mail address that its sources don’t hold', () => {
    const sources = [{ text: 'The hospital’s form is at https://forms.example.com/hosting.' }];
    expect(unsupportedIn(['Hosting is asked for at forms.example.com/hosting.'], sources)).toBe(false);
    for (const address of ['https://example.net/hosting', 'www.example.net', 'hosting@example.net']) expect(unsupportedIn([`Hosting is asked for at ${address}.`], sources), address).toBe(true);
  });
});
