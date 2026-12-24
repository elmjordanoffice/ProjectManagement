/** The parts that every view of Tasks draws its pieces with. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { nameList, type SayPart } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Diamond, Face } from '../drawings/marks';
import { edge } from '../kit/edge';
import { useLook } from '../kit/look';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, CaretUpIcon, CheckIcon, DotsThreeIcon } from '../ui/icons';
import { domProps, web } from '../ui/web';
import { mark } from '../schedule/mark';
import { Name, Parts, type Faces } from '../schedule/type';
import type { Row } from './board';
import type { TasksPage } from './useTasks';

/** So that what is pressed can reach over the whole of what it stands in. */
export const LEVEL = [{ position: 'static' as const }, web({ zIndex: 'auto' })];

/** Whoever has it: their faces, or the place nobody has yet. Where no names are written beside them, the faces are heard as the names. */
export function FacesOf({ row, most = 2, apart = false, beside = false }: { row: Row; most?: number; /** Their names are written beside them. */ beside?: boolean; /** On a chosen row, whose grey is a colleague's own: a line of paper keeps each face a circle. */ apart?: boolean }) {
  const { c, locale, m } = useLook();
  const heard = beside ? { 'aria-hidden': true } : { role: 'img' as const, accessible: true, 'aria-label': row.owners.length ? nameList(locale, row.owners) : m.task.nobody };
  if (!row.owners.length)
    return (
      <View {...heard}>
        <Face size="small" />
      </View>
    );
  return (
    <View {...heard} style={{ flexDirection: 'row', gap: 4 }}>
      {row.owners.slice(0, most).map((name, i) => (
        <View key={name} style={{ borderRadius: 16, boxShadow: apart ? `0 0 0 1.5px ${c.paper}` : undefined }}>
          <Face initials={initialsOf(name)} side={row.sides[i]} size="small" />
        </View>
      ))}
    </View>
  );
}

/** The one look of a milestone, before its name: hollow until it is met. */
export function MilestoneOf({ row }: { row: Row }) {
  const { scale } = useLook();
  if (!row.task.milestone) return null;
  return (
    <View style={{ height: 20 * scale, justifyContent: 'center', marginStart: -2 }}>
      <Diamond state={row.task.status === 'done' ? 'met' : 'promised'} r={5} said={undefined} />
    </View>
  );
}

/** A circle that is filled once the work is done. Where this person can't say so, only what is done has a mark. */
export function Tick({ row, may, w, tick, size }: { row: Row; may: boolean; w: TasksPage['w']; tick: TasksPage['tick']; size: 32 | 44 }) {
  const { c } = useLook();
  const { task } = row;
  const done = task.status === 'done';
  const circle = (hovered: boolean) => (
    <View style={[{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, done ? { backgroundColor: c.ink } : edge(hovered ? c.ink : c.control, hovered ? 2 : 1.5)]}>
      {done ? <Icon icon={CheckIcon} weight="bold" size={12} color={c.paper} /> : null}
    </View>
  );
  const box = { width: size, height: size, alignItems: 'center', justifyContent: 'center' } as const;
  if (!may) return <View style={box}>{done ? circle(false) : null}</View>;
  return (
    <Target to={{ onPress: () => tick(task) }} role="checkbox" aria-checked={done} aria-label={w.named(w.list.tick, task.name)} ring="inside" style={[box, { borderRadius: size / 2 }]}>
      {({ hovered }) => circle(hovered)}
    </Target>
  );
}

/** Shows the rest of a list, or puts it away: its words with the way it goes beside them. */
export function Unfold({ children, open, id, onPress, large = false, caret = true, landing }: { children: string; open: boolean; /** What it shows. */ id: string; onPress: () => void; large?: boolean; caret?: boolean; landing?: string }) {
  const { c, rtl } = useLook();
  const place = usePlace<TargetNode>(landing);
  return (
    <Target ref={place} to={{ onPress }} aria-expanded={open} {...domProps({ 'aria-controls': open ? id : undefined })} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, minWidth: 44, zIndex: 2 }}>
      {({ hovered }) => (
        <>
          <Words
            as={large ? 'body' : 'note'}
            weight="600"
            tight={large}
            style={[{ flexShrink: 1, textDecorationLine: 'underline', textDecorationColor: hovered ? c.ink : c.control }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: rtl ? '7px' : '5px' })]}
          >
            {children}
          </Words>
          {caret ? <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={12} color={c.ink} /> : null}
        </>
      )}
    </Target>
  );
}

/** A piece in a short list: who has it, its name, how it stands, and a day at its end. The whole of it is pressed. */
export function PieceRow({
  row,
  faces,
  line,
  end,
  lead,
  first = false,
  plain = false,
  pulls = false,
  onOpen,
}: {
  row: Row;
  faces: Faces;
  line?: readonly SayPart[] | undefined;
  end?: ReactNode;
  /** What stands before its name in place of a face. */
  lead?: ReactNode;
  first?: boolean;
  /** Its line is as large as its name, where the list is what the page is about. */
  plain?: boolean;
  /** It can be pulled to another column of the board. */
  pulls?: boolean;
  onOpen: (id: string) => void;
}) {
  const { c, scale } = useLook();
  const { task } = row;
  const place = usePlace<TargetNode>(`task:${task.id}`);
  const large = scale >= 1.4;
  return (
    <View role="listitem" {...(pulls ? mark({ card: task.id, flat: '' }) : {})} style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair, minHeight: lead ? 48 : 52, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {lead ?? <FacesOf row={row} most={1} />}
      <View style={[LEVEL, { flex: 1, minWidth: 0 }, large ? null : { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <View style={[LEVEL, large ? null : { flex: 1 }, { minWidth: 0 }]}>
          <View style={[LEVEL, { flexDirection: 'row', gap: 8 }]}>
            <MilestoneOf row={row} />
            <Target ref={place} to={{ onPress: () => onOpen(task.id) }} style={[LEVEL, { flex: 1, minWidth: 0 }]}>
              {({ hovered }) => (
                <>
                  <Name faces={faces} name={task.name} weight="500" hovered={hovered} />
                  <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 1 }} />
                </>
              )}
            </Target>
          </View>
          {line?.length ? <Parts of={line} faces={faces} as={plain ? 'note' : 'small'} /> : null}
        </View>
        {end}
      </View>
    </View>
  );
}

/** The three dots in a card's corner, which move it. */
export function MoveButton({ id, label, open, size, onPress }: { id: string; label: string; open: boolean; size: number; onPress: () => void }) {
  const { c, touch } = useLook();
  const place = usePlace<TargetNode>(`move:${id}`);
  return (
    <Target
      ref={place}
      to={{ onPress }}
      aria-label={label}
      aria-expanded={open}
      {...domProps({ 'aria-haspopup': 'menu' })}
      {...mark({ more: '' })}
      style={({ hovered }) => ({ width: size, height: size, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, backgroundColor: hovered || open ? c.hover : undefined })}
    >
      <Icon icon={DotsThreeIcon} weight="bold" size={18} color={touch ? c.mute : c.ink} />
    </Target>
  );
}
