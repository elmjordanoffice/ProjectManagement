import { useState } from 'react';
import { View } from 'react-native';
import { ATTITUDES, LEVELS, stakeholderQuarter, type Attitude, type Level } from '@almodeer/domain';
import { isolateName, type StakeholderPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Face } from '../drawings';
import { Act, Acts, Answers, Field, Go, Panel, PickField, Row, Rows, useLook, Words } from '../kit';
import { toChoose } from '../lib/toChoose';
import { httpStatus } from '../lib/trpc';
import type { Item, StakeholderRow } from '../registers/data';
import { ownersOf, peopleOf } from '../registers/log/pick';
import { Drafted } from '../registers/log/Part';
import { WhoPick } from '../registers/log/WhoPick';
import { useStands } from '../registers/Stands';
import { useCorrection } from '../registers/useCorrection';
import { placeDraftOf, ratingsFrom, type PlaceDraft } from './draft';
import { Asks, Confirms, Refused, Said, Ways } from './panelParts';
import { partOf, personOf } from './People';
import { placeOf, type StakeActs, type StakesRead } from './useStakes';
import { lessEngaged, reaching } from './view';
import { nameOf, oftenOf } from './words';

interface Base {
  read: StakesRead;
  w: StakeholderPageWords;
  acts: StakeActs;
  onClose: () => void;
}

/** One person or group with a stake: how to deal with them, what reaches them and, for the managers alone, how they stand. */
export function OpenPerson({ of, read, w, acts, onClose, onPlace, onAssess, onAside, onMessage }: Base & { of: StakeholderRow; onPlace: () => void; onAssess: () => void; onAside: () => void; onMessage: (item: Item) => void }) {
  const { locale, m } = useLook();
  const c = m.registerPages.columns;
  const draft = of.state === 'draft';
  const who = personOf(read, of);
  const level = (l: Level | null) => (l ? m.plans.levels[l] : null);
  const messages = reaching(of, read.messages);
  return (
    <Panel
      open
      onClose={onClose}
      title={who.name}
      named
      mark={<Face size="small" initials={who.initials} side={who.side} />}
      sub={draft ? w.toConfirm : <Words record>{of.partyName}</Words>}
      foot={draft && read.edits ? <Confirms of={{ table: 'stakeholder', id: of.id, version: of.version }} w={w} acts={acts} /> : null}
    >
      <View style={{ gap: 20, paddingBottom: 12 }}>
        {draft ? <Drafted of={of} /> : null}
        {of.quarter ? (
          <Words as="name" heading={3}>
            {w.ways[of.quarter]}
          </Words>
        ) : null}
        <Said label={w.person.part}>{partOf(read, of)}</Said>
        {of.influence || of.interest ? (
          <View style={{ flexDirection: 'row', gap: 40 }}>
            <Said label={c.influence}>{level(of.influence)}</Said>
            <Said label={c.interest}>{level(of.interest)}</Said>
          </View>
        ) : null}
        <Said label={w.person.owner}>{of.relationshipOwner?.name}</Said>
        <Said label={w.person.hears}>
          {messages.length ? (
            <Rows label={w.person.hears}>
              {messages.map((item) => (
                <Row key={item.id} name={item.what} plain note={oftenOf(locale, m, item.frequency)} open={{ onPress: () => onMessage(item) }} />
              ))}
            </Rows>
          ) : (
            <Words>{w.person.hearsNothing}</Words>
          )}
        </Said>
        {read.manages && !draft ? <Stands of={of} read={read} w={w} onAssess={onAssess} /> : null}
        {read.edits ? <Ways draft={draft} w={w} correct={draft ? w.correct : of.quarter ? w.person.replace : w.person.place} onCorrect={onPlace} onAside={onAside} /> : null}
      </View>
    </Panel>
  );
}

/** How they stand, as a manager wrote it down. It is never drafted, and only the managers read it. */
function Stands({ of, read, w, onAssess }: { of: StakeholderRow; read: StakesRead; w: StakeholderPageWords; onAssess: () => void }) {
  const { m, c: colour } = useLook();
  const c = m.registerPages.columns;
  const a = of.assessment;
  const level = (l: Level | null) => (l ? m.plans.levels[l] : null);
  return (
    <View style={{ gap: 14, borderTopWidth: 1, borderColor: colour.hair, paddingTop: 18 }}>
      <View>
        <Words as="name" heading={3}>
          {w.person.stand}
        </Words>
        <Words as="note" tone="mute">
          {w.managersOnly}
        </Words>
      </View>
      {a ? (
        <>
          <Said label={c.attitude}>{m.registerPages.stakeholders.attitudes[a.attitude]}</Said>
          {a.engagementNow || a.engagementWanted ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 40, rowGap: 14 }}>
              <Said label={c.engagementNow}>{level(a.engagementNow)}</Said>
              <Said label={c.engagementWanted}>{level(a.engagementWanted)}</Said>
            </View>
          ) : null}
          {lessEngaged(of) ? <Words weight="600">{w.person.less}</Words> : null}
          <Said label={c.needs}>{a.needs}</Said>
          <Said label={c.approach}>{a.approach}</Said>
          <Words as="note" tone="mute">
            {w.writtenOf(a.assessedBy, a.assessedOn)}
          </Words>
        </>
      ) : (
        <Words tone="mute">{w.person.standNone}</Words>
      )}
      {read.edits ? (
        <Acts>
          <Act onPress={onAssess}>{a ? w.person.reassess : w.person.assess}</Act>
        </Acts>
      ) : null}
    </View>
  );
}

const levels = (of: Record<Level, string>) => LEVELS.map((id) => ({ id, words: of[id] }));
const NONE = 'none';

/** Adds a person or a group, or says where somebody stands: how much they can move the project, and how much they care about it. */
export function PersonForm({ of, read, w, acts, onClose, onDone }: Base & { of: StakeholderRow | null; onDone: () => void }) {
  const { locale } = useLook();
  const f = w.person;
  const correction = useCorrection<PlaceDraft>('stakeholder', of?.id ?? null, of?.version ?? 0, placeDraftOf(of));
  const { draft, set, stands: now } = correction;
  const { influence, interest } = draft;
  const { person: personId, grouped, party: partyId, group } = draft.who;
  const about = (part: Partial<PlaceDraft['who']>) => set({ who: { ...draft.who, ...part } });
  const level = (l: Level | null) => (l ? f.ratings[l] : null);
  const stands = useStands<PlaceDraft>(correction, {
    who: { label: f.whom, said: null },
    influence: { label: f.influence, said: level(now.influence) },
    interest: { label: f.interest, said: level(now.interest) },
    part: { label: f.part, said: now.part.trim() },
    owner: { label: f.owner, said: of?.relationshipOwner?.name ?? f.noOwner },
  });
  const [tried, setTried] = useState(false);
  const { place } = acts;
  const { isPending, error } = place.of(placeOf(of));
  const listed = new Set([...read.people, ...read.drafts.people].map((r) => r.person?.id));
  const people = toChoose(peopleOf(read.parties)).filter((p) => !listed.has(p.id));
  const who = grouped ? (partyId && group.trim() ? { kind: 'group' as const, partyId, name: group.trim() } : null) : personId && people.some((p) => p.id === personId) ? { kind: 'person' as const, personId } : null;
  const missing = tried && !of && !who ? f.missing : null;
  const press = () => {
    setTried(true);
    if ((!of && !who) || isPending) return;
    void place
      .mutateAsync({ of: of && { id: of.id, version: correction.version }, who, ratings: ratingsFrom(draft) }, { onSuccess: onDone, onError: (why) => void (of && httpStatus(why) === 409 && correction.refused()) })
      .then(correction.done, () => undefined);
  };
  const quarter = stakeholderQuarter(influence, interest);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={of ? nameOf(of) : f.add}
      named={!!of}
      sub={of ? <Words record>{of.partyName}</Words> : undefined}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={error} w={w} changed={stands.why} />
          <Go wide onPress={press} waiting={isPending}>
            {of ? w.message.save : f.add_}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        <Brought of={correction} changed={correction.clashes.length > 0} />
        {of ? null : grouped ? (
          <>
            <PickField label={f.groupOf} groups={[read.parties.map((p) => ({ id: p.id, words: p.name, record: true }))]} chosen={partyId} onChoose={(party) => about({ party })} error={missing && !partyId ? missing : null} />
            <Field label={f.groupName} value={group} onChange={(v) => about({ group: v.slice(0, 200) })} error={missing && partyId ? missing : null} />
          </>
        ) : people.length ? (
          <Asks label={f.whom} error={missing}>
            <WhoPick label={f.whom} people={people} chosen={personId} onChoose={(person) => about({ person })} others={w.others} />
          </Asks>
        ) : null}
        {of ? null : (
          <View style={{ alignItems: 'flex-start', marginTop: -10 }}>
            <Act small onPress={() => about({ grouped: !grouped })}>
              {grouped ? f.one : f.group}
            </Act>
          </View>
        )}
        <Asks label={f.influence} under={stands.under('influence')}>
          <Answers label={f.influence} answers={levels(f.ratings)} chosen={influence} onAnswer={(to) => set({ influence: to })} snug />
        </Asks>
        <Asks label={f.interest} {...(quarter ? { help: w.wayOf(quarter) } : null)} under={stands.under('interest')}>
          <Answers label={f.interest} answers={levels(f.ratings)} chosen={interest} onAnswer={(to) => set({ interest: to })} snug />
        </Asks>
        <View>
          <Field label={f.part} value={draft.part} onChange={(v) => set({ part: v.slice(0, 200) })} help={stands.help('part')} />
          {stands.under('part', true)}
        </View>
        <View>
          <PickField label={f.owner} groups={[[{ id: NONE, words: f.noOwner }], toChoose(ownersOf(read.parties), [of?.relationshipOwner?.id, draft.owner]).map((p) => ({ id: p.id, words: isolateName(locale, p.name), record: true }))]} chosen={draft.owner ?? NONE} onChoose={(id) => set({ owner: id === NONE ? null : id })} />
          {stands.under('owner')}
        </View>
      </View>
    </Panel>
  );
}

/** Writes down how someone stands. What was written before is kept. */
export function StandForm({ of, w, acts, onClose, onDone }: Omit<Base, 'read'> & { of: StakeholderRow; onDone: () => void }) {
  const { m } = useLook();
  const f = w.person;
  const was = of.assessment;
  const [attitude, setAttitude] = useState<Attitude>(was?.attitude ?? 'unknown');
  const [now, setNow] = useState<Level | null>(was?.engagementNow ?? null);
  const [wanted, setWanted] = useState<Level | null>(was?.engagementWanted ?? null);
  const [needs, setNeeds] = useState(was?.needs ?? '');
  const [approach, setApproach] = useState(was?.approach ?? '');
  const { assess } = acts;
  const { isPending, error } = assess.of(of.id);
  const press = () => {
    if (isPending) return;
    assess.mutate({ of, attitude, engagementNow: now, engagementWanted: wanted, needs: needs.trim() || null, approach: approach.trim() || null }, { onSuccess: onDone });
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={f.stand}
      sub={<Words record>{nameOf(of)}</Words>}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={error} w={w} />
          <Go wide onPress={press} waiting={isPending}>
            {w.message.save}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        <Words tone="mute">{was ? `${w.managersOnly}. ${f.kept}` : `${w.managersOnly}.`}</Words>
        <Asks label={f.attitude}>
          <Answers label={f.attitude} answers={ATTITUDES.map((id) => ({ id, words: m.registerPages.stakeholders.attitudes[id] }))} chosen={attitude} onAnswer={setAttitude} />
        </Asks>
        <Asks label={f.now}>
          <Answers label={f.now} answers={levels(f.ratings)} chosen={now} onAnswer={setNow} snug />
        </Asks>
        <Asks label={f.wanted}>
          <Answers label={f.wanted} answers={levels(f.ratings)} chosen={wanted} onAnswer={setWanted} snug />
        </Asks>
        <Field kind="lines" label={f.needs} value={needs} onChange={(v) => setNeeds(v.slice(0, 1000))} />
        <Field kind="lines" label={f.approach} value={approach} onChange={(v) => setApproach(v.slice(0, 1000))} />
      </View>
    </Panel>
  );
}
