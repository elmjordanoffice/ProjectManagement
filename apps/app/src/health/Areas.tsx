import { View } from 'react-native';
import { healthPageWords, type RingDomainWord } from '@almodeer/i18n';
import { Stones } from '../drawings';
import { Target, useLook, usePage, Words } from '../kit';
import { pressedIn } from '../kit/parts/Buttons';
import type { Area } from './compose';
import { Bits } from './Bits';

export interface AreasProps {
  areas: readonly Area[];
  open: RingDomainWord;
  onOpen: (domain: RingDomainWord) => void;
}

const GAP = 22;
/** What an area needs beside others, before the reader's letters: its longest name, or a row of its stones. */
const LEAST = 116;
/** All of them in one line, or in two. */
const ACROSS = [7, 4] as const;

/** The areas, the worst first: each with its checks as stones and its one reason, side by side or, where that leaves them no room, under each other. */
export function Areas(props: AreasProps) {
  const { locale, layout, scale } = useLook();
  const { width } = usePage();
  const across = layout === 'phone' ? undefined : ACROSS.find((n) => (width - GAP * (n - 1)) / n >= LEAST * scale);
  return (
    <View role="group" aria-label={healthPageWords(locale).areas}>
      {across ? <Lying {...props} each={Math.floor(((width - GAP * (across - 1)) / across) * 10) / 10} /> : <Standing {...props} />}
    </View>
  );
}

/** The open one has a heavy line over it, which grows upward, so nothing under it moves. */
const LINE = { rest: 2, open: 5 };

function Lying({ areas, open, onOpen, each }: AreasProps & { each: number }) {
  const { c } = useLook();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 20 }}>
      {areas.map((area) => {
        const on = area.domain === open;
        return (
          <Target key={area.domain} to={{ onPress: () => onOpen(area.domain) }} {...pressedIn(on)} style={{ width: each, minHeight: 44, paddingTop: LINE.rest + 14, paddingBottom: 12, gap: 9, justifyContent: 'flex-start' }}>
            {({ hovered }) => (
              <>
                <View aria-hidden style={{ position: 'absolute', top: LINE.rest - LINE[on ? 'open' : 'rest'], start: 0, end: 0, height: LINE[on ? 'open' : 'rest'], backgroundColor: on ? c.ink : c.planned }} />
                <Name on={on} hovered={hovered}>
                  {area.name}
                </Name>
                <Stones said={area.said} of={area.stones} />
                <Words as="small" tone="mute">
                  <Bits of={area.why} />
                </Words>
              </>
            )}
          </Target>
        );
      })}
    </View>
  );
}

function Standing({ areas, open, onOpen }: AreasProps) {
  const { c, scale } = useLook();
  // Large letters leave the stones no room at the row's end, so every row has them under its name.
  const under = scale >= 1.25;
  return areas.map((area, i) => (
    <View key={area.domain} style={i ? { borderTopWidth: 1, borderColor: c.hair } : null}>
      <Target to={{ onPress: () => onOpen(area.domain) }} {...pressedIn(area.domain === open)} style={{ minHeight: 48, paddingVertical: 11, gap: under ? 6 : 2 }}>
        {({ hovered }) => (
          <>
            <View style={under ? { gap: 6 } : { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Name on={area.domain === open} hovered={hovered}>
                {area.name}
              </Name>
              <Stones said={area.said} of={area.stones} />
            </View>
            <Words as="note" tone="mute">
              <Bits of={area.why} />
            </Words>
          </>
        )}
      </Target>
    </View>
  ));
}

function Name({ on, hovered, children }: { on: boolean; hovered: boolean; children: string }) {
  const { c } = useLook();
  return (
    <View style={{ alignSelf: 'flex-start', borderBottomWidth: 1.5, borderColor: on ? c.ink : hovered ? c.control : 'transparent' }}>
      <Words weight="600" tight>
        {children}
      </Words>
    </View>
  );
}
