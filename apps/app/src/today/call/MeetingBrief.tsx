import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { calendarDaysBetween, type BriefSection } from '@almodeer/domain';
import { callDayWords, dayWords, deliveryWords, headlines, howFarText, isolate, madeWords, names, pluralise, slipLateness, type HeadlineSaid } from '@almodeer/i18n';
import { Act, Acts, BackTo, Coming, DatedRow, Facts, GroupHeading, Heading, Lines, NotSaved, PageHead, Row, Rows, Second, Tile, TilePage, TileStack, useLook, useInFrame, usePage, Views, Words } from '../../kit';
import { briefTitle, itemName } from '../../commitments/briefWords';
import { isManagerRole, type Brief as Meeting, type BriefItem } from '../../commitments/data';
import { estimateStatus, reasonText } from '../../commitments/estimateWords';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { usePlanLive } from '../../plan/data';
import { useTaskSheet } from '../../plan/TaskSheet';
import { ENTRY_PLACE, registerHref } from '../../registers/registerHref';
import { PAGE_HREF } from '../../shell/navOrder';
import { useGoOn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { lookFamily } from '../../theme/fonts';
import { questionTitle } from '../manager/asking';
import { NotYours, useToToday } from './CallBrief';
import { OwedList, roomForTwo } from './Owed';
import { callHtml, callText } from './paper';
import { hardOf } from './hard';
import { meetingSheet, sheetPaper, type Asked } from './sheet';
import { Tools } from './Tools';
import { TopicBody, useMeeting } from './Topic';
import { openOf } from './useCall';

/** Its two halves: the manager's own, which it opens on, and the sheet that may lie on the table. */
type Half = 'own' | 'table';

/**
 * The brief for a meeting (docs/commitments.md section 7), composed from the project as it is now. It opens on what is for
 * the manager alone, to be read on the way in: the one difficult topic with a sentence to say, the answers to bring back, and
 * where each piece stands. "For the table" is what each side owes and by which day, and what the contract asks of each, and
 * nothing else of the page stands beside it; Print and Copy take that half and no other. The address keeps which half is
 * shown, so a sheet that lies on the table is still the sheet when the page is loaded again. As on a call, the sidebar is
 * folded and a phone's bar has no forecast.
 */
export function MeetingBrief({ id }: { id: string }) {
  const { projectRole } = useSession();
  const { locale } = useLook();
  usePlanLive();
  const manager = isManagerRole(projectRole);
  const brief = useMeeting(id, manager);
  const name = callDayWords(locale, '').meeting.name;
  if (!manager) return <NotYours name={name} />;
  if (brief.data) return <TheMeeting brief={brief.data} />;
  return <NoMeeting name={name} read={brief} />;
}

/** The frame both halves and the page before them stand in. */
function useBriefFrame(name: string) {
  const back = useToToday();
  useInFrame({ name, back: { words: back.words, href: back.href! }, shared: true });
  return <BackTo {...back} />;
}

function NoMeeting({ name, read }: { name: string; read: ReturnType<typeof useMeeting> }) {
  return <Coming title={name} back={useBriefFrame(name)} tiles="plain" failed={read.isError ? read.error : null} onRetry={() => void read.refetch()} />;
}

/** What the sheet comes to: how many each side owes, or how much of the team's own work ends soon. */
function sheetSays({ sheet, today }: Meeting, locale: 'en' | 'ar'): string {
  const at = { locale, today };
  const line = ({ lines }: HeadlineSaid, between = ' ') => lines.join(between);
  // Two counts, which Arabic joins by a word of its own.
  const counts = locale === 'ar' ? ' ' : ', ';
  const [we, they] = [sheet.weOwe.length, sheet.theyOwe.length];
  const says = headlines.meeting;
  if (sheet.until) return line(they ? says.team(at, { n: they, by: sheet.until }) : says.teamFree(at, { by: sheet.until }));
  if (we && they) return line(says.both(at, { we, they }), counts);
  if (we) return line(says.we(at, { n: we }), counts);
  if (they) return line(says.they(at, { n: they }), counts);
  return line(sheet.asks.ours.length + sheet.asks.theirs.length ? says.undated(at) : says.none(at));
}

function TheMeeting({ brief }: { brief: Meeting }) {
  const { locale, m } = useLook();
  const router = useRouter();
  const { half: asked } = useLocalSearchParams<{ half?: string }>();
  const half: Half = asked === 'table' ? 'table' : 'own';
  const w = callDayWords(locale, brief.today);
  const name = briefTitle(locale, m, brief);
  const back = useBriefFrame(name);
  return (
    <TilePage
      head={
        <>
          <PageHead back={back} title={name} record={!!brief.title} line={w.whenOf(brief.meetsOn)} />
          <Views at="tiles" of={(['own', 'table'] as const).map((id) => ({ id, words: w.meeting.halves[id] }))} shown={half} onShow={(next) => router.setParams({ half: next === 'table' ? next : undefined })} />
        </>
      }
    >
      {half === 'table' ? <ForTheTable brief={brief} /> : <ForYou brief={brief} />}
    </TilePage>
  );
}

/** The manager's own half: the one hard thing first, then what to come back with, then where each piece stands. */
function ForYou({ brief }: { brief: Meeting }) {
  const { locale, m } = useLook();
  const { questions, decisions } = brief.bringBack;
  const asks = questions.length + decisions.length > 0;
  // Nothing may be hard, or Deputy may still be choosing: then it is one line over the rest, and no large dark tile stands empty.
  const hard = hardOf(locale, m, brief) !== null;
  return (
    <>
      <Tile tone={hard ? 'lead' : 'plain'} size={hard && asks ? 'lead' : 'full'}>
        <Words as="note" tone="mute" style={{ marginBottom: 6 }}>
          {m.brief.topicTitle}
        </Words>
        <TopicBody brief={brief} size="lead" />
      </Tile>
      {asks ? <BringBack brief={brief} size={hard ? 'beside' : 'full'} /> : null}
      <Stands brief={brief} />
      <Foot brief={brief} />
    </>
  );
}

/** What is to be answered at the meeting, each with the day it is needed by and what hangs on it. An answer is recorded where the questions are asked. */
function BringBack({ brief, size }: { brief: Meeting; size: 'beside' | 'full' }) {
  const { locale } = useLook();
  const { today } = brief;
  const say = dayWords(locale, today);
  const { questions, decisions } = brief.bringBack;
  const on = (day: string | null) => (day === null ? null : { on: day });
  return (
    <Tile name={callDayWords(locale, today).meeting.bringBack} size={size} open={questions.length ? { words: say.questions.call, href: '/today/brief/call' } : undefined}>
      <Rows>
        {questions.map((q) => (
          <DatedRow key={q.key} when={on(q.neededBy)} today={today} name={questionTitle(locale, say, openOf(q))} whole note={q.why && isolate(q.why)} />
        ))}
        {decisions.map((d) => (
          <DatedRow key={d.id} when={on(d.decideBy)} today={today} name={d.question} whole open={{ href: `${PAGE_HREF.decisions}/${d.id}` }} />
        ))}
      </Rows>
    </Tile>
  );
}

/** The sheet, which may lie on the table: what each side owes, then what the contract asks of each. Its two ways out stand over it. */
function ForTheTable({ brief }: { brief: Meeting }) {
  const { layout, locale, m } = useLook();
  const { today } = brief;
  const name = briefTitle(locale, m, brief);
  const paper = sheetPaper(locale, m, brief);
  const sheet = meetingSheet(locale, m, brief);
  const two = roomForTwo(today, sheet.first.of, sheet.second.of);
  return (
    <>
      <GroupHeading end={<Tools title={name} text={() => callText(locale, paper)} html={() => callHtml(locale, paper, lookFamily)} />}>{sheetSays(brief, locale)}</GroupHeading>
      {[sheet.first, sheet.second].map(({ title, of }) =>
        of.length ? (
          <Tile key={title}>
            <Owes title={title} of={of} two={two} today={today} />
          </Tile>
        ) : null,
      )}
      {sheet.asks.map(({ title, of }) =>
        of.length ? (
          <Tile key={title}>
            <Asks title={title} of={of} />
          </Tile>
        ) : null,
      )}
      <Words as="note" tone="mute" style={{ width: '100%', paddingHorizontal: layout === 'phone' ? 6 : 4 }}>
        {callDayWords(locale, today).asOfOf(today)}
      </Words>
    </>
  );
}

/** One side's list on the sheet. Each opens where it is kept. */
function Owes({ title, of, two, today }: { title: string; of: Parameters<typeof OwedList>[0]['of']; two: boolean; today: string }) {
  const sheet = useTaskSheet();
  return <OwedList title={title} of={of} two={two} today={today} to={(o) => (o.kind === 'task' ? { onPress: () => sheet.open(o.id) } : { href: registerHref(ENTRY_PLACE.dependency, o.id) })} />;
}

/** What the contract asks of one side with no day of its own, in its own words. */
function Asks({ title, of }: { title: string; of: readonly Asked[] }) {
  return (
    <View role="region" aria-label={title}>
      <Heading size="name">{title}</Heading>
      <Rows>
        {of.map(({ id, name, when, clause }) => (
          <Row key={id} plain name={name} note={<Facts of={[when && isolate(when), clause]} />} />
        ))}
      </Rows>
    </View>
  );
}

/** From this wide a page on, half of it has room for a day and a person's name beside each other. */
const HALVES = 600;

/** Whose each piece is, how far it is and what holds it up: ours beside theirs, then what is still open and isn't among the answers to bring back. */
function Stands({ brief }: { brief: Meeting }) {
  const { locale, scale } = useLook();
  const size = usePage().width < HALVES * scale ? 'full' : 'half';
  const w = callDayWords(locale, brief.today).meeting;
  const asked = new Set(brief.bringBack.questions.flatMap((q) => q.findings.map((f) => f.id)));
  const parts = [
    { title: w.stands.ours, of: ['waiting', 'owe'] as const },
    { title: brief.with === 'team' ? w.stands.team : w.stands.theirs, of: ['theyOwe'] as const },
    { title: w.open, of: ['decisions'] as const },
  ].map(({ title, of }) => ({ title, of, items: itemsOf(brief, of).filter((item) => item.source !== 'finding' || !asked.has(item.findingId)) }));
  const [first, ...rest] = parts
    .filter(({ items }) => items.length)
    .map(({ title, of, items }) => (
      <Tile key={title} size={size} fits>
        <Section brief={brief} title={title} of={of} items={items} />
      </Tile>
    ));
  return (
    <>
      {first}
      {rest.length ? <TileStack size={size}>{rest}</TileStack> : null}
    </>
  );
}

/** What of these sections has something of ours to say. What the contract asks stands on the sheet. */
const itemsOf = (brief: Meeting, sections: readonly BriefSection[]) => sections.flatMap((section) => brief.sections[section]).filter((item) => item.source !== 'obligation');

function Section({ brief, title, of, items }: { brief: Meeting; title: string; of: readonly BriefSection[]; items: readonly BriefItem[] }) {
  const { locale, m } = useLook();
  const more = of.reduce((sum, section) => sum + brief.more[section], 0);
  // What has a day comes first, soonest at the top; the server has already chosen what is worth raising.
  const dated = items.filter((item) => item.source === 'commitment').sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
  const issues = items.filter((item) => item.source === 'finding');
  return (
    <View role="region" aria-label={title}>
      <Heading size="name">{title}</Heading>
      <Rows>
        {dated.map((item) => (
          <StandsRow key={item.ref} item={item} today={brief.today} two={dated.some((one) => one.otherDue && !one.delivered)} />
        ))}
        {issues.map((item) => (
          <Row key={item.ref} plain name={itemName(item)} note={<Facts of={[m.findings.kinds[item.kind], m.findings.severity[item.severity]]} />} open={{ href: `${PAGE_HREF.documents}/review?tab=issues` }} />
        ))}
      </Rows>
      {more > 0 ? (
        <Words as="note" tone="mute" style={{ marginTop: 10 }}>
          {pluralise(locale, m.brief.more, more)}
        </Words>
      ) : null}
    </View>
  );
}

type Piece = Extract<BriefItem, { source: 'commitment' }>;

/** The day a piece stands on: when it is due, or when it was handed over. */
const dayOf = (item: Piece) => item.delivered?.on ?? item.due;

/** Someone's piece of work: when it is due, whose it is, and what its owner last said of it. */
function StandsRow({ item, today, two }: { item: Piece; today: string; two: boolean }) {
  const { locale, m } = useLook();
  const sheet = useTaskSheet();
  const { delivered } = item;
  const owners = item.owners.length ? names(locale, item.owners) : null;
  const late = item.overdue ? calendarDaysBetween(item.due, today) : 0;
  const said = item.confidence || item.expectedOn ? estimateStatus(locale, m, item).label : null;
  const reason = delivered ? null : reasonText(locale, { ...item, owners: [] }, (name) => name);
  const facts = delivered
    ? [owners, deliveryWords(locale, today, delivered).line]
    : [
        owners,
        late && !item.heldUp ? (
          <Words key="late" as="note" weight="600" tone="lateInk">
            {slipLateness(locale, late)}
          </Words>
        ) : null,
        item.percentComplete ? howFarText(locale, m.commitments.percentDone, item.percentComplete, owners !== null || late > 0) : null,
      ];
  return (
    <DatedRow
      when={{ on: dayOf(item), ...(delivered ? {} : { or: item.otherDue, off: item.off }) }}
      today={today}
      two={two}
      name={item.name}
      note={<Lines of={[<Facts key="facts" of={facts} />, said, item.heldUp ? reason : null]} />}
      open={{ onPress: () => sheet.open(item.taskId) }}
    />
  );
}

/** The small ways at the foot. Deleting asks once more in its own place; a brief is composed from the project, so nothing else goes with it. */
function Foot({ brief }: { brief: Meeting }) {
  const { layout, locale, m } = useLook();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const router = useRouter();
  const atPress = useGoOn();
  const [asked, setAsked] = useState(false);
  const w = callDayWords(locale, brief.today).meeting;
  const remove = useMutation({
    mutationFn: () => client.briefs.delete.mutate({ briefId: brief.id }),
    meta: { saysWhy: true },
    onMutate: atPress,
    onSuccess: async (_gone, _given, goOn) => {
      goOn(() => router.replace('/today'), madeWords(locale).briefDeleted);
      await qc.invalidateQueries(trpc.briefs.list.pathFilter());
    },
  });
  return (
    <View style={{ width: '100%', paddingHorizontal: layout === 'phone' ? 6 : 4 }}>
      {asked ? (
        <View role="group" aria-label={m.brief.deleteTitle}>
          <Words weight="600" landing>
            {m.brief.deleteTitle}
          </Words>
          <Words as="note" tone="mute">
            {w.sure}
          </Words>
          <View style={{ marginTop: 12 }}>
            <Acts>
              <Second onPress={() => remove.mutate()} waiting={remove.isPending}>
                {m.brief.delete}
              </Second>
              <Act small onPress={() => setAsked(false)}>
                {w.keep}
              </Act>
            </Acts>
          </View>
          {remove.error ? <NotSaved error={remove.error} /> : null}
        </View>
      ) : (
        <Acts>
          <Act small onPress={() => setAsked(true)}>
            {w.delete}
          </Act>
        </Acts>
      )}
    </View>
  );
}
