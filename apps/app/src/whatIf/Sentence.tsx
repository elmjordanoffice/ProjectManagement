import { View } from 'react-native';
import { sentenceBits, type SentenceBit, type WhatIfPageWords } from '@almodeer/i18n';
import type { WhatIfChange } from '@almodeer/domain';
import { useLook } from '../kit/look';
import { Menu } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { Icon } from '../ui/Icon';
import { CaretDownIcon } from '../ui/icons';
import type { Part, Said } from './changes';

export interface Share {
  percent: number;
  /** What it means for the other task: "that work starts 21 March". */
  note: string;
}

interface SentenceProps {
  w: WhatIfPageWords;
  change: WhatIfChange;
  parts: Partial<Record<Part, Said>>;
  /** Which of the questions asked together it is, from nought; without it the change is said and nothing is asked. */
  asked?: number;
  /** Opens what a part can be; without it the sentence is only read. */
  onPart?: (part: Part) => void;
  /** The shares it can be, worked out when they are asked for. */
  shares?: { of: () => readonly Share[]; chosen: number; onChoose: (percent: number) => void };
}

/** The height of a line that holds nothing to press. */
const LINE = 34;

/** What a part that can be pressed is, for who hears it. */
const saidOf = (w: WhatIfPageWords, part: Exclude<Part, 'late'>): string => {
  const c = w.choose;
  const said: Record<Exclude<Part, 'late'>, string> = { task: c.task, from: c.from, share: c.share, days: c.days, on: w.hold.arrives, entry: c.entry, duty: c.duty, offFrom: w.hold.offFrom, offTo: w.hold.offTo, week: c.week, line: c.line, amount: w.hold.amount };
  return said[part];
};

/** A change in one line, as it is kept and as it is heard. */
export const saidWhole = (w: WhatIfPageWords, change: WhatIfChange, parts: SentenceProps['parts']) => w.plain(change.kind, Object.fromEntries(Object.entries(parts).map(([part, said]) => [part, said.words])));

/** A part that can be pressed: its words, underlined, and a caret. It wraps inside itself where a name is longer than the page. */
function Live({ words, said, record, menu, onPress }: { words: string; said: string; record: boolean; menu?: { menu: true; open: boolean }; onPress: () => void }) {
  const { c, touch } = useLook();
  return (
    <Target
      to={{ onPress }}
      aria-label={`${said}: ${words}`}
      aria-haspopup={menu ? 'menu' : 'dialog'}
      aria-expanded={menu?.open}
      style={({ hovered }) => ({ maxWidth: '100%', minHeight: touch ? 44 : LINE, justifyContent: 'flex-end', borderBottomWidth: 1.5, borderColor: hovered || menu?.open ? c.ink : c.control })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 3 }}>
        <Words as="name" weight="600" record={record ? 'whole' : undefined} piece={!record} style={{ flexShrink: 1 }}>
          {words}
        </Words>
        <Icon icon={CaretDownIcon} size={14} weight="bold" color={c.mute} />
      </View>
    </Target>
  );
}

/** What stands together at a line's end: a name alone, and the words around a number or a day with it, "is 50% done". */
function together(line: readonly SentenceBit[], named: (part: Part) => boolean): SentenceBit[][] {
  const out: SentenceBit[][] = [];
  let run: SentenceBit[] | null = null;
  for (const bit of line) {
    if ('part' in bit && named(bit.part as Part)) {
      out.push([bit]);
      run = null;
    } else if (run) run.push(bit);
    else out.push((run = [bit]));
  }
  return out;
}

/** One change as a sentence whose parts are pressed to change it: a question that the end date under it answers. In Arabic each name has a line of its own, under the words that lead to it. */
export function Sentence({ w, change, parts, asked, onPart, shares }: SentenceProps) {
  const { touch, rtl } = useLook();
  const whole = saidWhole(w, change, parts);
  const bitOf = (bit: SentenceBit, key: string) => {
    if ('words' in bit)
      return bit.words.split(' ').map((word, i) => (
        <View key={`${key}:${i}`} style={{ minHeight: LINE, justifyContent: 'flex-end', paddingBottom: 4.5 }}>
          <Words as="name" weight="500">
            {word}
          </Words>
        </View>
      ));
    const part = bit.part as Part;
    const said = parts[part];
    if (!said) return null;
    if (part === 'late')
      return (
        <View key={key} style={{ minHeight: LINE, justifyContent: 'flex-end', paddingBottom: 4.5 }}>
          <Words as="name" weight="500" piece>
            {said.words}
          </Words>
        </View>
      );
    if (!onPart || part === 'week')
      return (
        <View key={key} style={{ minHeight: LINE, maxWidth: '100%', justifyContent: 'flex-end', paddingBottom: 4.5 }}>
          <Words as="name" weight="600" record={said.record ? 'whole' : undefined} piece={!said.record}>
            {said.words}
          </Words>
        </View>
      );
    if (part === 'share' && shares)
      return (
        <Menu
          key={key}
          label={w.choose.share}
          button={(way) => <Live words={said.words} said={saidOf(w, part)} record={false} menu={way.opens} onPress={way.onPress} />}
          groups={[shares.of().map(({ percent, note }) => ({ words: w.percent(percent), note, on: percent === shares.chosen, onPress: () => shares.onChoose(percent) }))]}
        />
      );
    return <Live key={key} words={said.words} said={saidOf(w, part)} record={!!said.record} onPress={() => onPart(part)} />;
  };
  return (
    <View role="group" aria-label={whole} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: rtl ? 40 : 6, rowGap: touch ? 0 : 2 }}>
      {sentenceBits(asked === undefined ? w.says[change.kind] : w.asks(change.kind, asked)).map((piece, i) => (
        <View key={i} style={{ maxWidth: '100%', rowGap: touch ? 0 : 2 }}>
          {piece.map((line, j) => (
            <View key={j} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 6, rowGap: touch ? 0 : 2 }}>
              {together(line, (part) => !!parts[part]?.record).map((bits, k) => (
                <View key={k} style={{ maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 6, rowGap: touch ? 0 : 2 }}>
                  {bits.map((bit, n) => bitOf(bit, `${i}:${j}:${k}:${n}`))}
                </View>
              ))}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
