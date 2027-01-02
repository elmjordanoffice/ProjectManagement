import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { partsWords, type ScheduleWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Grown } from '../kit/frame/Grown';
import { useLook } from '../kit/look';
import { Act, Done, FootBar, Go, Menu, Tool, useTell } from '../kit/parts';
import { Warning } from '../kit/parts/Warning';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { usePlanActions } from '../plan/actions';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import type { Waits } from '../plan/waits';
import type { PlanSaid } from '../plan/said';
import { canIndent, canMove, canOutdent, sequenceLinks, tasksIn, topMost } from '../plan/selection';
import { LastElsewhere, Saving } from '../state/historyParts';
import { Icon, type IconComponent } from '../ui/Icon';
import { ArrowDownIcon, ArrowUpIcon, CalendarDotsIcon, CheckCircleIcon, LinkSimpleIcon, TextIndentIcon, TextOutdentIcon, TrashIcon, UserPlusIcon, XIcon } from '../ui/icons';
import { domProps } from '../ui/web';
import { outlineKeys } from './keys';
import { NewDaysEnd, NewDaysLines, NewDaysOnPhone, NewDaysStacked, type Answer } from './NewDaysBar';

/** Where the project's own milestone lands if everything unfinished starts today, and what the plan would lose by it. */
export interface Landing {
  /** If the rest goes to plan. Null while no work leads to it, which is said in its place (`Waits`). */
  on: string | null;
  late: boolean;
  /** The plan's own day for it, while that is another. */
  planned: string | null;
  missed: number;
  /** Some of the contract's dates are missed already, and these come to them. */
  more: boolean;
}

/** What the move would do. Only those who can make it are asked. */
export interface Move {
  count: number;
  kept: number;
  /** Sprints whose days have passed are closed first. */
  closeFirst: string[];
  waiting: boolean;
  go: () => void;
  /** Opens all of it by name. Null where nothing moves, is missed or is held. */
  see: (() => void) | null;
}

const LAND = 'schedule-move';
/** How long a line about what was done stays; twice that while it holds the way back. */
const STAYS = 6000;

/** When it lands, or that no work leads to it yet. */
function Lands({ landing, waits, w }: { landing: Landing | null; waits: Waits | null; w: ScheduleWords }) {
  if (!landing?.on) return waits ? <Words weight="600">{waits.title}</Words> : null;
  return (
    <Words weight="600">
      {w.foot.lands}
      <Words tone={landing.late ? 'lateInk' : 'ink'} weight="600" piece>
        {w.long(landing.on)}
      </Words>{' '}
      <Words weight="600" piece>
        {w.foot.basis}
      </Words>
    </Words>
  );
}

/** Trying a change; or, while no work leads to go-live and no change can move it, choosing what comes before it. */
function Try({ small, waits, whatIf, w }: { small?: boolean; waits: Waits | null; whatIf: string | null; w: ScheduleWords }) {
  if (waits?.way) {
    const { words, ...way } = waits.way;
    return (
      <Act small={small} {...way}>
        {words}
      </Act>
    );
  }
  return whatIf ? (
    <Act small={small} href={whatIf}>
      {w.foot.whatIf}
    </Act>
  ) : null;
}

interface Answers {
  landing: Landing | null;
  /** What stands in the place of the day while no work leads to go-live. */
  waits: Waits | null;
  w: ScheduleWords;
  whatIf: string | null;
}

/** What the plan says until it is moved, and what would be missed. */
function under(landing: Landing | null, waits: Waits | null, move: Move | null, w: ScheduleWords, short: boolean): string {
  const said = [
    waits?.dates,
    !short && landing?.planned ? w.fill(w.foot.until, { date: w.long(landing.planned) }) : null,
    landing?.missed ? w.count(landing.more ? w.foot.wouldMissToo : w.foot.wouldMiss, landing.missed) : null,
    ...(move?.closeFirst ?? []).map((name) => w.named(w.foot.closeFirst, name)),
    move?.kept ? w.count(w.foot.kept, move.kept) : null,
    move && move.count === 0 ? w.foot.nothingToMove : null,
  ];
  return said.filter(Boolean).join(' ');
}

/** In a window narrower than this for its text what a change does has no room beside who has new days. */
const STACKS = 900;
/** A line that holds a name in other letters is up to a point higher, and the bar has two such lines. */
const SPARE = 2;

/** The dates from today, and the one action that makes them the plan's. What a bar in the hand does to the plan is said in the same bar, by either reading, and stands still there while the paper moves. */
export function MoveBar({ landing, waits, move, w, whatIf, answer, place, ...on }: Answers & { move: Move | null; answer: Answer | null; place?: 'said' } & Omit<ComponentProps<typeof NewDaysEnd>, 'answer' | 'w' | 'named'>) {
  const { layout, scale, window } = useLook();
  const note = under(landing, waits, move, w, layout === 'tablet');
  // In the hand the words change with each day. The bar keeps the most room that they took, and its first line its place. It has
  // what they may still need from the start, because its height is heard only after it was drawn.
  const [tall, setTall] = useState(0);
  if (!answer && tall) setTall(0);
  const keeps = { flex: 1, minWidth: 0, minHeight: tall, paddingBottom: answer && !tall ? SPARE : 0 };
  const grows = answer && !answer.made ? ({ nativeEvent: { layout: now } }: LayoutChangeEvent) => setTall((was) => Math.max(was, now.height)) : undefined;
  if (answer && (layout === 'phone' || window.width < STACKS * scale)) {
    const All = layout === 'phone' ? NewDaysOnPhone : NewDaysStacked;
    return (
      <FootBar {...(place ? { place } : {})}>
        <View style={keeps} onLayout={grows}>
          <All answer={answer} w={w} {...on} />
        </View>
      </FootBar>
    );
  }
  return (
    <FootBar
      {...(place ? { place } : {})}
      wordy={!answer}
      acts={
        answer ? (
          <NewDaysEnd answer={answer} w={w} named={layout === 'desktop'} {...on} />
        ) : move ? (
          <>
            {move.see ? (
              <Act onPress={move.see} landing="schedule-moves">
                {w.foot.see}
              </Act>
            ) : null}
            <Try waits={waits} whatIf={whatIf} w={w} />
            {move.count ? (
              <Go onPress={move.go} waiting={move.waiting} landing={LAND}>
                {w.count(w.foot.move, move.count)}
              </Go>
            ) : null}
          </>
        ) : undefined
      }
    >
      {/* Whether a part's size is heard is settled as it comes, so what answers is a part of its own. */}
      <View key={answer ? 'answer' : 'lands'} style={keeps} onLayout={grows}>
        {answer ? <NewDaysLines said={answer.said} /> : <Lands landing={landing} waits={waits} w={w} />}
        {note && !answer ? (
          <Words as="note" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
    </FootBar>
  );
}

/** On a phone the answer stands at the top of the list, and only its action is held at the foot. */
export function PhoneAnswer({ landing, waits, move, w, whatIf }: Answers & { move: Move | null }) {
  const note = under(landing, waits, move, w, false);
  return (
    <View style={{ marginTop: 12, marginBottom: 4 }}>
      <Lands landing={landing} waits={waits} w={w} />
      {note ? (
        <View style={{ marginTop: 3 }}>
          <Words as="note" tone="mute">
            {note}
          </Words>
        </View>
      ) : null}
      {move ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}>
          {move.see ? (
            <Act small onPress={move.see} landing="schedule-moves">
              {w.foot.see}
            </Act>
          ) : null}
          <Try small waits={waits} whatIf={whatIf} w={w} />
        </View>
      ) : null}
    </View>
  );
}

/** The held action: alone while the answer over the list is in sight, and beside its short form once that has gone. */
export function HeldBar({ landing, move, w, gone }: { landing: Landing | null; move: Move; w: ScheduleWords; gone: boolean }) {
  const { c, float, scale } = useLook();
  const said = gone && landing?.on ? { on: landing.on, late: landing.late } : null;
  const big = scale >= 1.4;
  return (
    <Grown how="message" solid place="foot" style={{ flexDirection: said && big ? 'column' : 'row', alignItems: said && big ? 'stretch' : 'center', gap: 14, padding: 8, borderRadius: corners.card, backgroundColor: c.raised, boxShadow: `0 0 0 1px ${c.hair}, ${float}` }}>
      {said ? (
        <View style={{ flex: big ? undefined : 1, paddingStart: 10 }}>
          <Words weight="600" tone={said.late ? 'lateInk' : 'ink'} piece>
            {w.fill(w.foot.short, { date: w.day(said.on) })}
          </Words>
          <Words as="small" tone="mute">
            {w.foot.basis}
          </Words>
        </View>
      ) : null}
      <View style={said && !big ? null : { flex: big && said ? undefined : 1 }}>
        <Go onPress={move.go} waiting={move.waiting} wide={!said || big} landing={LAND}>
          {w.count(w.foot.move, move.count)}
        </Go>
      </View>
    </Grown>
  );
}

/** What the move did, in its place, with the way back. */
export function MovedBar({ moved, undo, w }: { moved: number; undo: () => void; w: ScheduleWords }) {
  const { layout } = useLook();
  return (
    <FootBar>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Done words={w.count(w.foot.moved, moved)} undo={undo} landing={LAND} />
        {layout === 'phone' ? null : (
          <Words as="note" tone="mute">
            {w.foot.stays}
          </Words>
        )}
      </View>
    </FootBar>
  );
}

/** Where the words of a moved bar will stand: the server hasn't worked out the plan with it yet. */
export function PlanningBar() {
  const { m } = useLook();
  return (
    <FootBar place="said">
      <Saving words={m.feel.planning} />
    </FootBar>
  );
}

/** What was just done, or why it couldn't be, over the foot, with the way back. It is read out as it comes. */
export function SaidBar({ said, w, onGone, onBack }: { said: PlanSaid; w: Pick<ScheduleWords, 'letGo'>; onGone: () => void; /** Where the keyboard goes once a press here takes the bar away. */ onBack: () => void }) {
  const { locale } = useLook();
  const tell = useTell();
  const undo =
    said.undo &&
    (() => {
      said.undo?.();
      onBack();
    });
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    // What was said of a change goes with it when the change is refused.
    tell(said.tone === 'success' ? said.words : '');
    const wait = setTimeout(() => gone.current(), said.undo || said.tone === 'error' ? STAYS * 2 : STAYS);
    return () => clearTimeout(wait);
  }, [said, tell]);
  return (
    <FootBar
      place="said"
      acts={
        <Tool
          icon={XIcon}
          label={w.letGo}
          onPress={() => {
            onGone();
            onBack();
          }}
        />
      }
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        {said.tone === 'asked' ? (
          <LastElsewhere words={said.words} undo={said.undo} />
        ) : said.tone === 'success' ? (
          <>
            <Done words={said.words} undo={undo} />
            <Saving />
          </>
        ) : (
          <View role="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <Warning beside="body" size={18} />
            <Words weight="600" style={{ flexShrink: 1 }}>
              {said.words}
            </Words>
            {undo ? (
              <View style={{ marginVertical: -10 }}>
                <Act small onPress={undo}>
                  {partsWords(locale).undo}
                </Act>
              </View>
            ) : null}
          </View>
        )}
      </View>
    </FootBar>
  );
}

const Rule = () => {
  const { c } = useLook();
  return <View aria-hidden style={{ width: 1, height: 28, marginHorizontal: 6, backgroundColor: c.hair }} />;
};

/** A tool of the bar with its word beside it. */
function Pick({ icon, words, onPress, off, opens }: { icon: IconComponent; words: string; onPress: () => void; off?: boolean; opens?: { menu: true; open: boolean } }) {
  const { c } = useLook();
  return (
    <Target
      to={{ onPress: off ? () => undefined : onPress }}
      off={!!off}
      aria-expanded={opens?.open}
      {...domProps({ 'aria-haspopup': opens ? 'menu' : 'dialog' })}
      style={({ hovered }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, borderRadius: corners.field, backgroundColor: hovered && !off ? c.hover : undefined })}
    >
      <Icon icon={icon} size={20} color={off ? c.planned : c.ink} />
      <Words as="note" weight="600" tone={off ? 'mute' : 'ink'} piece>
        {words}
      </Words>
    </Target>
  );
}

const STATUSES: PlanTask['status'][] = ['not_started', 'in_progress', 'done'];
/** From this window on, what can be done to the chosen rows has its words beside the tools that move them. */
const NAMED = 1280;

/**
 * What can be done to several tasks at once, over the foot of what they were chosen in. Each is one change that one undo
 * takes back. `outline` holds the tools that move rows in the plan, where the rows stand in the plan's own order.
 */
export function PickBar({ snapshot, chosen, w, outline, onAssign, onShift, onDelete, onClear }: { snapshot: PlanSnapshot; chosen: ReadonlySet<string>; w: ScheduleWords; outline: boolean; onAssign: () => void; onShift: () => void; onDelete: () => void; onClear: () => void }) {
  const actions = usePlanActions();
  const { layout, rtl, scale, window } = useLook();
  const [busy, setBusy] = useState(false);
  const going = useRef(false);
  const tasks = tasksIn(snapshot.tasks, chosen);
  const tops = topMost(snapshot.tasks, chosen);
  const chain = sequenceLinks(snapshot.tasks, chosen, snapshot.links).length > 0;
  const none = tasks.length === 0;
  const keys = outlineKeys(rtl);
  const small = layout !== 'desktop' || scale >= 1.25 || (outline && window.width < NAMED * scale);
  // One press is one change: a second while the first is on its way would move the rows twice.
  const once = (run: () => Promise<unknown>) => () => {
    if (going.current) return;
    going.current = true;
    setBusy(true);
    void run().finally(() => {
      going.current = false;
      setBusy(false);
    });
  };
  const item = (icon: IconComponent, words: string, onPress: () => void, off: boolean, opens?: { menu: true; open: boolean }) =>
    small ? <Tool icon={icon} label={words} onPress={onPress} off={off} {...(opens ? { opens } : {})} /> : <Pick icon={icon} words={words} onPress={onPress} off={off} {...(opens ? { opens } : {})} />;
  const b = w.bulk;
  const count = (
    <Words as="note" weight="600" piece>
      {w.count(w.chosen, chosen.size)}
    </Words>
  );
  const change = (
    <>
      {item(UserPlusIcon, b.assign, onAssign, none)}
      {item(CalendarDotsIcon, b.shift, onShift, none)}
      <Menu
        label={b.status}
        button={({ opens, onPress }) => item(CheckCircleIcon, b.status, onPress, none, opens)}
        groups={[STATUSES.map((status) => ({ words: w.statuses[status], onPress: once(() => actions.setStatusMany(chosen, status)) }))]}
      />
      {item(LinkSimpleIcon, b.link, once(() => actions.linkInSequence(chosen)), !chain || busy)}
    </>
  );
  const place = outline ? (
    <>
      <Tool icon={TextOutdentIcon} directional label={b.outdent} keys={`Alt+Shift+${keys.outdent}`} off={busy || !canOutdent(tops)} onPress={once(() => actions.outdent(tops))} />
      <Tool icon={TextIndentIcon} directional label={b.indent} keys={`Alt+Shift+${keys.indent}`} off={busy || !canIndent(snapshot.tasks, tops)} onPress={once(() => actions.indent(tops))} />
      <Tool icon={ArrowUpIcon} label={b.up} keys="Alt+Shift+ArrowUp" off={busy || !canMove(snapshot.tasks, tops, 'up')} onPress={once(() => actions.move(tops, 'up'))} />
      <Tool icon={ArrowDownIcon} label={b.down} keys="Alt+Shift+ArrowDown" off={busy || !canMove(snapshot.tasks, tops, 'down')} onPress={once(() => actions.move(tops, 'down'))} />
    </>
  ) : null;
  const remove = <Tool icon={TrashIcon} label={b.delete} keys="Delete" onPress={onDelete} />;
  const letGo = <Tool icon={XIcon} label={b.none} keys="Escape" onPress={onClear} />;
  const end: ViewStyle = { marginStart: 'auto', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' };
  if (layout === 'phone') {
    return (
      <FootBar tight>
        <View role="toolbar" aria-label={b.label} style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
            {count}
            <View style={end}>
              {place}
              {letGo}
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginStart: -12 }}>
            {change}
            <View style={end}>{remove}</View>
          </View>
        </View>
      </FootBar>
    );
  }
  return (
    <FootBar tight>
      <View role="toolbar" aria-label={b.label} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', columnGap: 6 }}>
        {count}
        <Rule />
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: small ? 'wrap' : 'nowrap', alignItems: 'center' }}>
          {change}
          <View style={end}>
            {place}
            {place ? <Rule /> : null}
            {remove}
            {letGo}
          </View>
        </View>
      </View>
    </FootBar>
  );
}
