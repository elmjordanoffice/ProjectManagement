/**
 * A commitment's rows as the pages around the Commitments page show them: a line of a list, its chain in the task panel,
 * and a party's two sides on its own page.
 */
import { useMemo } from 'react';
import { View } from 'react-native';
import { chainAround, datedReasons } from '@almodeer/domain';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text } from '../ui';
import { usePlan, type PlanSnapshot, type PlanTask } from '../plan/data';
import { taskDates } from '../plan/due';
import { day, names } from '../plan/format';
import { useTaskSheet } from '../plan/TaskSheet';
import { DetailLine } from './DetailLine';
import { owedTo } from './owed';
import { canCheckIn, commitmentDates, EstimateStatus, reasonText, type Estimate } from './estimate';
import { raised, type Commitment, type CommitmentPerson, type CommitmentsData } from './data';

/**
 * A commitment's confidence: the lowest of its owners', said as the owner's and dated, out of date
 * once past due, the date they now expect, or that nobody has checked in, or can: nobody who owns it
 * has an account.
 */
export function ConfidenceStatus({ c, people }: { c: Estimate & Pick<Commitment, 'owners'>; people: ReadonlyMap<string, CommitmentPerson> }) {
  return <EstimateStatus c={{ ...c, canCheckIn: canCheckIn(c.owners, people) }} />;
}

/** Why a commitment is at risk, and who raised it, in a line; nothing once it is kept. */
function whyText(t: ReturnType<typeof useTheme>, c: Commitment, people: ReadonlyMap<string, CommitmentPerson>, me: string | null): string | null {
  if (c.kept) return null;
  const reason = reasonText(t.locale, c, (id) => people.get(id)?.name ?? '', me);
  const by = raised(c, people);
  return [reason, by ? interpolate(t.m.commitments.raisedOn, { name: by.name, date: day(t.locale, by.on, 'short') }) : null].filter(Boolean).join(' · ') || null;
}

/** What an owner said would help, beside the low confidence it came with (UX-57). */
function OwnerNotes({ c, people }: { c: Commitment; people: ReadonlyMap<string, CommitmentPerson> }) {
  const t = useTheme();
  if (c.kept) return null;
  return (
    <>
      {c.owners
        .filter((o) => o.note)
        .map((o) => (
          <Text key={o.personId} variant="footnote" numberOfLines={2} autoDirection>
            {interpolate(t.m.commitments.ownerNote, { name: people.get(o.personId)?.name ?? '', note: o.note! })}
          </Text>
        ))}
    </>
  );
}

/**
 * One commitment in a stacked list: what, who, when and how sure, and why it is at risk. How sure
 * sits right after the date, not at the far edge, so the two are read together (UX-48). Opens the task.
 * For the sponsor: why it is at risk by its dated reasons alone, and nothing an owner said in a
 * check-in, neither how sure they are nor what would help (docs/spaces-and-registers.md section 16).
 */
export function CommitmentRow({
  c,
  people,
  me,
  today,
}: {
  c: Commitment;
  people: ReadonlyMap<string, CommitmentPerson>;
  /** The reader, whose own earlier work is told as theirs. */
  me: string | null;
  today: string;
}) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const dated = useSession().projectRole === 'sponsor';
  const first = dated && !c.kept ? datedReasons(c.reasons)[0] : undefined;
  const why = dated ? (first ? t.m.riskReasons[first] : null) : whyText(t, c, people, me);
  return (
    <Press
      role="button"
      onPress={() => sheet.open(c.taskId)}
      ring="inner"
      style={({ hovered }) => ({
        gap: 2,
        paddingVertical: space[2],
        paddingHorizontal: space[2],
        borderRadius: radius.s,
        minHeight: 52,
        backgroundColor: hovered ? t.c.glassHover : 'transparent',
      })}
    >
      <Text variant="body" weight="500" autoDirection numberOfLines={2}>
        {c.name}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[2], rowGap: 2 }}>
        <DetailLine numberOfLines={1} parts={[names(t.locale, c.owners.map((o) => people.get(o.personId)?.name ?? '')), ...commitmentDates(t.locale, t.m, c, today)]} />
        {dated ? null : <ConfidenceStatus c={c} people={people} />}
      </View>
      {why ? (
        <Text variant="footnote" tone="muted" numberOfLines={2}>
          {why}
        </Text>
      ) : null}
      {dated ? null : <OwnerNotes c={c} people={people} />}
    </Press>
  );
}

/** One step of a chain: the commitment, its owners and dates, and why it is at risk when it holds the path up. Opens it. */
function ChainStep({
  c,
  people,
  today,
  root,
  line,
}: {
  c: Commitment;
  people: ReadonlyMap<string, CommitmentPerson>;
  today: string;
  root: boolean;
  /** A line joins this step to the next one. */
  line: boolean;
}) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const reason = root ? reasonText(t.locale, c, (pid) => people.get(pid)?.name ?? '') : null;
  const owners = names(t.locale, c.owners.map((o) => people.get(o.personId)?.name ?? ''));
  return (
    <View style={{ flexDirection: 'row', gap: space[3] }}>
      <View aria-hidden style={{ width: 14, alignItems: 'center' }}>
        <View
          style={{
            width: 12,
            height: 12,
            marginTop: space[3] + 3,
            borderRadius: 6,
            backgroundColor: root ? t.c.red : t.c.card,
            borderWidth: root ? 0 : 2,
            borderColor: t.c.controlLine,
          }}
        />
        {line ? <View style={{ flex: 1, width: 2, backgroundColor: t.c.line, marginTop: 2 }} /> : null}
      </View>
      <Press
        role="button"
        onPress={() => sheet.open(c.taskId)}
        ring="inner"
        style={({ hovered }) => ({
          flex: 1,
          minWidth: 0,
          gap: 2,
          paddingVertical: space[2],
          paddingHorizontal: space[2],
          marginBottom: space[1],
          borderRadius: radius.s,
          backgroundColor: hovered ? t.c.glassHover : 'transparent',
        })}
      >
        <Text variant="body" weight={root ? '600' : '500'} autoDirection numberOfLines={2}>
          {c.name}
        </Text>
        <DetailLine numberOfLines={2} parts={[owners, ...commitmentDates(t.locale, t.m, c, today), reason]} />
      </Press>
    </View>
  );
}

/** A list of a commitment's chain, under its own heading: which way it reads is always said. */
function ChainPart({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="footnote" weight="600" tone="muted">
        {title}
      </Text>
      <View role="list" aria-label={title}>
        {children}
      </View>
    </View>
  );
}

/**
 * The chain a commitment is in, down its task panel (UX-56), read from it in each direction: what it
 * waits on, each piece that holds it up with the steps from that piece to this one, and what waits on
 * it. Each has its heading and shows only when it holds something. Every step opens its commitment.
 */
export function ChainSides({ taskId, data }: { taskId: string; data: CommitmentsData }) {
  const t = useTheme();
  const around = chainAround(data.commitments, taskId);
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  const people = new Map(data.people.map((p) => [p.id, p]));
  const found = (ids: readonly string[]) => ids.map((id) => index.get(id)).filter((c): c is Commitment => !!c);
  const after = found(around.after);
  return (
    <>
      {around.before.length > 0 ? (
        <ChainPart title={t.m.commitments.chainBefore}>
          {around.before.map((b) =>
            found([b.taskId, ...b.via]).map((c, i, all) => (
              <View key={c.taskId} role="listitem">
                <ChainStep c={c} people={people} today={data.today} root={i === 0} line={i < all.length - 1} />
              </View>
            )),
          )}
        </ChainPart>
      ) : null}
      {after.length > 0 ? (
        <ChainPart title={t.m.commitments.chainAfter}>
          {after.map((c, i) => (
            <View key={c.taskId} role="listitem">
              <ChainStep c={c} people={people} today={data.today} root={false} line={i < after.length - 1 || around.more > 0} />
            </View>
          ))}
          {around.more > 0 ? (
            <View role="listitem">
              <Text variant="footnote" tone="muted" style={{ paddingStart: 14 + space[3] + space[2], paddingTop: space[1] }}>
                {pluralise(t.locale, t.m.commitments.moreFurther, around.more)}
              </Text>
            </View>
          ) : null}
        </ChainPart>
      ) : null}
    </>
  );
}

/**
 * Each organisation's two sides, as a client sees them on their own page: what they owe us (work
 * their people own) and what we owe them, which is every task of the plan owed to them (`owedTo`): a
 * date nobody is assigned to is owed all the same, and its row says that no one owns it yet. Shared by
 * By party and the party page.
 */
export function PartySides({ data, partyId, level = 3 }: { data: CommitmentsData; partyId: string; level?: 2 | 3 }) {
  const t = useTheme();
  const people = useMemo(() => new Map(data.people.map((p) => [p.id, p])), [data.people]);
  const byDue = (a: Commitment, b: Commitment) => Number(a.kept) - Number(b.kept) || a.due.localeCompare(b.due) || a.row - b.row;
  const theyOwe = data.commitments.filter((c) => c.owners.some((o) => people.get(o.personId)?.partyId === partyId)).sort(byDue);
  const weOwe = data.commitments.filter((c) => c.owedToPartyId === partyId && !theyOwe.includes(c)).sort(byDue);
  const plan = usePlan();
  const unowned = owedTo(plan.data?.tasks ?? [], partyId).all.filter((x) => x.assignees.length === 0);
  const p = t.m.find.party;
  const party = data.parties.find((x) => x.id === partyId)?.name ?? '';
  return (
    <>
      {[
        { title: p.theyOwe, rows: theyOwe, unowned: [], none: interpolate(t.m.commitments.partyNothing.owes, { party }) },
        { title: p.weOwe, rows: weOwe, unowned, none: interpolate(t.m.commitments.partyNothing.owed, { party }) },
      ].map((side) => (
        <View key={side.title} style={{ gap: space[1] }}>
          <Text variant="headline" level={level}>
            {side.title}
          </Text>
          {side.rows.length + side.unowned.length === 0 ? (
            <Text variant="footnote" tone="muted" autoDirection style={{ paddingVertical: space[1] }}>
              {side.none}
            </Text>
          ) : (
            <View role="list" aria-label={side.title}>
              {side.rows.map((c) => (
                <View key={c.taskId} role="listitem">
                  <CommitmentRow c={c} people={people} me={data.myPersonId} today={data.today} />
                </View>
              ))}
              {side.unowned.map((task) => (
                <View key={task.id} role="listitem">
                  <UnownedRow task={task} snapshot={plan.data!} />
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
    </>
  );
}

/** Something owed that nobody is assigned to: its name, its dates and that no one owns it yet; opens the task, where someone is assigned. */
function UnownedRow({ task, snapshot }: { task: PlanTask; snapshot: PlanSnapshot }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  return (
    <Press
      role="button"
      onPress={() => sheet.open(task.id)}
      ring="inner"
      style={({ hovered }) => ({
        gap: 2,
        paddingVertical: space[2],
        paddingHorizontal: space[2],
        borderRadius: radius.s,
        minHeight: 52,
        backgroundColor: hovered ? t.c.glassHover : 'transparent',
      })}
    >
      <Text variant="body" weight="500" autoDirection numberOfLines={2}>
        {task.name}
      </Text>
      <DetailLine numberOfLines={1} parts={[task.status !== 'done' && t.m.commitments.noOneOwns, ...taskDates(t.locale, t.m, snapshot, task)]} />
    </Press>
  );
}
