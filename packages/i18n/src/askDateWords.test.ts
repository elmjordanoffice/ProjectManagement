import { describe, expect, it } from 'vitest';
import { askDateWords } from './askDateWords';
import { commitmentPageWords } from './commitmentPageWords';
import { dayWords } from './dayWords';
import { ISOLATE_END, ISOLATE_START } from './format';
import { runWords } from './runWords';

const plain = (text: string) => text.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '').replaceAll('\u00a0', ' ');
const en = askDateWords('en');
const ar = askDateWords('ar');

describe('asking for a date', () => {
  it('asks one person by name, both, or all of them', () => {
    expect([en.askFor(['Yousef Karim']), en.askFor(['Yousef Karim', 'Dana Yassin']), en.askFor(['a', 'b', 'c'])].map(plain)).toEqual(['Ask Yousef for a date', 'Ask both for a date', 'Ask all three for a date']);
    expect([ar.askFor(['Yousef']), ar.askFor(['Yousef', 'Dana']), ar.askFor(['a', 'b', 'c'])].map(plain)).toEqual(['سؤال Yousef عن موعد الإنجاز', 'سؤالهما عن موعد الإنجاز', 'سؤالهم عن موعد الإنجاز، وعددهم ثلاثة']);
  });

  it('names the two who have one piece of work together', () => {
    expect([en.askFor(['Yousef Karim', 'Dana Yassin'], true), ar.askFor(['Yousef Karim', 'Dana Yassin'], true)].map(plain)).toEqual(['Ask Yousef and Dana for a date', 'سؤال Yousef و Dana عن موعد الإنجاز']);
  });

  it('says who was asked, and since when, in the words of the question', () => {
    expect([en.asked(['Yousef Karim', 'Dana Yassin']), ar.asked(['Yousef Karim', 'Dana Yassin'])].map(plain)).toEqual(['Asked Yousef and Dana today', 'وُجّه السؤال اليوم إلى Yousef و Dana']);
    expect([en.askedOn(null), en.askedOn('8 March'), ar.askedOn(null), ar.askedOn('8 مارس')]).toEqual(['Asked today', 'Asked on 8 March', 'وُجّه السؤال اليوم', 'وُجّه السؤال في 8 مارس']);
  });

  it('says who the app can’t reach, and why another company’s own can’t be', () => {
    expect([en.unreached(['Dana Yassin']), en.unreached(['Faris Omar'], true)].map(plain)).toEqual(['Dana can’t be reached in the app, so ask in person.', 'Faris works for another company, so ask in person or by email.']);
  });

  it('names whoever is written to, and says that they were, beside those who were asked', () => {
    expect([en.writeTo(['Dana Yassin']), ar.writeTo(['Dana Yassin'])].map(plain)).toEqual(['Write to Dana', 'رسالة إلى Dana']);
    expect([en.wroteTo(['Dana Yassin', 'Tariq Habib']), ar.wroteTo(['Dana Yassin'])].map(plain)).toEqual(['Wrote to Dana and Tariq today', 'وُجّهت اليوم رسالة إلى Dana']);
    expect([en.askedOn(null, true), en.askedOn('8 March', true), ar.askedOn(null, true), ar.askedOn('8 مارس', true)]).toEqual(['Written to today', 'Written to on 8 March', 'وُجّهت الرسالة اليوم', 'وُجّهت الرسالة في 8 مارس']);
  });

  it('says in one line who was asked and who was written to on the same day', () => {
    expect([en.askedAndWrote(['Yousef Karim'], ['Dana Yassin']), ar.askedAndWrote(['Yousef Karim'], ['Dana Yassin'])].map(plain)).toEqual(['Asked Yousef and wrote to Dana today', 'وُجّه السؤال اليوم إلى Yousef، ووُجّهت رسالة إلى Dana']);
    for (const w of [en, ar]) expect([w.askedAndWrote(['Yousef Karim'], []), w.askedAndWrote([], ['Dana Yassin'])]).toEqual([w.asked(['Yousef Karim']), w.wroteTo(['Dana Yassin'])]);
  });

  it('says beside whoever the button leaves out that they are asked in person', () => {
    expect(askDateWords('en').aside).toBe('Ask in person');
    expect(askDateWords('ar').aside).toBe('السؤال مباشرة');
  });

  it('is the same on Today, on Run and on Commitments', () => {
    for (const locale of ['en', 'ar'] as const) {
      const pages = [dayWords(locale, '2027-03-10'), runWords(locale, '2027-03-10'), commitmentPageWords(locale, '2027-03-10')];
      const said = pages.map((w) => [w.askFor(['Yousef']), w.askFor(['Yousef', 'Dana']), w.asked(['Yousef']), w.unreached(['Dana']), w.inPerson]);
      expect(said).toEqual([said[0], said[0], said[0]]);
    }
  });
});
