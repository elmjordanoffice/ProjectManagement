import { describe, expect, it } from 'vitest';
import type { Locale } from './format';
import { headlineExamples } from './test/headlineExamples';
import { headlines, type HeadlineAt, type HeadlineSaid } from './headlines';

const TODAY = '2027-03-10';
const en: HeadlineAt = { locale: 'en', today: TODAY };
const ar: HeadlineAt = { locale: 'ar', today: TODAY };
type AnyForm = (at: HeadlineAt, values?: unknown) => HeadlineSaid;

/** Every day a form can meet: the longest month's names, this year and another. */
const DAYS = Array.from({ length: 12 }, (_, m) => String(m + 1).padStart(2, '0')).flatMap((m) => [`2027-${m}-28`, `2028-${m}-28`, `2026-${m}-03`]);
/** Every count that changes a form's words or its length, up to the longest; and the telling ones alone where a form has two counts. */
const COUNTS = [...Array.from({ length: 130 }, (_, i) => i + 1), 200, 202, 211, 999];
const TELLING = [1, 2, 3, 8, 9, 10, 11, 12, 99, 100, 101, 102, 103, 111, 999];
/** Counts that never go past a few: values still to come before a benefit can be judged. */
const FEW = new Set(['benefit.early']);

/** "3 of 7 areas": the part is never more than the whole. */
const partOfWhole = (values: Record<string, unknown>) => !('of' in values) || (values['n'] as number) <= (values['of'] as number);

/** The example with every number and date in it changed, one at a time and then together. */
function fillings(path: string, example: Record<string, unknown>): unknown[] {
  if (FEW.has(path)) return [example];
  const numbers = Object.keys(example).filter((k) => typeof example[k] === 'number');
  const dates = Object.keys(example).filter((k) => /^\d{4}-\d\d-\d\d$/.test(String(example[k])));
  const counted = numbers.length === 0 ? [example] : numbers.length === 1 ? COUNTS.map((n) => ({ ...example, [numbers[0]!]: n })) : TELLING.flatMap((a) => TELLING.map((b) => ({ ...example, [numbers[0]!]: a, [numbers[1]!]: b }))).filter(partOfWhole);
  return dates.length === 0 ? counted : [...counted, ...DAYS.flatMap((day) => TELLING.map((n) => ({ ...example, ...Object.fromEntries(numbers.map((k) => [k, n])), ...Object.fromEntries(dates.map((k) => [k, day])) })))];
}

const EVERY = Object.entries(headlines).flatMap(([page, forms]) =>
  Object.entries(forms).map(([key, form]) => {
    const examples = (headlineExamples as unknown as Record<string, Record<string, readonly Record<string, unknown>[]>>)[page]?.[key];
    const path = `${page}.${key}`;
    return { path, form: form as AnyForm, examples: examples ?? [undefined], values: examples ? [...examples, ...examples.flatMap((e) => fillings(path, e))] : [undefined] };
  }),
);

/** The marks over and under Arabic letters take no room. */
const length = (line: string) => line.replace(/[\u064b-\u0652]/g, '').length;
const MOST: Record<Locale, number> = { en: 21, ar: 24 };
const shown = (said: HeadlineSaid) => said.lines.map((line) => line.replaceAll('\u00a0', ' '));

/** Every form is filled with every count and day: seconds of work, and more where other work shares the machine. */
const FILLING = 30_000;

describe('the large thing’s fixed forms', () => {
  it.each(['en', 'ar'] as const)('keep to two lines of their length, whatever fills them (%s)', (locale) => {
    const tooLong = EVERY.flatMap(({ path, form, values }) =>
      values.flatMap((v) => {
        const said = form({ locale, today: TODAY }, v);
        return said.lines.length > 2 || said.lines.some((line) => length(line) > MOST[locale]) ? [`${path} ${JSON.stringify(v)}: ${said.lines.join(' / ')}`] : [];
      }),
    );
    expect(tooLong).toEqual([]);
  }, FILLING);

  it.each(['en', 'ar'] as const)('have no full stop, no gap and nothing left unfilled (%s)', (locale) => {
    const wrong = EVERY.flatMap(({ path, form, values }) =>
      values.flatMap((v) => {
        const said = form({ locale, today: TODAY }, v);
        const all = [...said.lines, said.basis?.words, said.basis?.against?.words].filter((w) => w !== undefined);
        return all.some((w) => !w || /[.]$|undefined|NaN|\{|^\s|\s$|[ \u00a0]{2}/.test(w)) ? [`${path} ${JSON.stringify(v)}: ${all.join(' / ')}`] : [];
      }),
    );
    expect(wrong).toEqual([]);
  }, FILLING);

  it('say one, and Arabic’s two, as a word and never as a figure', () => {
    const wrong = EVERY.flatMap(({ path, form, examples }) =>
      examples.flatMap((example) => {
        const numbers = Object.keys(example ?? {}).filter((k) => typeof (example as unknown as Record<string, unknown>)[k] === 'number');
        const figure = (n: number, at: HeadlineAt) => {
          const said = form(at, { ...(example as object), ...Object.fromEntries(numbers.map((k) => [k, n])) });
          const words = [...said.lines, said.basis?.against?.words ?? ''].join(' / ');
          return new RegExp(`(?<![\\d,.])${n}(?![\\d,.])`).test(words.replace(/\d+[ \u00a0](?:يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر|[JFMASOND][a-z]+)/g, '')) ? [`${path}: ${words}`] : [];
        };
        // "2 of 2" areas: the whole is a figure beside the part.
        return numbers.length === 0 || path === 'health.some' || path === 'health.most' ? [] : [...figure(1, en), ...figure(1, ar), ...figure(2, ar)];
      }),
    );
    expect(wrong).toEqual([]);
  });

  it('say a second count as a word up to nine', () => {
    expect(shown(headlines.today.waits(en, { held: 19, late: 2 }))).toEqual(['19 commitments wait', 'on two late tasks']);
    expect(shown(headlines.today.waits(en, { held: 19, late: 12 }))).toEqual(['19 commitments wait', 'on 12 late tasks']);
    expect(shown(headlines.today.waits(ar, { held: 19, late: 2 }))).toEqual(['19 التزامًا', 'بانتظار مهمتين متأخرتين']);
    expect([3, 9, 11].map((late) => shown(headlines.today.waits(ar, { held: 19, late }))[1])).toEqual(['بانتظار ثلاث مهام متأخرة', 'بانتظار تسع مهام متأخرة', 'بانتظار 11 مهمة متأخرة']);
    expect(shown(headlines.all.needs(ar, { n: 5, on: 3 }))).toEqual(['5 أمور بحاجة إليك', 'في ثلاثة مشاريع']);
    expect([1, 2, 3, 12].map((n) => shown(headlines.stakeholders.unreached(ar, { n }))[1])).toEqual(['لطرف واحد', 'لطرفين', 'لثلاثة أطراف', 'لـ12 طرفًا']);
    expect(shown(headlines.team.who(ar, { people: 11, parties: 3 }))).toEqual(['11 شخصًا', 'في ثلاثة أطراف']);
    expect(shown(headlines.party.both(ar, { theirs: 2, ours: 7 }))).toEqual(['لنا التزامان،', 'وعلينا سبعة']);
  });

  it('count what is due and what is needed later apart', () => {
    const says = (at: HeadlineAt, n: number, more: number) => shown(headlines.unheard.waitsMore(at, { n, more })).join(' ');
    expect([says(en, 2, 1), says(en, 1, 3)]).toEqual(['Two answers are due and one more later', 'One answer is due and three more later']);
    expect([says(ar, 2, 1), says(ar, 1, 2), says(ar, 3, 3), says(ar, 11, 12)]).toEqual(['حان موعد ردّين، وآخر لاحقًا', 'حان موعد رد واحد، واثنين آخرين لاحقًا', 'حان موعد 3 ردود، وثلاثة أخرى لاحقًا', 'حان موعد 11 ردًا، و12 غيرها لاحقًا']);
  });

  it('take the noun Arabic asks for after 1, 2, 3 to 10, 11 to 99 and the hundreds', () => {
    const run = (n: number) => shown(headlines.run.late(ar, { n })).join(' / ');
    expect([1, 2, 5, 11, 100, 101, 103, 111].map(run)).toEqual([
      'التزام واحد / تجاوز موعده',
      'التزامان / تجاوزا موعديهما',
      '5 التزامات / تجاوزت مواعيدها',
      '11 التزامًا / تجاوزت مواعيدها',
      '100 التزام / تجاوزت مواعيدها',
      '101 التزام / تجاوزت مواعيدها',
      '103 التزامات / تجاوزت مواعيدها',
      '111 التزامًا / تجاوزت مواعيدها',
    ]);
    expect([1, 2, 5, 12, 100].map((n) => shown(headlines.risks.left(ar, { n }))[0])).toEqual(['بقي يوم للتصرف', 'بقي يومان للتصرف', 'بقيت 5 أيام للتصرف', 'بقي 12 يومًا للتصرف', 'بقي 100 يوم للتصرف']);
    expect([1, 7, 10, 35].map((early) => shown(headlines.today.met(ar, { early }))[1])).toEqual(['قبل موعده بيوم واحد', 'قبل موعده بسبعة أيام', 'قبل موعده بعشرة أيام', 'قبل موعده بـ35 يومًا']);
  });

  it('say in Arabic what each count and each sum asks for', () => {
    expect([1, 2, 5].map((n) => shown(headlines.documents.full(ar, { n })))).toEqual([
      ['ملف واحد،', 'ولا ينقص شيء'],
      ['ملفان،', 'ولا ينقص شيء'],
      ['5 ملفات،', 'ولا ينقص شيء'],
    ]);
    const over = (units: number) => headlines.budget.over(ar, { sum: { minor: '390865400', digits: 2, currency: 'SAR' }, by: { minor: String(units * 100), digits: 2, currency: 'SAR' } }).basis!.against!.words.replaceAll('\u00a0', ' ');
    expect([308_654, 60_000, 60_005].map(over)).toEqual(['تتجاوز الميزانية بمبلغ 308,654 ريالًا', 'تتجاوز الميزانية بمبلغ 60,000 ريال', 'تتجاوز الميزانية بمبلغ 60,005 ريالات']);
    expect(shown(headlines.benefit.short(ar, { left: '12', by: '2027-04-30' }))[1]).toBe('بحلول 30 أبريل');
  });

  it('write “milestone” so that it is never read as a teacher', () => {
    const wrong = EVERY.flatMap(({ path, form, examples }) => examples.flatMap((v) => form(ar, v).lines.filter((line) => /(?<!مَ?)م(?!َ)ع[َ]?ل[َ]?م(?!ا)/.test(line)).map((line) => `${path}: ${line}`)));
    expect(wrong).toEqual([]);
  });

  it('say a date’s year only when it isn’t this one, with a short month so the line keeps its length', () => {
    expect(shown(headlines.run.first(en, { on: '2027-09-17' }))).toEqual(['The first commitment', 'is due 17 September']);
    expect(shown(headlines.run.first(en, { on: '2028-09-17' }))).toEqual(['The first commitment', 'is due 17 Sep 2028']);
    expect(shown(headlines.plan.pace(en, { on: '2028-09-17', late: 9 }))).toEqual(['17 September 2028']);
    expect(shown(headlines.project.live(ar, { on: '2026-10-28' }))).toEqual(['بدأ التشغيل', 'في 28 أكتوبر 2026']);
  });

  it('give a forecast its basis, and mark only what is late as late', () => {
    const plain = (said: HeadlineSaid) => JSON.parse(JSON.stringify(said.basis).replaceAll('\u00a0', ' ')) as unknown;
    expect(plain(headlines.plan.pace(en, { on: '2027-12-08', late: 99 }))).toEqual({ words: 'Go-live at the pace so far', against: { words: '99 days late', late: true } });
    expect(plain(headlines.plan.pace(ar, { on: '2027-12-08', late: 1, tried: true }))).toEqual({ words: 'موعد التشغيل بالوتيرة الحالية، في الخطة كما هي', against: { words: 'متأخر يومًا واحدًا', late: true } });
    expect(headlines.plan.early(en, { on: '2027-08-24', early: 7 }).basis?.against?.late).toBe(false);
    const sum = { minor: 390_865_400n, digits: 2, currency: 'SAR' };
    const by = { minor: '30865400', digits: 2, currency: 'SAR' };
    expect(shown(headlines.budget.over(en, { sum, by }))).toEqual(['SAR 3.91 million']);
    expect(shown(headlines.budget.over(ar, { sum, by }))).toEqual(['3.91 مليون ريال']);
    expect(plain(headlines.budget.over(en, { sum, by }))).toEqual({ words: 'If costs carry on as they have so far', against: { words: 'SAR 308,654 over the budget', late: true } });
    expect(shown(headlines.budget.unspent(en, { sum: { ...sum, minor: '84000000' } }))).toEqual(['SAR 840,000']);
    for (const page of [headlines.plan, headlines.budget]) for (const [key, form] of Object.entries(page)) if (key !== 'none') expect((form as AnyForm)(en, { on: TODAY, late: 1, early: 1, sum, by }).basis, key).toBeTruthy();
  });

  it('put a stone before the status word, on the line that holds it, and nowhere else', () => {
    expect(headlines.report.sees(en, { status: 'risk' })).toMatchObject({ lines: ['The sponsor sees', '“At risk”'], stone: 'risk', stoneLine: 1 });
    expect(headlines.project.status(ar, { status: 'off', on: '2027-03-08' })).toMatchObject({ stone: 'late', stoneLine: 0 });
    const stones = EVERY.filter(({ form, examples }) => form(en, examples[0]).stone).map(({ path }) => path);
    expect(stones).toEqual(['report.sees', 'sponsor.status', 'project.status']);
  });

  it('name the person a question is for only where the name fits its line', () => {
    expect(shown(headlines.matters.questions(en, { n: 4, who: 'Salma' }))).toEqual(['Four questions', 'for Salma']);
    expect(shown(headlines.matters.questions(en, { n: 1, who: 'Abdulrahman-Muhammad' }))).toEqual(['One question', 'for the client']);
    expect(shown(headlines.matters.questions(ar, { n: 4, who: 'Salma' }))).toEqual(['أربعة أسئلة', 'للعميل']);
  });

  it('say how much work nobody has, one and two in words of their own', () => {
    expect([1, 2].map((n) => shown(headlines.matters.nobody(en, { n })).join(' '))).toEqual(['One task needs someone on it now', '2 tasks need someone on them now']);
    expect([1, 2, 3, 11].map((n) => shown(headlines.matters.nobody(ar, { n })).join(' '))).toEqual(['مهمة واحدة بحاجة إلى من يعمل عليها الآن', 'مهمتان بحاجة إلى من يعمل عليهما الآن', '3 مهام بحاجة إلى من يعمل عليها الآن', '11 مهمة بحاجة إلى من يعمل عليها الآن']);
  });

  it('count what is due by the person who owes it, whichever side that is', () => {
    expect(shown(headlines.party.theirs(en, { theirs: 2 }))).toEqual(['They owe us two', 'and we owe nothing']);
    expect(shown(headlines.party.ours(ar, { ours: 11 }))).toEqual(['علينا 11 التزامًا', 'ولا شيء لنا']);
  });
});
