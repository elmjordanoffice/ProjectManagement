import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { RACI } from '@almodeer/domain';
import { dueDayText, interpolate, slipLateness, type TeamPageWords } from '@almodeer/i18n';
import { Face } from '../drawings';
import { Act, Acts, AtEnd, Band, Done, Facts, Field, Go, Heading, LargeThing, Lines, Loading, Nothing, NotLoaded, NotSaved, Panel, Row, Rows, Second, Target, Unfolds, useLanding, useLook, usePage, useTell, Words } from '../kit';
import { useCommitments } from '../commitments/data';
import { toChoose } from '../lib/toChoose';
import { useDeliverables, useGaps, useLetters, useManagesRegisters, type Letter } from '../registers/data';
import { ExportOf } from '../registers/log/ExportOf';
import { useShut } from '../state/goOn';
import { useDid } from '../state/history';
import { useSession } from '../state/session';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, CaretUpIcon, PlusIcon } from '../ui/icons';
import { DutyPanel } from './DutyPanel';
import { Framed } from './TeamPage';
import { useGiving } from './useGiving';
import { faceOf, useDutyActs, type DutyActs, type TeamRead } from './useTeam';
import { dutiesHeadline, dutiesOf, type Duty, type Member, type Party } from './view';

export interface DutiesRead {
  duties: Duty[];
  drafts: readonly Letter[];
  /** A manager, who reads the contract's deliverables. */
  manages: boolean;
  /** A manager of a project that isn't archived, who gives the parts. */
  edits: boolean;
  /** Somebody the page names, with the side they stand on. */
  who: (id: string) => { person: Member; party: Party } | null;
  dueOf: (duty: Duty) => string | null;
  /** How many days late it is; 0 where it isn't. */
  lateOf: (duty: Duty) => number;
}

/** Who does what, as the reader may see it, and the days the work is owed on where they see the plan. */
export function useDuties(read: Pick<TeamRead, 'parties' | 'today'>): { of: DutiesRead | null; error: unknown; retry: () => void } {
  const { locale } = useLook();
  const { project } = useSession();
  const manages = useManagesRegisters();
  const edits = manages && !project?.archivedOn;
  const letters = useLetters();
  const deliverables = useDeliverables();
  const gaps = useGaps();
  const owed = useCommitments();
  const { parties, today } = read;
  const of = useMemo((): DutiesRead | null => {
    if (!letters.data || (manages && !(deliverables.data && gaps.data)) || owed.isLoading) return null;
    const named = new Map(parties.flatMap((party) => party.people.map((person) => [person.id, { person, party }] as const)));
    const onProject = new Set([...parties.flatMap((party) => toChoose(party.people)).map((p) => p.id), ...letters.data.letters.filter((l) => l.person.onProject).map((l) => l.person.id)]);
    const due = new Map((owed.data?.commitments ?? []).map((c) => [c.taskId, c]));
    // One that no milestone is linked to yet is owed when the milestone it is suggested to hang on is, as Scope and quality says.
    const near = new Map((deliverables.data?.deliverables ?? []).map((d) => [`deliverable:${d.key}`, d.suggested]));
    const owedOf = ({ key, taskId }: Duty) => due.get(taskId ?? near.get(key)?.taskId ?? '');
    return {
      duties: dutiesOf({ deliverables: manages ? deliverables.data!.deliverables : null, letters: letters.data.letters, onProject, gaps: gaps.data ?? null }),
      drafts: letters.data.drafts,
      manages,
      edits,
      who: (id) => named.get(id) ?? null,
      lateOf: (duty) => {
        const c = owedOf(duty);
        return c?.overdue ? c.lateBy : 0;
      },
      dueOf: (duty) => {
        const c = owedOf(duty);
        const on = c?.due ?? near.get(duty.key)?.due;
        if (!on) return null;
        const sameYear = [on, c?.otherDue].every((d) => !d || d.slice(0, 4) === today.slice(0, 4));
        return dueDayText(locale, on, c?.otherDue, sameYear ? 'dayMonth' : 'long');
      },
    };
  }, [letters.data, deliverables.data, gaps.data, owed.data, owed.isLoading, manages, edits, parties, today, locale]);
  const needed = [letters, ...(manages ? [deliverables, gaps] : [])];
  return { of, error: of ? null : (needed.find((q) => q.error)?.error ?? null), retry: () => void Promise.all(needed.filter((q) => q.error).map((q) => q.refetch())) };
}

/** What is open beside the page. */
type Beside = { what: 'change'; key: string } | { what: 'aside'; draft: Letter } | { what: 'export' };

/** Who answers for each deliverable, and a press away who does it, who is asked and who is told. */
export function Duties({ read, w, end, tools }: { read: TeamRead; w: TeamPageWords; end: ReactNode; tools: ReactNode }) {
  const { of, error, retry } = useDuties(read);
  if (of) return <Shown read={read} of={of} w={w} end={end} tools={tools} />;
  return (
    <Framed
      end={end}
      top={
        error ? <NotLoaded error={error} onRetry={retry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 5 }]} />
      }
    />
  );
}

function Shown({ read, of, w, end, tools }: { read: TeamRead; of: DutiesRead; w: TeamPageWords; end: ReactNode; tools: ReactNode }) {
  const { locale, m } = useLook();
  const tell = useTell();
  const did = useDid();
  const land = useLanding();
  const acts = useDutyActs();
  const { giving, save } = useGiving(w);
  const [beside, setBeside] = useState<Beside | null>(null);
  const close = useShut(beside, setBeside);
  const work = of.duties.filter((d) => d.kind === 'deliverable');
  const rest = of.duties.filter((d) => d.kind !== 'deliverable');
  const asked = of.edits ? of.duties.find((d) => d.stands === 'none' || d.stands === 'several') : undefined;
  const open = beside?.what === 'change' ? (of.duties.find((d) => d.key === beside.key) ?? null) : null;

  const unneeded = ({ gap: key, name }: Duty) => {
    if (!key || acts.unneeded.of(key).isPending) return;
    const nobody = { key, reason: w.duties.unneeded };
    acts.unneeded.mutate(nobody, {
      onSuccess: () => {
        did(w.duties.unneeded, () => acts.unneeded.mutateAsync({ key, reason: null }), () => acts.unneeded.mutateAsync(nobody));
        tell(w.unneededForOf(name));
      },
    });
  };
  const needed = ({ gap: key }: Duty) => {
    if (key && !acts.unneeded.of(key).isPending) acts.unneeded.mutate({ key, reason: null }, { onSuccess: () => tell(w.duties.needed) });
  };
  const list = (duties: readonly Duty[], label: string, headed: boolean) => (
    <DutyList
      label={label}
      headed={headed}
      duties={duties}
      asked={asked?.key ?? null}
      read={read}
      of={of}
      w={w}
      onChange={(d) => (giving.reset(), setBeside({ what: 'change', key: d.key }))}
      onUnneeded={unneeded}
      onNeeded={needed}
      failed={({ gap }) => (gap ? acts.unneeded.of(gap).error : null)}
    />
  );
  return (
    <>
      <Framed
        end={end}
        top={
          <>
            <LargeThing says={dutiesHeadline({ locale, today: read.today }, of.duties, of.manages)} />
            {tools}
          </>
        }
      >
        <Band near>
          {work.length ? list(work, w.views.duties, true) : <Nothing words={w.duties.none} {...(of.edits ? { start: { words: w.duties.contract, href: '/plan/contract' } } : null)} />}
          {of.duties.length ? (
            <View style={{ marginTop: 24 }}>
              <Acts>
                <Act small href="/plan/team/table">
                  {w.duties.table}
                </Act>
                <Act small onPress={() => setBeside({ what: 'export' })}>
                  {w.duties.export}
                </Act>
              </Acts>
            </View>
          ) : null}
        </Band>
        {of.drafts.length ? (
          <Band>
            <Drafts of={of} me={read.me} w={w} acts={acts} onAside={(draft) => setBeside({ what: 'aside', draft })} />
          </Band>
        ) : null}
        {rest.length ? (
          <Band>
            <Heading>{w.duties.other}</Heading>
            {list(rest, w.duties.other, false)}
          </Band>
        ) : null}
      </Framed>
      {open ? <DutyPanel key={open.key} of={open} due={of.dueOf(open)} parties={read.parties} me={read.me} w={w} saving={giving.isPending} error={giving.error} onSave={(parts) => save(open, parts, () => close() && land(`duty:${open.key}`))} onClose={close} /> : null}
      {beside?.what === 'aside' ? <Aside key={beside.draft.id} draft={beside.draft} w={w} acts={acts} onClose={close} /> : null}
      <ExportOf open={beside?.what === 'export'} register="responsibilities" name={m.registerPages.names.responsibilities} onClose={close} />
    </>
  );
}

interface ListProps {
  label: string;
  /** Its columns are named over it: the first list says what the second one means. */
  headed: boolean;
  duties: readonly Duty[];
  /** The one the page leads with. */
  asked: string | null;
  read: TeamRead;
  of: DutiesRead;
  w: TeamPageWords;
  onChange: (duty: Duty) => void;
  onUnneeded: (duty: Duty) => void;
  onNeeded: (duty: Duty) => void;
  /** What the last answer about one duty failed with. */
  failed: (duty: Duty) => unknown;
}

const HALF = '50%';

function DutyList({ label, headed, duties, ...rest }: ListProps) {
  const { c, layout, scale } = useLook();
  const { width } = usePage();
  const [open, setOpen] = useState<string | null>(null);
  const columns = layout !== 'phone' && scale < 1.4 && width >= 600;
  const head = (words: string) => (
    <View style={{ width: HALF }}>
      <Words as="small" tone="mute">
        {words}
      </Words>
    </View>
  );
  return (
    <View>
      {columns && headed ? (
        <View aria-hidden style={{ flexDirection: 'row', paddingBottom: 8, borderBottomWidth: 1, borderColor: c.hair }}>
          {head(rest.w.duties.deliverable)}
          {head(rest.w.duties.parts.A)}
        </View>
      ) : null}
      <View role="list" aria-label={label}>
        {duties.map((duty, i) => (
          <View key={duty.key} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingVertical: columns ? 10 : 14 }}>
            <DutyRow duty={duty} columns={columns} open={open === duty.key} onFold={() => setOpen(open === duty.key ? null : duty.key)} {...rest} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** How late a piece of work is, after the day it was due. */
export function Late({ days }: { days: number }) {
  const { locale } = useLook();
  return (
    <Words weight="600" tone="lateInk" piece>
      {slipLateness(locale, days)}
    </Words>
  );
}

function DutyRow({ duty, columns, open, onFold, asked, read, of, w, onChange, onUnneeded, onNeeded, failed }: Omit<ListProps, 'label' | 'headed' | 'duties'> & { duty: Duty; columns: boolean; open: boolean; onFold: () => void }) {
  const { c } = useLook();
  const due = of.dueOf(duty);
  const changes = of.edits && !!duty.subject;
  const name = (
    <Target to={{ onPress: onFold }} aria-expanded={open} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
      {({ hovered }) => (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Words weight="600" record tight style={[{ flexShrink: 1 }, hovered ? { textDecorationLine: 'underline' } : null]}>
              {duty.name}
            </Words>
            <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={12} color={c.mute} />
          </View>
          {due ? (
            <Facts of={[interpolate(w.duties.due, { date: due }), of.lateOf(duty) ? <Late key="late" days={of.lateOf(duty)} /> : null]} />
          ) : null}
        </>
      )}
    </Target>
  );
  const error = failed(duty);
  const answers = <Answers of={duty} leads={asked === duty.key} changes={changes} read={read} who={of.who} w={w} onChange={() => onChange(duty)} onNeeded={() => onNeeded(duty)} />;
  return (
    <View>
      <View style={columns ? { flexDirection: 'row', alignItems: 'center' } : { gap: 8 }}>
        <View style={columns ? { width: HALF, paddingEnd: 24 } : null}>{name}</View>
        <View style={columns ? { width: HALF } : null}>{answers}</View>
      </View>
      <Unfolds open={open} style={{ paddingTop: 10, paddingBottom: 14, gap: 14 }}>
        <Parts of={duty} columns={columns} w={w} />
        {changes ? (
          <Acts>
            <Act small said={w.changeOfOf(duty.name)} onPress={() => onChange(duty)}>
              {w.duties.change}
            </Act>
            {duty.gap && duty.stands === 'none' ? (
              <Act small said={w.unneededForOf(duty.name)} landing={`none:${duty.key}`} onPress={() => onUnneeded(duty)}>
                {w.duties.unneeded}
              </Act>
            ) : null}
          </Acts>
        ) : null}
      </Unfolds>
      {/* Its way back is pressed while it is folded, so this stands under the row either way. */}
      {error ? <NotSaved error={error} /> : null}
    </View>
  );
}

/** Who does the work, who is asked and who is told, beside each other or under each other. */
function Parts({ of: duty, columns, w }: { of: Duty; columns: boolean; w: TeamPageWords }) {
  return (
    <View style={columns ? { flexDirection: 'row', gap: 24 } : { gap: 12 }}>
      {RACI.filter((l) => l !== 'A').map((letter) => (
        <View key={letter} style={columns ? { flex: 1, gap: 2 } : { gap: 2 }}>
          <Words as="note" tone="mute">
            {w.partOf(letter)}
          </Words>
          {duty.parts[letter].length ? (
            duty.parts[letter].map((p) => (
              <Words key={p.id} as="note" record>
                {p.name}
              </Words>
            ))
          ) : (
            <Words as="note">{w.duties.nobody}</Words>
          )}
        </View>
      ))}
    </View>
  );
}

/** Whoever answers for it, pressed to change; an empty place to fill where nobody does. */
function Answers({ of: duty, leads, changes, read, who, w, onChange, onNeeded }: { of: Duty; leads: boolean; changes: boolean; read: TeamRead; who: DutiesRead['who']; w: TeamPageWords; onChange: () => void; onNeeded: () => void }) {
  const { c } = useLook();
  const landing = `duty:${duty.key}`;
  const held = duty.parts.A;
  if (duty.stands === 'unneeded') return <Done words={w.duties.unneeded} landing={`none:${duty.key}`} {...(changes ? { undo: onNeeded } : null)} />;
  if (!held.length) {
    if (!changes)
      return (
        <Words as="note" tone="mute">
          {w.duties.nobody}
        </Words>
      );
    if (leads)
      return (
        <View style={{ alignItems: 'flex-start' }}>
          <Go landing={landing} said={w.chooseForOf(duty.name)} onPress={onChange}>
            {w.duties.choose}
          </Go>
        </View>
      );
    return (
      <Target to={{ onPress: onChange }} aria-label={w.chooseForOf(duty.name)} style={{ alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {({ hovered }) => (
          <>
            <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: c.control, alignItems: 'center', justifyContent: 'center' }}>
              <Icon icon={PlusIcon} size={16} weight="bold" color={c.ink} />
            </View>
            <Words weight="600" style={hovered ? { textDecorationLine: 'underline' } : undefined}>
              {w.duties.choose}
            </Words>
          </>
        )}
      </Target>
    );
  }
  const people = held.map((p) => {
    const at = who(p.id);
    return (
      <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Face {...faceOf({ name: p.name, email: at?.person.email ?? null }, at?.party.kind ?? 'internal', read.me)} size="small" />
        <Words record style={{ flexShrink: 1 }}>
          {p.name}
        </Words>
      </View>
    );
  });
  if (duty.stands === 'one')
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 44 }}>
        <View style={{ flexShrink: 1 }}>{people}</View>
        {changes ? (
          <AtEnd>
            <Act small landing={landing} said={w.changeAnswerOf(duty.name)} onPress={onChange}>
              {w.duties.changeOne}
            </Act>
          </AtEnd>
        ) : null}
      </View>
    );
  return (
    <View style={{ gap: 6 }}>
      {people}
      <Words as="note" weight="600" tone="riskInk">
        {duty.stands === 'several' ? w.duties.several : w.duties.left}
      </Words>
      {!changes ? null : leads ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Go landing={landing} said={w.chooseForOf(duty.name)} onPress={onChange}>
            {w.duties.choose}
          </Go>
        </View>
      ) : (
        <Act small landing={landing} said={w.chooseForOf(duty.name)} onPress={onChange}>
          {w.duties.choose}
        </Act>
      )}
    </View>
  );
}

/** Parts that Deputy or the contract drafted for people. None counts until a manager confirms it. */
function Drafts({ of, me, w, acts, onAside }: { of: DutiesRead; me: string; w: TeamPageWords; acts: DutyActs; onAside: (draft: Letter) => void }) {
  const { locale, m } = useLook();
  const tell = useTell();
  const { drafts } = of;
  const { confirm, all } = acts;
  const d = w.drafts;
  const one = (of: { id: string; version: number }) => {
    if (all.isError) all.reset();
    confirm.mutate(of, { onSuccess: () => tell(d.confirmed) });
  };
  return (
    <View style={{ maxWidth: 820 }}>
      <Heading
        end={
          drafts.length > 1 ? (
            <Act small waiting={all.isPending} onPress={() => all.mutate(drafts, { onSuccess: () => tell(d.confirmed) })}>
              {w.confirmAllOf(drafts.length)}
            </Act>
          ) : undefined
        }
      >
        {d.title}
      </Heading>
      {all.error ? <NotSaved error={all.error} /> : null}
      <Rows label={d.title}>
        {drafts.map((draft) => {
          const { id, version, person, letter, subject, origin } = draft;
          const { isPending, error } = confirm.of(id);
          const at = of.who(person.id);
          const about = `${person.name}${locale === 'ar' ? '، ' : ', '}${subject}`;
          return (
            <Row
              key={id}
              face={<Face {...faceOf({ name: person.name, email: at?.person.email ?? null }, at?.party.kind ?? 'internal', me)} size="small" />}
              name={person.name}
              note={
                <Lines
                  of={[
                    <Words key="what" record>
                      {subject}
                    </Words>,
                    <Facts key="part" of={[w.partOf(letter), m.registerPages.drafts[origin === 'deputy' ? 'byDeputy' : 'byCode']]} />,
                  ]}
                />
              }
              acts={
                <>
                  <Act small said={w.actOf(d.confirm, about)} waiting={isPending} onPress={() => one({ id, version })}>
                    {d.confirm}
                  </Act>
                  <Act small said={w.actOf(d.notThis, about)} onPress={() => onAside(draft)}>
                    {d.notThis}
                  </Act>
                  {error ? <NotSaved error={error} /> : null}
                </>
              }
            />
          );
        })}
      </Rows>
    </View>
  );
}

/** Sets a drafted part aside, with why where somebody says it. */
function Aside({ draft: { id, version, person, letter, subject, why: drafted }, w, acts, onClose }: { draft: Letter; w: TeamPageWords; acts: DutyActs; onClose: () => void }) {
  const tell = useTell();
  const [why, setWhy] = useState('');
  const { aside } = acts;
  const { isPending, error } = aside.of(id);
  const press = () => void aside.mutateAsync({ id, version, reason: why.trim() || null }).then(() => (onClose(), tell(w.drafts.setAside)), () => undefined);
  return (
    <Panel
      open
      onClose={onClose}
      title={person.name}
      named
      sub={w.partOf(letter)}
      foot={
        <View style={{ gap: 10 }}>
          {error ? <NotSaved error={error} /> : null}
          <Second wide waiting={isPending} onPress={press}>
            {w.drafts.aside}
          </Second>
        </View>
      }
    >
      <View style={{ gap: 18, paddingBottom: 12 }}>
        <Words record="whole" weight="600">
          {subject}
        </Words>
        {drafted ? (
          <Words record="whole" tone="mute">
            {drafted}
          </Words>
        ) : null}
        <Field kind="lines" label={w.drafts.why} value={why} onChange={(v) => setWhy(v.slice(0, 500))} />
      </View>
    </Panel>
  );
}
