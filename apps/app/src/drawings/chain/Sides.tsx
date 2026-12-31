import type { ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, laySides, type SidesForm } from '@almodeer/charts';
import { ownDay, partsWords, slipDue } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Act } from '../../kit/parts/Buttons';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Stone } from '../marks';
import { Shapes } from '../Shapes';
import type { SidesPiece, SidesProps } from './contract';
import { monthOf, placed, useAxisWords, useWorkRoom } from './shared';

/** What each side owes the other, each at its date, on one line of time. */
export function Sides({ today, from, label, mine, theirs, pieces, onList }: SidesProps) {
  const { locale } = useLook();
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const byId = new Map(pieces.map((p) => [p.id, p]));
  const dueOf = (p: SidesPiece) => slipDue({ locale, today }, p.due, true);
  const heard = (p: SidesPiece) => [p.name, `${p.mine ? mine : theirs} ${dueOf(p)}`, p.stands?.words].filter(Boolean).join(locale === 'ar' ? '، ' : ', ');
  const rows = pieces.map((p) => ({ id: p.id, mine: p.mine, due: dayNumber(ownDay(p.due)), or: p.due.or ? dayNumber(p.due.or) : null, done: p.done, late: p.stands?.tone === 'late', line: `${dueOf(p)} ${p.name} ${p.stands?.words ?? ''}` }));

  return (
    <Drawing
      said={`${label}. ${pieces.map(heard).join('. ')}`}
      draw={(room) => {
        const laid = laySides(roomOf(room), { today: dayNumber(today), from: dayNumber(from), rows, monthName: monthOf(locale) });
        const words = (key: string): ReactNode => {
          if (key === 'more')
            return (
              <Act small onPress={onList}>
                {partsWords(locale).more(laid.left)}
              </Act>
            );
          if (key.startsWith('side:'))
            return (
              <Words as="note" weight="600" align={laid.form === 'facing' && key === 'side:mine' ? 'end' : 'start'}>
                {key === 'side:mine' ? mine : theirs}
              </Words>
            );
          const piece = key.startsWith('row:') && byId.get(key.slice(4));
          return piece ? <Piece of={piece} date={dueOf(piece)} side={piece.mine ? mine : theirs} form={laid.form} /> : axis(key);
        };
        return { height: laid.height, under: <Shapes of={laid.under} />, over: <Shapes of={laid.over} />, labels: placed(laid.places, words, (key) => key !== 'more') };
      }}
    />
  );
}

const TONE = { mute: 'mute', risk: 'riskInk', late: 'lateInk' } as const;

/** One piece's words: on a line beside its stem, or its name with its date under or over it. */
function Piece({ of: { name, stands, mine, due }, date, side, form }: { of: SidesPiece; date: string; side: string; form: SidesForm }) {
  const at = form === 'facing' && mine ? 'end' : 'start';
  const as = form === 'standing' ? 'small' : 'note';
  const strong = form === 'lying' || (stands !== null && stands.tone !== 'mute');
  // A day off is said with its working day, which is more than a narrow line holds. Only beside a stem is there one line for all of it.
  const when = (
    <Words as={as} weight={strong ? '600' : undefined} tone={strong ? 'ink' : 'mute'} piece={form === 'lying' || !due.off}>
      {date}
    </Words>
  );
  const how = stands ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
      {stands.tone === 'risk' ? <Stone state="risk" /> : null}
      <Words as={as} weight={stands.tone === 'mute' ? undefined : '600'} tone={TONE[stands.tone]}>
        {stands.words}
      </Words>
    </View>
  ) : null;
  if (form === 'lying')
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {when}
        <Words as="note" record={1}>
          {name}
        </Words>
        {how}
      </View>
    );
  // On a phone whose it is comes first, and what is only said of a piece goes on in the same line.
  const said = form === 'standing' && stands?.tone === 'mute' ? ` · ${stands.words}` : '';
  const under = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, justifyContent: at === 'end' ? 'flex-end' : 'flex-start' }}>
      {form === 'standing' ? (
        <Words as="small" tone="mute">
          {side} · {when}
          {said}
        </Words>
      ) : (
        when
      )}
      {said ? null : how}
    </View>
  );
  const called = (
    <Words weight="600" tight record="longer" align={at}>
      {name}
    </Words>
  );
  return form === 'standing' ? (
    <>
      {under}
      {called}
    </>
  ) : (
    <>
      {called}
      {under}
    </>
  );
}
