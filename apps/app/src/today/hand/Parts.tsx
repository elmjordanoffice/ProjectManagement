import { createContext, useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { FigureLine, Rows, Second, Tile, TileActs, useLook, Words, type Due } from '../../kit';
import { Digits } from '../../kit/tiles/Figure';
import { useDayPage } from '../day';

export { scope } from './Passes';

/** Whether the thing in hand stands first on its page. Under something else it is as high as its own words: its button can't lie in the same place each time there. */
export const StandsFirst = createContext(true);

/** What is said of the thing in hand has one height on a phone, whatever it is, so that what there is to do lies under the thumb each time. */
const SAID = 247;
/** In the lowest windows it is this much less, so that the first thing to do is whole over the tab bar there too. */
const LOW = { under: 600, less: 36 };

/** What the thing in hand says, over what can be done with it. On a page whose things keep their place it is as high as it is. */
export function HandSays({ high = SAID, children }: { /** Of the manager's things unless the page says otherwise. */ high?: number; children: ReactNode }) {
  const { window } = useLook();
  return <View style={useOneHeight() ? { minHeight: window.height < LOW.under ? high - LOW.less : high } : null}>{children}</View>;
}

/** What is left of its height stands at its foot. */
export const HandEnds = () => (useOneHeight() ? <View style={{ flexGrow: 1 }} /> : null);

function useOneHeight(): boolean {
  const { layout } = useLook();
  const { leaves } = useDayPage();
  return useContext(StandsFirst) && leaves && layout === 'phone';
}

interface NextTileProps {
  /** The matter it brings to the front. */
  of: string;
  size: TileSize;
  name: string;
  /** What is asked, as it was written, and a line on it. */
  what: string;
  why?: string | null | undefined;
  /** What there is to choose from. */
  choices?: readonly string[];
  on: string | null;
  by: string | null;
  does: string;
}

/** A thing that is dealt with on the dark tile: what it is, how long there is, and the way to bring it there. */
export function NextTile({ of, size, name, what, why, choices = [], on, by, does }: NextTileProps) {
  const { bring, say, today } = useDayPage();
  const days = on === null ? 0 : calendarDaysBetween(today, on);
  return (
    <Tile size={size} name={name}>
      {on === null ? null : <FigureLine {...(days < 0 ? { ...say.daysOff(-days), tone: 'late' as const } : say.daysLeft(days))} {...(by ? { note: by } : {})} />}
      <View style={{ marginTop: 18, gap: 6 }}>
        <Words weight="600" record="whole" heading={3} balance>
          {what}
        </Words>
        {why ? (
          <Words as="note" tone="mute" record="whole" balance>
            {why}
          </Words>
        ) : null}
        {choices.length ? (
          <View style={{ marginTop: 10 }}>
            <Rows>
              {choices.map((one) => (
                <View key={one} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Words record>{one}</Words>
                </View>
              ))}
            </Rows>
          </View>
        ) : null}
      </View>
      <TileActs>
        <Second onPress={() => bring(of)} said={`${does}: ${what}`}>
          {does}
        </Second>
      </TileActs>
    </Tile>
  );
}

/** The next date of the contract, where one thing is all that waits. */
export function ContractNext({ name, due }: { name: string; due: Due }) {
  const { hand } = useDayPage();
  const { figure, words } = hand.nextOn(due);
  return (
    <Tile size="full" name={hand.next.name}>
      <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {figure ? <Digits size="tile">{figure}</Digits> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Words as="note" tone="mute">
            {words}
          </Words>
          <Words weight="600" record>
            {name}
          </Words>
        </View>
      </View>
    </Tile>
  );
}
