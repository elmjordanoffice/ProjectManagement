import { firstName, interpolate, type CommitmentPageWords } from '@almodeer/i18n';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { Face, WaitsRuns, WaitsWeb, type WebPiece } from '../../drawings';
import { Act, Target, useLook, usePage, useTell, Words } from '../../kit';
import { heardAs } from '../../kit/Heard';
import { pressedIn } from '../../kit/parts/Buttons';
import { AskForDate, type Asks, type SayFor } from './asks';
import { Say } from './Say';
import { standing, type Piece, type Pieces } from './view';

interface WaitsProps {
  w: CommitmentPageWords;
  pieces: Pieces;
  who: string;
  /** The person's promises due later than eight weeks are shown too. */
  all: boolean;
  onAll: () => void;
  onWho: (id: string) => void;
  onPerson: (id: string) => void;
  onOpen: (id: string) => void;
}

/** Whose promises: everyone who has one, by name, whoever opened the page first. */
export function Cast({ w, pieces, who, onWho }: Pick<WaitsProps, 'w' | 'pieces' | 'who' | 'onWho'>) {
  const { c, layout, scale } = useLook();
  const tell = useTell();
  const phone = layout === 'phone';
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: phone ? 1 : 0, flexShrink: 1, marginStart: -14 }} contentContainerStyle={{ gap: 4, paddingVertical: 2 }}>
      <View role="group" aria-label={w.whose} style={{ flexDirection: 'row', gap: 4 }}>
        {pieces.cast.map((id) => {
          const p = pieces.people.get(id)!;
          const on = id === who;
          // Their first name is seen, and the whole of it heard.
          const name = heardAs(p.name);
          return (
            <Target
              key={id}
              to={{ onPress: () => (onWho(id), tell(p.name)) }}
              ring="inside"
              aria-label={name.label}
              {...pressedIn(on)}
              style={({ hovered }) => ({ width: 68 * scale, alignItems: 'center', gap: 5, paddingTop: 8, paddingBottom: 7, borderRadius: 14, backgroundColor: hovered && !on ? c.hover : undefined })}
            >
              <View style={{ borderRadius: 99, boxShadow: on ? `0 0 0 2.5px ${c.paper}, 0 0 0 4.5px ${c.ink}` : undefined }}>
                <Face initials={p.initials} side={p.side} size="small" />
              </View>
              {name.words}
              <Words as="small" weight={on ? '600' : '500'} tone={on ? 'ink' : 'mute'} align="center" record={1} balance={false} hidden={name.hidden}>
                {firstName(p.name)}
              </Words>
            </Target>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** What stands in this person's way, and the one thing to do about it. */
export function Cause({ w, pieces, who, asks, sayFor, onSay, onOpen }: Pick<WaitsProps, 'w' | 'pieces' | 'who' | 'onOpen'> & { asks: Asks | null; sayFor: SayFor; onSay: (id: string) => void }) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  const cause = pieces.wayOf(who);
  const piece = cause && pieces.byId.get(cause.taskId);
  if (!piece) return null;
  const said = w.heldUpBy.split('{what}');
  const words = cause.own ? null : (
    <Words as="note" balance align={phone ? 'start' : 'end'} style={phone ? { marginBottom: 6 } : { maxWidth: 340 }}>
      <Words tone="mute">{said[0]}</Words>
      <Words weight="500">{w.name(piece.name)}</Words>
      {said[1] ? <Words tone="mute">{said[1]}</Words> : null}
    </Words>
  );
  // Work that is at risk and not late can't be asked about yet: nobody owes a day that hasn't passed.
  const can = piece.state === 'late' || sayFor(piece) !== null;
  return (
    <View style={phone ? { marginTop: 8, marginBottom: 4 } : { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 18, marginStart: 'auto', flexShrink: 1 }}>
      {words}
      {can ? <AskForDate w={w} piece={piece} asks={asks} sayFor={sayFor} me={pieces.me} onSay={onSay} onOpen={onOpen} as="go" place="cause" /> : null}
    </View>
  );
}

/** Three columns and the lines between them take this much, in points of ordinary text: with less, "information" has no room at a side. */
const THREE = 440;

/** One person's promises with what each waits for and what waits for it. */
export function Waits({ w, pieces, who, all, onAll, onWho, onPerson, onOpen, cause }: WaitsProps & { /** On a phone it stands under the name. */ cause: React.ReactNode }) {
  const { layout, scale } = useLook();
  const phone = layout === 'phone';
  // In large letters a tablet has no more room than a phone, and its promises stand one under the other as well.
  const down = phone || usePage().width / scale < THREE;
  const person = pieces.people.get(who);
  const { now, later } = useMemo(() => pieces.promises(who), [pieces, who]);
  const shown = all ? [...now, ...later] : now;
  // What waits for a promise has its line to it, so only what comes before one says what it waits for itself.
  const leading = new Set(shown.flatMap((c) => c.before));
  // What was delivered waits for its party's answer, so its stone stands where that is waited for, and not its owner's face.
  const webbed = (c: Piece, own: boolean): WebPiece => ({ id: c.id, name: c.name, people: c.owners, answer: !!c.delivered && leading.has(c.id), late: c.state === 'late', open: () => onOpen(c.id), state: <Say of={standing(w, c, own ? {} : { brief: true, tied: !leading.has(c.id) })} /> });
  const sides = new Map(shown.flatMap((c) => [...c.before, ...c.after]).flatMap((id) => (pieces.byId.has(id) ? [[id, webbed(pieces.byId.get(id)!, false)] as const] : [])));
  const promises = shown.map((c) => ({ ...webbed(c, true), before: order(pieces, c.before), after: order(pieces, c.after) }));
  if (!person) return null;
  const first = w.first(person.name);
  const head = (
    <Target to={{ onPress: () => onPerson(who) }} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, alignSelf: 'flex-start', maxWidth: '100%', ...(down ? { paddingTop: 18, paddingBottom: 4 } : null) }}>
      <Face initials={person.initials} side={person.side} size={phone ? 'medium' : 'large'} />
      <View style={{ flexShrink: 1 }}>
        <Words as="name" heading={2} record>
          {person.name}
        </Words>
        {person.role ? (
          <Words as="note" tone="mute" record>
            {person.role}
          </Words>
        ) : null}
      </View>
    </Target>
  );
  const rest = later.length > 0 && !all && (
    <View style={{ marginTop: 14 }}>
      <Act small onPress={onAll}>
        {w.more(later.length, later.at(-1)!.due)}
      </Act>
    </View>
  );
  const none = shown.length === 0 && (
    <Words tone="mute" style={{ paddingVertical: 24 }}>
      {interpolate(w.nothingOpen, { name: first })}
    </Words>
  );
  if (down)
    return (
      <>
        {head}
        {phone ? cause : null}
        {none || <WaitsRuns promises={promises} pieces={sides} words={{ afterOf: (name) => interpolate(w.afterAlone, { name: w.name(name) }), neededFirst: w.neededFirst, waitsForThis: w.waitsForThis }} />}
        {rest}
        <Basis w={w} />
      </>
    );
  return (
    <>
      <WaitsWeb
        promises={promises}
        pieces={sides}
        head={head}
        onPerson={onWho}
        words={{
          before: interpolate(w.waitsFor, { name: first }),
          after: interpolate(w.waitsForThem, { name: first }),
          afterOf: (name) => interpolate(w.after, { name: w.name(name) }),
          person: (name) => `${w.whose}: ${name}`,
          links: (before, after) => [before.length ? `${w.neededFirst}: ${w.works(before)}.` : '', after.length ? `${w.waitsForThis}: ${w.works(after)}.` : ''].filter(Boolean).join(' '),
        }}
      />
      {none}
      {rest}
      <Basis w={w} />
    </>
  );
}

/** In the order of their dates. */
const order = (pieces: Pieces, ids: readonly string[]) => [...ids].sort((a, b) => (pieces.byId.get(a)?.due ?? '').localeCompare(pieces.byId.get(b)?.due ?? ''));

/** What "lands" stands on, once under a view that says it. */
export function Basis({ w, linked = true }: { w: CommitmentPageWords; /** Links are drawn with it. */ linked?: boolean }) {
  return (
    <Words as="small" tone="mute" style={{ marginTop: linked ? 28 : 10, paddingBottom: linked ? 20 : 0 }}>
      {linked ? w.basis : w.basisOfDays}
    </Words>
  );
}
