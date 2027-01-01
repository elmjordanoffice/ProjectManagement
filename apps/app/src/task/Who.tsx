import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { corners } from '@almodeer/tokens';
import { Act, Acts, Field, Filter, useFound, useGrows } from '../kit/parts';
import { Round } from '../kit/parts/Choosing';
import { land } from '../kit/parts/landing';
import { heardAs } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { toChoose } from '../lib/toChoose';
import { useTRPC } from '../lib/trpc';
import { usePersonSheet } from '../people/PersonSheet';
import { usePlanActions } from '../plan/actions';
import type { PlanPerson } from '../plan/data';
import { XIcon } from '../ui/icons';
import { Block, FaceOf, Heading, Said } from './parts';
import { useTaskPage } from './useTask';
import { sideOf, type Owner } from './view';

const SHARES = ['25', '50', '75', '100'] as const;
/** The faces shown before the rest are searched for. */
const FACES = 5;
const plain = (words: string) => words.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '');

/** Who does it, how much of their time it takes, and, for who keeps the plan, everyone else with how full their weeks are. */
export function Who() {
  const { w, snapshot, task, owners, canEdit, change, go } = useTaskPage();
  const trpc = useTRPC();
  const actions = usePlanActions();
  const [all, setAll] = useState(false);
  const grows = useGrows();
  const [query, setQuery] = useState('');
  const can = canEdit && !task.summary;
  const busy = useQuery(trpc.plan.busy.queryOptions({ taskId: task.id }, { enabled: can }));
  const peaks = new Map(busy.data?.map((b) => [b.personId, b.peakPercent]));
  const give = (id: string, share: number | null) => void change('who', () => actions.assign(task, id, share)).then((done) => done && land('who'));
  const others = toChoose(snapshot.people).filter((p) => !owners.some((o) => o.id === p.id));
  const asked = plain(query.trim());
  const found = asked ? others.filter((p) => plain(`${p.name} ${p.roleTitle ?? ''}`).includes(asked)) : others;
  const shown = all ? found : others.slice(0, FACES);
  useFound(asked, found.length);
  const s = w.who;
  const fresh = can ? (
    <Act small onPress={() => go({ at: 'newPerson', named: all && !found.length ? query.trim() : '' })}>
      {s.fresh}
    </Act>
  ) : null;
  if (!snapshot.people.length)
    return (
      <View>
        <Words tone="mute">{s.none}</Words>
        {fresh ? <Acts>{fresh}</Acts> : null}
      </View>
    );
  return (
    <View>
      {owners.length ? (
        <View>
          <Heading landing="who">{s.on}</Heading>
          <View role="list" aria-label={s.on}>
            {owners.map((o, i) => (
              <On key={o.id} owner={o} first={i === 0} peak={busy.data ? (peaks.get(o.id) ?? 0) : null} onShare={can ? (share) => give(o.id, share) : undefined} />
            ))}
          </View>
        </View>
      ) : (
        <Words tone="mute">{s.nobody}</Words>
      )}
      <Said at="who" />
      {can && others.length ? (
        <Block>
          <Heading landing={owners.length ? undefined : 'who'}>{owners.length ? s.adding : s.title}</Heading>
          {all ? (
            <View style={{ marginTop: 8 }}>
              <Field label={s.find} placeholder={s.find} unlabelled kind="search" value={query} onChange={setQuery} focused />
            </View>
          ) : null}
          <View role="list" aria-label={s.adding}>
            {shown.map((p, i) => (
              <Other key={p.id} person={p} first={i === 0} peak={busy.data ? (peaks.get(p.id) ?? 0) : null} onGive={() => give(p.id, 100)} />
            ))}
          </View>
          {all && !found.length ? <Words tone="mute">{w.fill(w.order.unfound, { query: query.trim() })}</Words> : null}
          <Acts>
            {!all && others.length > FACES ? (
              <Act small onPress={() => grows(() => setAll(true))}>
                {s.add}
              </Act>
            ) : null}
            {fresh}
          </Acts>
        </Block>
      ) : fresh ? (
        <Acts>{fresh}</Acts>
      ) : null}
    </View>
  );
}

/** How full someone's weeks are while the task runs, without it and with it. */
function useBusy() {
  const { w } = useTaskPage();
  const s = w.who;
  return (peak: number, share: number) =>
    [peak <= 0 ? s.free : peak < 100 ? w.fill(s.partly, { percent: w.percent(peak) }) : peak === 100 ? s.full : w.fill(s.over, { percent: w.percent(peak) }), w.fill(s.withIt, { percent: w.percent(peak + share) })].join(w.comma);
}

function On({ owner: o, first, peak, onShare }: { owner: Owner; first: boolean; peak: number | null; onShare?: ((share: number | null) => void) | undefined }) {
  const { c } = useLook();
  const { w, snapshot } = useTaskPage();
  const sheet = usePersonSheet();
  const busy = useBusy();
  const person = snapshot.people.find((p) => p.id === o.id)!;
  const s = w.who;
  const heard = heardAs(w.person(s.open, o.name));
  return (
    <View role="listitem" style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair, paddingVertical: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Target to={{ onPress: () => sheet.open(o.id) }} aria-label={heard.label} style={{ flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {({ hovered }) => (
            <>
              {heard.words}
              <FaceOf name={o.name} side={o.side} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Words hidden={heard.hidden} weight="500" record tight style={hovered ? { textDecorationLine: 'underline' } : undefined}>
                  {o.name}
                </Words>
                <About person={person} />
              </View>
            </>
          )}
        </Target>
        {onShare ? <Round icon={XIcon} label={w.person(s.off, o.name)} onPress={() => onShare(null)} size={14} /> : o.share < 100 ? <Words as="note" tone="mute">{w.fill(s.shareOf, { percent: w.percent(o.share) })}</Words> : null}
      </View>
      {onShare ? (
        <View style={{ paddingStart: 44 }}>
          {peak !== null ? (
            <Words as="note" tone={peak + o.share > 100 ? 'ink' : 'mute'}>
              {busy(peak, o.share)}
            </Words>
          ) : null}
          <Filter small label={w.person(s.share, o.name)} kinds={SHARES.map((id) => ({ id, words: w.percent(Number(id)) }))} chosen={SHARES.find((id) => Number(id) === o.share) ?? '100'} onChoose={(id) => onShare(Number(id))} />
        </View>
      ) : null}
    </View>
  );
}

const About = ({ person }: { person: PlanPerson }) => {
  const { m } = useLook();
  const { w } = useTaskPage();
  // A company of one person may have that person's name.
  const about = [person.roleTitle, person.partyName].filter((x): x is string => !!x && x !== person.name);
  return (
    <Words as="note" tone="mute">
      {[about.map((x) => w.record(x)).join(w.comma), person.hasAccount ? null : person.onProject ? w.who.noAccount : m.registerPages.notOnProject].filter(Boolean).join('. ')}
    </Words>
  );
};

function Other({ person, first, peak, onGive }: { person: PlanPerson; first: boolean; peak: number | null; onGive: () => void }) {
  const { c } = useLook();
  const { w, snapshot } = useTaskPage();
  const busy = useBusy();
  const heard = heardAs(w.person(w.who.put, person.name));
  return (
    <View role="listitem" style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair }}>
      <Target to={{ onPress: onGive }} aria-label={heard.label} style={({ hovered }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}>
        {heard.words}
        <FaceOf name={person.name} side={sideOf(person, snapshot.myPersonId)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Words hidden={heard.hidden} weight="500" record tight>
            {person.name}
          </Words>
          <About person={person} />
          {peak !== null ? (
            <Words as="note" tone={peak + 100 > 100 ? 'ink' : 'mute'}>
              {busy(peak, 100)}
            </Words>
          ) : null}
        </View>
      </Target>
    </View>
  );
}
