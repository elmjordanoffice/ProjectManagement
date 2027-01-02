/**
 * The Rehearsal room (docs/foresight.md section 7; docs/ui/house-style.md 5.13), for the project's managers: how many ways
 * it could still fail, and each one with when it bites, what it would do to the dates, what could change it and one answer
 * of four. Deputy writes the ways; with it off, or while it writes, the signs that code found are asked about by themselves.
 * No way carries a chance: Almodeer orders them by how close each is.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { headlines, isolate, rehearsalPageWords, type RehearsalPageWords } from '@almodeer/i18n';
import { ClauseSources } from '../../contract/clauses';
import { Stones } from '../../drawings';
import { Bits } from '../../health/Bits';
import { Act, Acts, Brief, Demo, Heading, LargeThing, Loading, NotLoaded, NotSaved, Row, Rows, useInFrame, useLook, useTell, Words } from '../../kit';
import { useFold } from '../../kit/parts/Fold';
import { Warning } from '../../kit/parts/Warning';
import { Alone } from '../../registers/log/RisksPage';
import { ByDeputy } from '../../registers/log/Part';
import { ManagersPage } from '../../shell/NoPage';
import { useSession } from '../../state/session';
import { PAGE_HREF } from '../../shell/navOrder';
import { useManages, type Rehearsal } from '../data';
import { shownWords } from '../words';
import { FirstDay } from './FirstDay';
import { ItemBody } from './ItemBody';
import { ItemRow } from './ItemRow';
import { signsOf, waysOf, type Item } from './items';
import { Chosen, Earlier } from './Panels';
import { useRoomActs, useRoomPage, type RoomActs, type RoomPage } from './usePage';

const HERE = '/plan/rehearsal';

export function RehearsalPage({ rehearsalId }: { rehearsalId: string | null }) {
  const { locale, m } = useLook();
  const manages = useManages();
  const { page, failed } = useRoomPage(rehearsalId);
  const w = rehearsalPageWords(locale, page?.today ?? '');
  // Whoever it isn't shared with may have no Risks either.
  const back = !manages ? { words: m.nav.spaces.plan, href: '/plan' } : rehearsalId ? { words: w.title, href: HERE } : { words: m.registerPages.pages.risks, href: PAGE_HREF.risks };
  if (!manages) return <ManagersPage name={w.title} back={back} />;
  if (failed || !page)
    return (
      <Alone name={w.title} back={back}>
        {failed ? <NotLoaded error={failed.error} onRetry={failed.retry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 320 }, { kind: 'rows', count: 3 }]} />}
      </Alone>
    );
  return (
    <ClauseSources>
      <Room page={page} rehearsalId={rehearsalId} back={back} w={w} />
    </ClauseSources>
  );
}

function Room({ page, rehearsalId, back, w }: { page: RoomPage; rehearsalId: string | null; back: { words: string; href: string }; w: RehearsalPageWords }) {
  const { locale } = useLook();
  const { project } = useSession();
  const router = useRouter();
  const tell = useTell();
  const acts = useRoomActs();
  const [beside, setBeside] = useState<'chosen' | 'earlier' | null>(null);
  useInFrame({ name: w.title, back });
  const { rehearsal } = page.room;
  const { start } = acts;
  const rehearse = () => {
    if (!project || start.isPending) return;
    start.mutate(
      { projectId: project.id, language: locale },
      {
        onSuccess: () => {
          tell(w.rehearsed);
          if (rehearsalId) router.push(HERE as Href);
        },
      },
    );
  };
  const panels = (
    <>
      <Chosen open={beside === 'chosen'} onClose={() => setBeside(null)} of={rehearsal} w={w} />
      <Earlier open={beside === 'earlier'} onClose={() => setBeside(null)} room={page.room} w={w} />
    </>
  );
  if (!rehearsal)
    return (
      <>
        <FirstDay page={page} w={w} starting={start.isPending} error={start.error} onStart={project?.archivedOn ? null : rehearse} onChosen={() => setBeside('chosen')} />
        {panels}
      </>
    );
  return (
    <>
      {/* A rehearsal held again is another one, with none of what was open in the last. */}
      <Held key={rehearsal.id} rehearsal={rehearsal} page={page} acts={acts} w={w} onRehearse={rehearse} onBeside={setBeside} />
      {panels}
    </>
  );
}

function Held({ rehearsal, page, acts, w, onRehearse, onBeside }: { rehearsal: Rehearsal; page: RoomPage; acts: RoomActs; w: RehearsalPageWords; onRehearse: () => void; onBeside: (what: 'chosen' | 'earlier') => void }) {
  const { locale, layout } = useLook();
  const phone = layout === 'phone';
  const [all, setAll] = useState(false);
  const signs = signsOf(rehearsal, locale);
  const byWays = rehearsal.ways.length > 0;
  const items = byWays ? waysOf(rehearsal) : signs;
  const left = items.filter((x) => !x.answer).length;
  const says = { locale, today: page.today };
  const n = items.length;
  const large = rehearsal.readOnly
    ? headlines.rehearsal.earlier(says, { on: rehearsal.heldOn })
    : !items.length
      ? headlines.rehearsal.clear(says)
      : !left
        ? (byWays ? headlines.rehearsal.answered : headlines.rehearsal.signsAnswered)(says)
        : (byWays ? headlines.rehearsal.ways : headlines.rehearsal.signs)(says, { n });
  // The large thing already counts them all; the corner counts only once an answer has changed what is left.
  const still = !items.length ? null : left === items.length ? w.noneYet : left ? w.left(left, byWays ? 'ways' : 'signs') : w.allAnswered;
  const strip = left < items.length && items.length <= 12 ? <Stones of={items.map((x) => (x.answer ? 'done' : 'open'))} /> : null;
  const state = still ? (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 }}>
      <Words as={phone ? 'note' : 'body'} weight="500">
        {still}
      </Words>
      {strip}
    </View>
  ) : null;
  const held = w.heldBy(rehearsal.heldOn, rehearsal.heldBy);
  const byHand = byWays && rehearsal.handWritten ? <Demo /> : null;
  const under = rehearsal.readOnly ? w.keptAs(rehearsal.heldBy) : !items.length ? `${held} ${w.checks}` : phone ? null : held;
  const line = under && (
    <>
      {under} {byHand}
    </>
  );
  // Where Deputy couldn't write the ways, trying once more stands with the words that say so.
  const failed = noWays(rehearsal) && rehearsal.waysState === 'failed';
  const again = (
    <Act small waiting={acts.start.isPending} onPress={onRehearse}>
      {w.ways.again}
    </Act>
  );
  return (
    <Brief
      name={w.title}
      end={phone ? undefined : state}
      top={
        <>
          <LargeThing says={large} line={line} />
          <View style={{ marginTop: phone ? 4 : 8, gap: 10 }}>
            {phone && left < items.length ? state : null}
            {page.live ? <Deputy of={rehearsal} w={w} again={again} /> : null}
          </View>
        </>
      }
      first={
        <>
          {/* Once Deputy has written its ways, they are asked about in the signs' place. */}
          <Asked key={byWays ? 'ways' : 'signs'} items={items} page={page} acts={acts} w={w} first={page.live} />
          {phone && items.length && !rehearsal.readOnly ? (
            <Words as="note" tone="mute" style={{ maxWidth: 640, marginTop: 20 }}>
              {held} {byHand}
            </Words>
          ) : null}
          <View style={{ marginTop: phone ? 4 : 20 }}>
            <Acts>
              {rehearsal.readOnly ? <Act small href={HERE}>{w.ways.latest}</Act> : null}
              {byWays ? (
                <Act small onPress={() => onBeside('chosen')}>
                  {w.ways.more}
                </Act>
              ) : null}
              {page.live && !failed ? again : null}
              {page.room.earlier.length ? (
                <Act small onPress={() => onBeside('earlier')}>
                  {w.ways.earlier}
                </Act>
              ) : null}
              {byWays && signs.length ? (
                <Act small opens={{ id: 'signs', open: all }} onPress={() => setAll(!all)}>
                  {all ? w.hideSigns(signs.length) : w.showSigns(signs.length)}
                </Act>
              ) : null}
            </Acts>
            {acts.start.error ? <NotSaved error={acts.start.error} /> : null}
          </View>
          {byWays && all ? (
            <View nativeID="signs" style={{ marginTop: 32 }}>
              <Heading>{w.signs}</Heading>
              <Asked items={signs} page={page} acts={acts} w={w} first={false} whole />
            </View>
          ) : null}
          {rehearsal.noLonger.length ? (
            <View style={{ marginTop: 40 }}>
              <Heading>{w.noLonger}</Heading>
              <Rows label={w.noLonger}>
                {rehearsal.noLonger.map((s) => (
                  <Row key={s.ref} name={w.nameOf(s)} plain />
                ))}
              </Rows>
            </View>
          ) : null}
        </>
      }
    />
  );
}

const placeOf = (id: string) => `way:${id}`;

/** What is asked about, one open at a time: the first that has no answer, when the page opens. A long list folds, unless `whole` of it was asked for. */
function Asked({ items, page, acts, w, first, whole = false }: { items: readonly Item[]; page: RoomPage; acts: RoomActs; w: RehearsalPageWords; first: boolean; whole?: boolean }) {
  const { locale } = useLook();
  const [open, setOpen] = useState(() => (first ? (items.find((x) => !x.answer)?.id ?? null) : null));
  const { shown, more } = useFold(items, whole, placeOf);
  if (!items.length) return null;
  return (
    <View style={{ marginTop: whole ? 14 : 0 }}>
      <View role="list">
        {shown.map((item, i) => {
          const name = item.way ? shownWords(locale, item.way.title) : item.lead ? w.nameOf(item.lead) : '';
          return (
            <ItemRow
              key={item.id}
              name={name}
              note={item.answer ? [w.said[item.answer.answer], ...(item.answer.reason ? [isolate(item.answer.reason)] : [])].join(': ') : item.lead ? <Bits of={w.whenOf(item.lead, !item.way)} /> : ''}
              answered={!!item.answer}
              first={!whole && !i}
              open={open === item.id}
              onToggle={() => setOpen(open === item.id ? null : item.id)}
              landing={placeOf(item.id)}
            >
              <ItemBody item={item} name={name} page={page} acts={acts} w={w} />
            </ItemRow>
          );
        })}
      </View>
      {more}
    </View>
  );
}

/** There are signs, and none is joined into a way yet. */
const noWays = (of: Rehearsal) => !of.ways.length && of.signs.length > 0 && of.waysState !== 'done';

/** Whether Deputy is still joining the signs, couldn't, or is off. The signs can be answered meanwhile. */
function Deputy({ of, w, again }: { of: Rehearsal; w: RehearsalPageWords; again: ReactNode }) {
  if (!noWays(of)) return null;
  if (of.waysState === 'off') return of.deputy ? null : <Words tone="mute" balance style={{ maxWidth: 640 }}>{w.deputy.off}</Words>;
  const failed = of.waysState === 'failed';
  return (
    <View role={failed ? 'alert' : 'status'} style={{ flexDirection: 'row', gap: 10, maxWidth: 640 }}>
      {failed ? (
        <Warning beside="body" size={20} />
      ) : (
        <View style={{ marginTop: 3 }}>
          <ByDeputy size={18} />
        </View>
      )}
      <View style={{ flexShrink: 1, alignItems: 'flex-start', gap: 6 }}>
        <Words>
          {failed ? w.deputy.failed : w.deputy.waiting} <Words tone="mute">{w.deputy.meanwhile}</Words>
        </Words>
        {failed ? again : null}
      </View>
    </View>
  );
}
