import { useState } from 'react';
import { View } from 'react-native';
import { COMMUNICATION_KINDS } from '@almodeer/domain';
import { isolateName, type StakeholderPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Act, Answers, Field, Go, Panel, PickField, useLook, Words } from '../kit';
import { httpStatus } from '../lib/trpc';
import type { Item } from '../registers/data';
import { ownersOf } from '../registers/log/pick';
import { Drafted } from '../registers/log/Part';
import { WhoPick } from '../registers/log/WhoPick';
import { useStands } from '../registers/Stands';
import { useCorrection } from '../registers/useCorrection';
import { GROUP, messageDraftOf, messageFrom, RHYTHMS, type MessageDraft } from './draft';
import { Asks, Confirms, Refused, Said, Ways } from './panelParts';
import { planOf, type StakeActs, type StakesRead } from './useStakes';
import { outside } from './view';
import { audienceName, oftenOf } from './words';

interface Base {
  read: StakesRead;
  w: StakeholderPageWords;
  acts: StakeActs;
  onClose: () => void;
}

/** One message of the communication plan: what it is, who hears it, how often, and who sends it. */
export function OpenMessage({ of, read, w, acts, onClose, onCorrect, onAside, onDay }: Base & { of: Item; onCorrect: () => void; onAside: () => void; onDay: () => void }) {
  const { locale, m } = useLook();
  const p = m.registerPages;
  const draft = of.state === 'draft';
  const next = read.nextOf(of);
  const clause = read.clauseOf(of);
  return (
    <Panel open onClose={onClose} title={of.what} named sub={draft ? w.toConfirm : of.kind ? p.communication.kinds[of.kind] : undefined} foot={draft && read.edits ? <Confirms of={{ table: 'communication_item', id: of.id, version: of.version }} w={w} acts={acts} /> : null}>
      <View style={{ gap: 20, paddingBottom: 12 }}>
        {draft ? <Drafted of={of} /> : null}
        <Said label={w.message.whom}>{audienceName(of) ?? w.messages.noAudience}</Said>
        <Said label={w.message.often}>{oftenOf(locale, m, of.frequency) ?? w.noTiming}</Said>
        {read.manages && (next || of.frequency) ? <Said label={w.heads.next}>{next ? w.day(next) : read.notice(of) ? w.onEvent : w.noDay}</Said> : null}
        <Said label={w.message.who}>{of.owner?.name}</Said>
        <Said label={p.form.named}>{of.named.length ? <Named of={of} /> : null}</Said>
        <Said label={w.message.why}>{of.purpose}</Said>
        <Said label={w.message.how}>{of.channel}</Said>
        <Said label={w.message.language}>{of.language ? p.communication.languages[of.language] : null}</Said>
        {of.obligation || clause ? (
          <Said label={w.message.answers}>
            <View>
              {of.obligation ? <Words record="whole">{of.obligation}</Words> : null}
              {clause ? (
                <Words as="note" tone="mute">
                  {clause}
                </Words>
              ) : null}
            </View>
          </Said>
        ) : null}
        {read.manages ? <Said label={w.message.sharing}>{p.sharing[of.sharing]}</Said> : null}
        {read.edits ? (
          <Ways draft={draft} w={w} correct={w.correct} onCorrect={onCorrect} onAside={onAside}>
            {!draft && of.kind === 'report' ? <Act onPress={onDay}>{read.dated(of) ? w.plan.days : w.plan.day}</Act> : null}
          </Ways>
        ) : null}
      </View>
    </Panel>
  );
}

const Named = ({ of }: { of: Item }) => (
  <View>
    {of.named.map((n) => (
      <Words key={n.id} record>
        {n.name}
      </Words>
    ))}
  </View>
);

const EVERY = [...RHYTHMS, 'own'] as const;
const NONE = 'none';

/** Plans a message, or corrects one. It is for a party of the project or for a group named in words, and nothing is sent by it. */
export function MessageForm({ of, to, read, w, acts, onClose, onDone }: Base & { of: Item | null; /** The party it is planned for. */ to: string | null; onDone: () => void }) {
  const { locale, m } = useLook();
  const p = m.registerPages;
  const f = w.message;
  const rhythm = RHYTHMS.find((id) => of?.frequency && oftenOf(locale, m, of.frequency) === f.every[id]) ?? null;
  const correction = useCorrection<MessageDraft>('plannedMessage', of ? of.id : to && `new ${to}`, of?.version ?? 0, messageDraftOf(of, { rhythm, duty: of && read.dutyOf(of), to }));
  const { draft, set, stands: now } = correction;
  const { what, to: whom, often } = draft;
  const [more, setMore] = useState(!!of || !!correction.back);
  const [tried, setTried] = useState(false);
  const { plan } = acts;
  const { isPending, error } = plan.of(planOf(of, to));
  const press = () => {
    setTried(true);
    if (!what.trim() || isPending) return;
    void plan
      .mutateAsync(
        { of: of && { id: of.id, version: correction.version }, to, item: messageFrom(draft, of, rhythm, f.every) },
        {
          onSuccess: onDone,
          onError: (why) => {
            if (!of || httpStatus(why) !== 409) return;
            correction.refused();
            // What stands now may be under a field that is folded away.
            setMore(true);
          },
        },
      )
      .then(correction.done, () => undefined);
  };
  const nameOf = (id: string | null) => read.parties.flatMap((x) => x.people).find((x) => x.id === id)?.name;
  const stands = useStands<MessageDraft>(correction, {
    what: { label: f.what, said: now.what },
    to: { label: f.whom, said: of && audienceName(of) },
    often: { label: f.often, said: of && oftenOf(locale, m, of.frequency) },
    owner: { label: f.who, said: nameOf(now.owner) ?? null },
    kind: { label: f.kind, said: now.kind && p.communication.kinds[now.kind] },
    purpose: { label: f.why, said: now.purpose.trim() },
    channel: { label: f.how, said: now.channel.trim() },
    language: { label: f.language, said: now.language && p.communication.languages[now.language] },
    duty: { label: f.answers, said: read.duties.find((d) => d.id === now.duty)?.words ?? null },
    sharing: { label: f.sharing, said: p.sharing[now.sharing] },
  });
  const parties = [...read.parties].sort((a, b) => Number(outside(b)) - Number(outside(a)));
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={of ? f.correct : f.add}
      about={of?.what}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={error} w={w} changed={stands.why} />
          <Go wide onPress={press} waiting={isPending}>
            {of ? f.save : f.add_}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        {of ? null : <Words tone="mute">{f.waits}</Words>}
        <Brought of={correction} changed={correction.clashes.length > 0} />
        <View>
          <Field kind="lines" label={f.what} value={what} onChange={(v) => set({ what: v.slice(0, 300) })} focused={!of} error={tried && !what.trim() ? f.whatMissing : null} help={stands.help('what')} />
          {stands.under('what', true)}
        </View>
        <Asks label={f.whom} under={whom.party === GROUP ? null : stands.under('to')}>
          <Answers label={f.whom} answers={[...parties.map((x) => ({ id: x.id, words: isolateName(locale, x.name) })), { id: GROUP, words: f.group }]} chosen={whom.party} onAnswer={(party) => set({ to: { ...whom, party } })} />
        </Asks>
        {whom.party === GROUP ? (
          <View>
            <Field label={f.groupName} value={whom.group} onChange={(v) => set({ to: { ...whom, group: v.slice(0, 200) } })} help={stands.help('to')} />
            {stands.under('to', true)}
          </View>
        ) : null}
        <Asks label={f.kind} under={stands.under('kind')}>
          <Answers label={f.kind} answers={COMMUNICATION_KINDS.map((id) => ({ id, words: p.communication.kinds[id] }))} chosen={draft.kind} onAnswer={(kind) => set({ kind })} />
        </Asks>
        <Asks label={f.often} under={often.every === 'own' ? null : stands.under('often')}>
          <Answers label={f.often} answers={EVERY.map((id) => ({ id, words: f.every[id] }))} chosen={often.every} onAnswer={(every) => set({ often: { ...often, every } })} />
        </Asks>
        {often.every === 'own' ? (
          <View>
            <Field label={f.ownOften} value={often.words} onChange={(v) => set({ often: { ...often, words: v.slice(0, 200) } })} help={stands.help('often')} />
            {stands.under('often', true)}
          </View>
        ) : null}
        <Asks label={f.who} under={stands.under('owner')}>
          <WhoPick label={f.who} people={ownersOf(read.parties)} chosen={draft.owner} onChoose={(owner) => set({ owner })} others={w.others} />
        </Asks>
        <View style={{ gap: 20 }}>
          <View style={{ alignItems: 'flex-start' }}>
            <Act onPress={() => setMore(!more)} opens={{ id: 'message-more', open: more }}>
              {f.more}
            </Act>
          </View>
          {more ? (
            <View id="message-more" style={{ gap: 20 }}>
              <View>
                <Field kind="lines" label={f.why} value={draft.purpose} onChange={(v) => set({ purpose: v.slice(0, 600) })} help={stands.help('purpose')} />
                {stands.under('purpose', true)}
              </View>
              <View>
                <Field label={f.how} value={draft.channel} onChange={(v) => set({ channel: v.slice(0, 200) })} help={stands.help('channel')} />
                {stands.under('channel', true)}
              </View>
              <Asks label={f.language} under={stands.under('language')}>
                <Answers label={f.language} answers={(['en', 'ar'] as const).map((id) => ({ id, words: p.communication.languages[id] }))} chosen={draft.language} onAnswer={(language) => set({ language })} />
              </Asks>
              {read.duties.length ? (
                <View>
                  <PickField label={f.answers} groups={[[{ id: NONE, words: f.noDuty }], read.duties.map((d) => ({ id: d.id, words: d.words, record: true }))]} chosen={draft.duty ?? NONE} onChoose={(id) => set({ duty: id === NONE ? null : id })} />
                  {stands.under('duty')}
                </View>
              ) : null}
              <Asks label={f.sharing} under={stands.under('sharing')}>
                <Answers label={f.sharing} answers={(['internal', 'external_safe'] as const).map((id) => ({ id, words: p.sharing[id] }))} chosen={draft.sharing} onAnswer={(sharing) => set({ sharing })} />
              </Asks>
            </View>
          ) : null}
        </View>
      </View>
    </Panel>
  );
}
