import { useState } from 'react';
import { View } from 'react-native';
import type { ShareRole } from '@almodeer/domain';
import { interpolate, outgoingPageWords, partsWords, slipDay } from '@almodeer/i18n';
import { Act, Acts, Go, Panel, useLook, useRest, Words } from '../kit';
import { Ticks } from '../documents/FileFields';
import { useDay } from '../living/outgoing/DayPanels';
import { Asked } from '../reports/paper/panels';
import { Note } from './giving';

export interface HowSent {
  on: string;
  share: ShareRole[];
  to: string[];
}

interface HowPanelProps {
  words: { title: string; on: string; today: string; approvedToday: string; first: string; early: string; to: string; toNote: string; readers: string; keep: string };
  /** Who reads it here in any case. */
  always: string;
  nobody: string;
  today: string;
  /** The day it was approved: it can't have gone earlier. */
  approved: string;
  how: HowSent;
  /** `near` is one it is written for. The others wait behind a press, unless one of them was ticked already. */
  people: readonly { id: string; name: string; note?: string; near?: boolean }[];
  /** Who else may read it here. A role that may not read all of it can't be ticked, and says why. */
  roles: readonly { id: ShareRole; words: string; why: string | null }[];
  onKeep: (how: HowSent) => void;
  onClose: () => void;
}

/** This many of the others are no list worth folding. */
const FEW = 2;

const flip = <T extends string>(all: readonly T[], id: T): T[] => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]);

/** How a paper was sent: the day it went, who it went to, and who else reads it here. */
export function HowPanel({ words: w, always, nobody, today, approved, how, people, roles, onKeep, onClose }: HowPanelProps) {
  const { locale } = useLook();
  const date = (day: string) => slipDay({ locale, today }, day);
  const { day, field } = useDay({ today, from: approved }, { label: w.on, first: w.first, early: interpolate(w.early, { date: date(approved) }), chosen: how.on });
  const [share, setShare] = useState(how.share);
  const [to, setTo] = useState(how.to);
  const [all, setAll] = useState(false);
  const rest = useRest();
  const first = people.filter((p) => p.near || how.to.includes(p.id));
  const others = people.filter((p) => !first.includes(p));
  const folded = !all && first.length > 0 && others.length > FEW;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <Acts>
          <Go notYet={!to.length ? nobody : day ? null : outgoingPageWords(locale).day.choose} onPress={() => day && onKeep({ on: day, share, to })}>
            {w.keep}
          </Go>
        </Acts>
      }
    >
      <View style={{ gap: 28 }}>
        <Asked title={w.to} note={w.toNote}>
          <Ticks label={w.to} of={[...first, ...(folded ? [] : others)].map((p) => ({ id: p.id, words: p.name, record: true, ...(p.note ? { note: p.note } : {}), on: to.includes(p.id) }))} onFlip={(id) => setTo((was) => flip(was, id))} />
          {folded ? (
            <Acts>
              <Act small onPress={() => rest(`tick:${others[0]!.id}`, () => setAll(true))}>
                {partsWords(locale).more(others.length)}
              </Act>
            </Acts>
          ) : null}
        </Asked>
        <Asked title={w.on}>
          {approved === today ? (
            <>
              <Words weight="600">{interpolate(w.today, { date: date(today) })}</Words>
              <Note>{w.approvedToday}</Note>
            </>
          ) : (
            field
          )}
        </Asked>
        <Asked title={w.readers} note={always}>
          <Ticks label={w.readers} of={roles.map((r) => ({ id: r.id, words: r.words, on: share.includes(r.id), off: !!r.why, note: r.why ?? undefined }))} onFlip={(id) => setShare((was) => flip(was, id as ShareRole))} />
        </Asked>
      </View>
    </Panel>
  );
}
