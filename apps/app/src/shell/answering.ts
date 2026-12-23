/** The part of Deputy's answer that is read at a glance (docs/ui/pages/sheets-states.md section 7). */
import { fold } from '@almodeer/domain';

const NUMBERS: Record<string, number> = Object.fromEntries(
  [
    'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
    'صفر واحد اثنان ثلاث اربع خمس ست سبع ثمان تسع عشر',
    'صفر واحد اثنين ثلاثه اربعه خمسه سته سبعه ثمانيه تسعه عشره',
  ].flatMap((line) => line.split(' ').map((word, i) => [word, i] as const)),
);
['thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred'].forEach((word, i) => (NUMBERS[word] = 30 + i * 10));
['عشر', 'ثلاث', 'اربع', 'خمس', 'ست', 'سبع', 'ثمان', 'تسع'].forEach((word, i) => (NUMBERS[`${word}ون`] = NUMBERS[`${word}ين`] = 20 + i * 10));
NUMBERS['مائه'] = NUMBERS['مئه'] = 100;

const MONTHS = new Set(
  'january february march april may june july august september october november december يناير فبراير مارس ابريل مايو يونيو يوليو اغسطس سبتمبر اكتوبر نوفمبر ديسمبر'.split(' '),
);
const UNITS = new Set([
  ...MONTHS,
  ...'working business calendar day days week weeks month months year years hour hours percent riyal riyals sar thousand million'.split(' '),
  ...'يوم يوما ايام اسبوع اسبوعا اسابيع شهر شهرا اشهر سنه سنوات عام عاما اعوام ساعه ساعات عمل ريال ريالا ريالات الف الفا الاف مليون بالمائه بالمئه'.split(' '),
]);

interface Token {
  start: number;
  end: number;
  word: string;
  value: number | null;
  /** The sentence breaks after it. */
  last: boolean;
}

function tokensOf(text: string): Token[] {
  return Array.from(text.matchAll(/\S+/gu), ({ 0: raw, index }) => {
    const own = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%٪]+$/gu, '');
    const from = raw.indexOf(own);
    const word = fold(own).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
    const digits = /^(\d[\d,٬]*(?:[.٫]\d+)?)[%٪]?$/.exec(word)?.[1];
    return { start: index + from, end: index + from + own.length, word, value: digits ? Number(digits.replace(/[,٬]/g, '').replace('٫', '.')) : (NUMBERS[word] ?? null), last: raw.length > from + own.length };
  });
}

/**
 * How long, how much or when: the first number with its unit that both the answer and the record's own words hold, in
 * either language. An answer that says something else has no such part, and stands as one.
 */
export function answeringPart(sentence: string, quotes: readonly string[]): string | null {
  const held = new Set(quotes.flatMap((quote) => tokensOf(quote).map((token) => token.value)));
  const tokens = tokensOf(sentence);
  for (const [i, { start, value, word }] of tokens.entries()) {
    if (value === null || !held.has(value)) continue;
    let to = i;
    while (!tokens[to]!.last) {
      const next = tokens[to + 1];
      if (!next || !(UNITS.has(next.word) || (MONTHS.has(tokens[to]!.word) && next.value !== null))) break;
      to += 1;
    }
    const before = tokens[i - 1];
    const sum = before?.word === 'sar' && !before.last;
    if (to > i || sum || /[%٪]$/.test(word)) return sentence.slice(sum ? before.start : start, tokens[to]!.end);
  }
  return null;
}
