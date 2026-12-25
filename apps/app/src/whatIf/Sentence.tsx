import { View } from 'react-native';
import { sentenceBits, type SentenceBit, type WhatIfPageWords } from '@almodeer/i18n';
import type { WhatIfChange } from '@almodeer/domain';
import { useLook } from '../kit/look';
import { Menu } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { Icon } from '../ui/Icon';
import { CaretDownIcon } from '../ui/icons';
import { web } from '../ui/web';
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

/** From one line of the sentence to the next, and how far over and under its words a part is pressed: 34 to a pointer, 44 to a finger. */
const LINE = { mouse: 34, touch: 36 } as const;
const REACH = { mouse: 5, touch: 13 } as const;

/** What a part that can be pressed is, for who hears it. */
const saidOf = (w: WhatIfPageWords, part: Exclude<Part, 'late'>): string => {
  const c = w.choose;
  const said: Record<Exclude<Part, 'late'>, string> = { task: c.task, from: c.from, share: c.share, days: c.days, on: w.hold.arrives, entry: c.entry, duty: c.duty, offFrom: w.hold.offFrom, offTo: w.hold.offTo, week: c.week, line: c.line, amount: w.hold.amount };
  return said[part];
};

/** A change in one line, as it is kept and as it is heard. */
export const saidWhole = (w: WhatIfPageWords, change: WhatIfChange, parts: SentenceProps['parts']) => w.plain(change.kind, Object.fromEntries(Object.entries(parts).map(([part, said]) => [part, said.words])));

/** A part that can be pressed: its words, underlined, and a caret. It runs on in the sentence, over as many lines as its words need. */
function Live({ words, said, menu, onPress }: { words: string; said: string; menu?: { menu: true; open: boolean }; onPress: () => void }) {
  const { c, touch } = useLook();
  return (
    <Target
      inWords
      to={{ onPress }}
      aria-label={`${said}: ${words}`}
      aria-haspopup={menu ? 'menu' : 'dialog'}
      aria-expanded={menu?.open}
      style={{ paddingVertical: touch ? REACH.touch : REACH.mouse }}
    >
      {({ hovered }) => (
        <Words weight="600">
          <Words style={[{ textDecorationLine: 'underline', textDecorationColor: hovered || menu?.open ? c.ink : c.control }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: '5px' })]}>{words}</Words>
          {/* A browser breaks a line before a mark, whatever stands there, unless the mark and the space before it are held on one line. */}
          <Words style={web({ whiteSpace: 'nowrap' })}>
            {'\u00a0'}
            <Icon icon={CaretDownIcon} size={13} weight="bold" color={c.mute} />
          </Words>
        </Words>
      )}
    </Target>
  );
}

/** One change as a sentence whose parts are pressed to change it: a question that the end date under it answers. */
export function Sentence({ w, change, parts, asked, onPart, shares }: SentenceProps) {
  const { layout, letters, touch } = useLook();
  const as = layout === 'phone' ? 'body' : 'name';
  const lineHeight = Math.max(touch ? LINE.touch : LINE.mouse, letters(as).lineHeight * 1.25);
  const bitOf = (bit: SentenceBit, key: number) => {
    if ('words' in bit) return bit.words;
    const part = bit.part as Part;
    const said = parts[part];
    if (!said) return null;
    // It begins with a comma, which stays with the day before it.
    if (part === 'late') return `\u2060${said.words}`;
    if (!onPart || part === 'week')
      return (
        <Words key={key} weight="600" piece={!said.record}>
          {said.words}
        </Words>
      );
    // A day, a share and a number of days hold together; a name breaks between its words, as the rest of the sentence does.
    const words = said.record ? said.words : said.words.replaceAll(' ', '\u00a0');
    if (part === 'share' && shares)
      return (
        <Menu
          key={key}
          inWords
          label={w.choose.share}
          button={(way) => <Live words={words} said={saidOf(w, part)} menu={way.opens} onPress={way.onPress} />}
          groups={[shares.of().map(({ percent, note }) => ({ words: w.percent(percent), note, on: percent === shares.chosen, onPress: () => shares.onChoose(percent) }))]}
        />
      );
    return <Live key={key} words={words} said={saidOf(w, part)} onPress={() => onPart(part)} />;
  };
  return (
    <View role="group" aria-label={saidWhole(w, change, parts)}>
      <Words as={as} weight="500" balance style={[{ lineHeight }, web({ whiteSpace: 'normal' })]}>
        {sentenceBits(asked === undefined ? w.says[change.kind] : w.asks(change.kind, asked)).map(bitOf)}
      </Words>
    </View>
  );
}
