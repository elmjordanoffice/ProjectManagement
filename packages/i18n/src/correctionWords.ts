/**
 * What a panel that corrects a record says where somebody else changed it meanwhile (docs/architecture.md section 7.1): what
 * stands now under a person's own, and why their change wasn't kept yet. `what` is a field as the panel names it.
 */
import { interpolate, type Locale } from './format';
import { isolateName, joinList } from './names';

const words = {
  en: {
    now: 'Now: {said}',
    empty: 'Now: nothing',
    take: 'Use this',
    takeSaid: 'Use this: {what} as it stands now',
    quoted: '“{what}”',
    same: 'Someone changed {what} while you were writing. What it says now is under yours: save again to keep yours.',
    sameMany: 'Someone changed {what} while you were writing. What they say now is under yours: save again to keep yours.',
    other: 'Someone changed {what} while you were writing, and that stays. Save again to add yours.',
    else: 'something else here',
  },
  ar: {
    now: 'المحفوظ الآن: {said}',
    empty: 'المحفوظ الآن: لا شيء',
    take: 'اعتماد هذا',
    takeSaid: 'اعتماد هذا، المحفوظ الآن: {what}',
    quoted: '«{what}»',
    same: 'غيّر شخص آخر {what} أثناء الكتابة. المحفوظ الآن يظهر تحت ما أدخلته، والحفظ مجددًا يعتمد ما أدخلته.',
    sameMany: 'غيّر شخص آخر {what} أثناء الكتابة. المحفوظ الآن يظهر تحت ما أدخلته، والحفظ مجددًا يعتمد ما أدخلته.',
    other: 'غيّر شخص آخر {what} أثناء الكتابة، وتغييره باقٍ. الحفظ مجددًا يضيف ما أدخلته.',
    else: 'شيئًا آخر هنا',
  },
} as const;

/** More names than this in one line are no help to find anything. */
const MOST = 3;
/** Longer than a name. */
const LONG = 40;

export function correctionWords(locale: Locale) {
  const w = words[locale];
  return {
    take: w.take,
    takeSaid: (what: string) => interpolate(w.takeSaid, { what }),
    /** What a person wrote in the other script keeps its direction, and stands on lines of its own where it is a sentence. */
    now: (said: string | null) => {
      if (!said) return w.empty;
      const own = isolateName(locale, said);
      return own !== said && said.length > LONG ? `${interpolate(w.now, { said: '' }).trim()}\n${own}` : interpolate(w.now, { said: own });
    },
    /** Why it wasn't kept: `both` are what the person changed too, `theirs` what they didn't touch, by the panel's names for them. */
    changed: ({ both, theirs }: { both: readonly string[]; theirs: readonly string[] }) => {
      const list = (of: readonly string[]) => joinList(locale, of.map((what) => interpolate(w.quoted, { what })));
      return both.length ? interpolate(both.length > 1 ? w.sameMany : w.same, { what: list(both) }) : interpolate(w.other, { what: theirs.length && theirs.length <= MOST ? list(theirs) : w.else });
    },
  };
}
