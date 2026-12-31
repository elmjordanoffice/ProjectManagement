import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { calendarDaysBetween, type BriefSection } from '@almodeer/domain';
import { callDayWords, dayWords, deliveryWords, formatPercent, headlines, interpolate, isolate, madeWords, names, pluralise, slipLateness, type HeadlineSaid } from '@almodeer/i18n';
import { Act, Acts, BackTo, Band, Brief, Col, Cols, DatedRow, Facts, Heading, LargeThing, Lines, Loading, Locked, NotLoaded, NotSaved, Row, Rows, Second, useInFrame, useLook, usePage, Words } from '../../kit';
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
import { NotYours, useToToday } from './CallBrief';
import { Beside, OwedList, roomForTwo } from './Owed';
import { callHtml, callText } from './paper';
import { meetingSheet, sheetPaper, type Asked } from './sheet';
import { Tools } from './Tools';
import { TopicBody, useMeeting } from './Topic';

/**
 * The brief for a meeting (docs/commitments.md section 7), composed from the project as it is now. What stands open is a
 * sheet that may lie on the table: what each side owes and by which day, and what the contract asks of each. Print and Copy
 * take that and nothing else. The one difficult topic, whose each piece is, how far it is and what is late are the
 * manager's, behind the closed row. As on a call, the sidebar is folded and a phone's bar has no forecast.
 */
export function MeetingBrief({ id }: { id: string }) {
  const { projectRole } = useSession();
  const { locale } = useLook();
  usePlanLive();
  const manager = isManagerRole(projectRole);
  const brief = useMeeting(id, manager);
  const back = useToToday();
  if (!manager) return <NotYours name={callDayWords(locale, '').meeting.name} />;
  if (brief.data) return <TheMeeting brief={brief.data} />;
  return <NoMeeting name={callDayWords(locale, '').meeting.name} back={back} read={brief} />;
}

function NoMeeting({ name, back, read }: { name: string; back: ReturnType<typeof useToToday>; read: ReturnType<typeof useMeeting> }) {
  useInFrame({ name, back: { words: back.words, href: back.href! }, shared: true });
  return <Brief name={name} waiting back={<BackTo {...back} />} top={read.isError ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'title' }, { kind: 'drawing', height: 160 }, { kind: 'rows', count: 4 }]} />} />;
}

/** What the sheet comes to: how many each side owes, or how much of the team's own work ends soon. */
function sheetSays({ sheet, today }: Meeting, locale: 'en' | 'ar'): HeadlineSaid {
  const at = { locale, today };
  const [we, they] = [sheet.weOwe.length, sheet.theyOwe.length];
  const says = headlines.meeting;
  if (sheet.until) return they ? says.team(at, { n: they, by: sheet.until }) : says.teamFree(at, { by: sheet.until });
  if (we && they) return says.both(at, { we, they });
  if (we) return says.we(at, { n: we });
  if (they) return says.they(at, { n: they });
  return sheet.asks.ours.length + sheet.asks.theirs.length ? says.undated(at) : says.none(at);
}

function TheMeeting({ brief }: { brief: Meeting }) {
  const { layout, locale, m } = useLook();
  const { today } = brief;
  const w = callDayWords(locale, today);
  const say = dayWords(locale, today);
  const back = useToToday();
  const phone = layout === 'phone';
  const name = briefTitle(locale, m, brief);
  useInFrame({ name, back: { words: back.words, href: back.href! }, shared: true });
  const sheet = meetingSheet(locale, m, brief);
  const paper = sheetPaper(locale, m, brief);
  const tools = <Tools title={name} text={() => callText(locale, paper)} html={() => callHtml(locale, paper, lookFamily)} />;
  const two = roomForTwo(today, sheet.first.of, sheet.second.of);
  const owed = [sheet.first, sheet.second].map(({ title, of }) => (of.length ? <Owes key={title} title={title} of={of} two={two} today={today} /> : null));
  const asks = sheet.asks.map(({ title, of }) => (of.length ? <Asks key={title} title={title} of={of} /> : null));
  const rows = [owed, asks].filter((pair) => pair.some((part) => part !== null));
  return (
    <Brief
      name={name}
      beside={phone ? undefined : say.day(brief.meetsOn)}
      back={<BackTo {...back} />}
      end={
        phone ? (
          <Words as="note" tone="mute">
            {say.date(brief.meetsOn)}
          </Words>
        ) : (
          tools
        )
      }
      top={
        <>
          <LargeThing says={sheetSays(brief, locale)} />
          <Words tone="mute" style={{ marginTop: 8 }}>
            {w.asOfOf(today)}
          </Words>
        </>
      }
    >
      <Band close>
        {rows.map(([one, other], i) => (
          <View key={i} style={{ marginTop: phone ? 28 : 40 }}>
            <Beside one={one} other={other} />
          </View>
        ))}
        <Private brief={brief} tools={phone ? tools : null} first={!rows.length} />
      </Band>
    </Brief>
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

/** The manager's own part: the one difficult topic, then where each thing stands. Closed each time the page opens. */
function Private({ brief, tools, first }: { brief: Meeting; tools: ReactNode; /** Nothing stands over it. */ first: boolean }) {
  const { c, layout } = useLook();
  const phone = layout === 'phone';
  return (
    <View style={{ marginTop: phone ? 20 : 28 }}>
      <View style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair }}>
        <Locked>
          <View style={{ paddingTop: 4, paddingBottom: 8, gap: phone ? 28 : 36 }}>
            <TopicBody brief={brief} size="title" />
            <Stands brief={brief} />
          </View>
        </Locked>
      </View>
      <Foot brief={brief} tools={tools} />
    </View>
  );
}

/** Whose each piece is, how far it is and what holds it up: ours beside theirs, then what is still open. */
function Stands({ brief }: { brief: Meeting }) {
  const { locale } = useLook();
  const { wide } = usePage();
  const w = callDayWords(locale, brief.today).meeting;
  const parts = [
    <Section key="ours" brief={brief} title={w.stands.ours} of={['waiting', 'owe']} />,
    <Section key="theirs" brief={brief} title={brief.with === 'team' ? w.stands.team : w.stands.theirs} of={['theyOwe']} />,
  ].filter(({ props }) => itemsOf(brief, props.of).length > 0);
  const open = itemsOf(brief, ['decisions']).length > 0;
  return (
    <>
      {parts.length ? (
        <Cols>
          {parts.map((part, i) => (
            <Col key={part.key} of={parts.length > 1 ? 6 : 8} narrow={12}>
              <View style={{ paddingStart: wide && i ? 40 : 0 }}>{part}</View>
            </Col>
          ))}
        </Cols>
      ) : null}
      {open ? <Section brief={brief} title={w.open} of={['decisions']} /> : null}
    </>
  );
}

/** What of these parts has something of ours to say. What the contract asks stands on the sheet. */
const itemsOf = (brief: Meeting, sections: readonly BriefSection[]) => sections.flatMap((section) => brief.sections[section]).filter((item) => item.source !== 'obligation');

function Section({ brief, title, of }: { brief: Meeting; title: string; of: readonly BriefSection[] }) {
  const { locale, m } = useLook();
  const items = itemsOf(brief, of);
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
        item.percentComplete ? interpolate(m.commitments.percentDone, { percent: formatPercent(locale, item.percentComplete / 100) }) : null,
      ];
  return (
    <DatedRow
      when={{ on: dayOf(item), ...(item.otherDue && !delivered ? { or: item.otherDue } : {}) }}
      today={today}
      two={two}
      name={item.name}
      note={<Lines of={[<Facts key="facts" of={facts} />, said, item.heldUp ? reason : null]} />}
      open={{ onPress: () => sheet.open(item.taskId) }}
    />
  );
}

/** The small ways at the foot. Deleting asks once more in its own place; a brief is composed from the project, so nothing else goes with it. */
function Foot({ brief, tools }: { brief: Meeting; tools: ReactNode }) {
  const { locale, m } = useLook();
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
    <View style={{ marginTop: 8, gap: 4 }}>
      {tools}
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
