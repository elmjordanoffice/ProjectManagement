import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { calendarDaysBetween, type BriefSection } from '@almodeer/domain';
import { callDayWords, clauseLabel, dayWords, deliveryWords, formatPercent, interpolate, isolate, madeWords, names, pluralise, slipLateness } from '@almodeer/i18n';
import { Act, Acts, BackTo, Band, Brief, Col, Cols, DatedRow, Facts, Heading, LargeThing, Lines, Loading, NotLoaded, NotSaved, Pile, Row, Rows, Second, useInFrame, useLook, usePage, Words } from '../../kit';
import { itemDetails } from '../../commitments/briefDetails';
import { briefDocument, briefHtml, briefText, itemName } from '../../commitments/briefText';
import { briefTitle, briefWho } from '../../commitments/briefWords';
import { isManagerRole, type Brief as Meeting, type BriefItem } from '../../commitments/data';
import { estimateStatus, reasonText } from '../../commitments/estimate';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { usePlanLive } from '../../plan/data';
import { useTaskSheet } from '../../plan/TaskSheet';
import { PAGE_HREF } from '../../shell/navOrder';
import { useGoOn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { NotYours, useToToday } from './CallBrief';
import { Tools } from './Tools';
import { TopicBody, useMeeting } from './Topic';

/**
 * The brief for a meeting (docs/commitments.md section 7), composed from the project as it is now: the one difficult topic
 * first, as its large thing, then what each side waits for and owes, and what is still to decide. It names colleagues and
 * says what is late, so it is for the managers' own eyes.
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
  useInFrame({ name, back: { words: back.words, href: back.href! } });
  return <Brief name={name} waiting back={<BackTo {...back} />} top={read.isError ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'title' }, { kind: 'drawing', height: 160 }, { kind: 'rows', count: 4 }]} />} />;
}

function TheMeeting({ brief }: { brief: Meeting }) {
  const { layout, locale, m } = useLook();
  const { today } = brief;
  const w = callDayWords(locale, today);
  const back = useToToday();
  const phone = layout === 'phone';
  const name = briefTitle(locale, m, brief);
  useInFrame({ name, back: { words: back.words, href: back.href! } });
  const { topic } = brief;
  const says = topic === null ? w.meeting.none : topic.by === 'deputy' && topic.state === 'working' ? w.meeting.working : w.meeting.topic;
  const document = () => briefDocument(locale, m, brief, (item) => itemDetails(locale, m, item, brief.sides, today));
  const tools = <Tools title={name} text={() => briefText(document())} html={() => briefHtml(document())} />;
  const say = dayWords(locale, today);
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
          <LargeThing says={{ lines: [says.one, says.two] }} />
          <View style={{ marginTop: phone ? 20 : 28 }}>
            <TopicBody brief={brief} size="title" />
          </View>
        </>
      }
    >
      <Band>
        <Sections brief={brief} />
        <Foot brief={brief} tools={phone ? tools : null} />
      </Band>
    </Brief>
  );
}

/** What they wait for and what the reader owes them, beside what they owe and what is still open. A part with nothing in it isn't there. */
function Sections({ brief }: { brief: Meeting }) {
  const { locale } = useLook();
  const { wide } = usePage();
  const has = (section: BriefSection) => brief.sections[section].length > 0;
  const ours = (['waiting', 'owe'] as const).filter(has);
  const theirs = (['theyOwe', 'decisions'] as const).filter(has);
  if (!ours.length && !theirs.length) return <Words tone="mute">{callDayWords(locale, brief.today).meeting.empty}</Words>;
  const pile = (sections: readonly BriefSection[]) => (
    <Pile>
      {sections.map((section) => (
        <Section key={section} brief={brief} section={section} />
      ))}
    </Pile>
  );
  return (
    <Cols>
      {ours.length ? <Col of={theirs.length ? 7 : 8}>{pile(ours)}</Col> : null}
      {theirs.length ? (
        <Col of={ours.length ? 5 : 8}>
          <View style={{ paddingStart: wide && ours.length ? 40 : 0 }}>{pile(theirs)}</View>
        </Col>
      ) : null}
    </Cols>
  );
}

function Section({ brief, section }: { brief: Meeting; section: BriefSection }) {
  const { locale, m } = useLook();
  const heading = interpolate(m.brief.sections[section], { who: briefWho(locale, m, brief) });
  const items = brief.sections[section];
  const more = brief.more[section];
  // What has a day comes first, soonest at the top; the server has already chosen what is worth raising.
  const dated = items.filter((item) => item.source === 'commitment').sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
  return (
    <View role="region" aria-label={heading}>
      <Heading size="name">{heading}</Heading>
      <Rows>
        {dated.map((item) => (
          <Owes key={item.ref} item={item} today={brief.today} two={dated.some((one) => one.otherDue && !one.delivered)} />
        ))}
        {items
          .filter((item) => item.source !== 'commitment')
          .map((item) => (
            <Undated key={item.ref} item={item} />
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

type Owed = Extract<BriefItem, { source: 'commitment' }>;

/** The day a piece stands on: when it is due, or when it was handed over. */
const dayOf = (item: Owed) => item.delivered?.on ?? item.due;

/** Someone's piece of work: when it is due, whose it is, and what its owner last said of it. */
function Owes({ item, today, two }: { item: Owed; today: string; two: boolean }) {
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

/** What the contract asks of one side with no day of its own, or an issue still open. */
function Undated({ item }: { item: Exclude<BriefItem, Owed> }) {
  const { locale, m } = useLook();
  if (item.source === 'finding') {
    const href = `${PAGE_HREF.documents}/review?tab=issues` as const;
    return <Row plain name={itemName(item)} note={<Facts of={[m.findings.kinds[item.kind], m.findings.severity[item.severity]]} />} open={{ href }} />;
  }
  return <Row plain name={itemName(item)} note={<Lines of={[item.dueRule && isolate(item.dueRule), item.clause && clauseLabel(locale, item.clause)]} />} />;
}

/** The small ways at the foot. Deleting asks once more in its own place; a brief is composed from the project, so nothing else goes with it. */
function Foot({ brief, tools }: { brief: Meeting; tools: ReactNode }) {
  const { c, layout, locale, m } = useLook();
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
    <View style={{ marginTop: layout === 'phone' ? 28 : 36, paddingTop: 12, borderTopWidth: 1, borderColor: c.hair, gap: 4 }}>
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
