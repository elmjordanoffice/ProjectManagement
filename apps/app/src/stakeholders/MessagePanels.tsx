import { useState } from 'react';
import { View } from 'react-native';
import { COMMUNICATION_KINDS, type CommunicationKind, type Sharing } from '@almodeer/domain';
import { isolateName, type Locale, type StakeholderPageWords } from '@almodeer/i18n';
import { Act, Answers, Field, Go, Panel, PickField, useLook, Words } from '../kit';
import type { Item } from '../registers/data';
import { ownersOf } from '../registers/log/pick';
import { Drafted } from '../registers/log/Part';
import { WhoPick } from '../registers/log/WhoPick';
import { useDraft } from '../task/drafts';
import { Asks, Confirms, Refused, Said, Ways } from './panelParts';
import type { StakeActs, StakesRead } from './useStakes';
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

const EVERY = ['week', 'two', 'month', 'own'] as const;
type Every = (typeof EVERY)[number];
const NONE = 'none';
const GROUP = 'group';

/** Plans a message, or corrects one. It is for a party of the project or for a group named in words, and nothing is sent by it. */
export function MessageForm({ of, to, read, w, acts, onClose, onDone }: Base & { of: Item | null; /** The party it is planned for. */ to: string | null; onDone: () => void }) {
  const { locale, m } = useLook();
  const p = m.registerPages;
  const f = w.message;
  const words = { week: f.every.week, two: f.every.two, month: f.every.month } as const;
  const known = (EVERY.slice(0, 3) as Exclude<Every, 'own'>[]).find((id) => of?.frequency && oftenOf(locale, m, of.frequency) === words[id]);
  const [typed, setTyped] = useDraft('message:new');
  const [what, setWhat] = useState(of?.what ?? typed);
  const [whom, setWhom] = useState<string | null>(of ? (of.audiencePartyId ?? (of.audienceGroup ? GROUP : null)) : to);
  const [group, setGroup] = useState(of?.audienceGroup ?? '');
  const [every, setEvery] = useState<Every | null>(known ?? (of?.frequency ? 'own' : null));
  const [often, setOften] = useState(known ? '' : (of?.frequency ?? ''));
  const [owner, setOwner] = useState<string | null>(of?.owner?.id ?? null);
  const [kind, setKind] = useState<CommunicationKind | null>(of?.kind ?? null);
  const [purpose, setPurpose] = useState(of?.purpose ?? '');
  const [channel, setChannel] = useState(of?.channel ?? '');
  const [language, setLanguage] = useState<Locale | null>(of?.language ?? null);
  const [duty, setDuty] = useState<string>(of ? (read.dutyOf(of) ?? NONE) : NONE);
  const [sharing, setSharing] = useState<Sharing>(of?.sharing ?? 'internal');
  const [more, setMore] = useState(!!of);
  const [tried, setTried] = useState(false);
  const { plan } = acts;
  const text = (v: string) => v.trim() || null;
  const type = (v: string) => {
    setWhat(v.slice(0, 300));
    if (!of) setTyped(v.slice(0, 300));
  };
  const press = () => {
    setTried(true);
    if (!what.trim() || plan.isPending) return;
    plan.mutate(
      {
        of,
        item: {
          what: what.trim(),
          audiencePartyId: whom && whom !== GROUP ? whom : null,
          audienceGroup: whom === GROUP ? text(group) : null,
          purpose: text(purpose),
          // What was written stays as it was written while its rhythm is the same.
          frequency: every === 'own' ? text(often) : every ? (every === known ? of!.frequency : words[every]) : null,
          channel: text(channel),
          ownerPersonId: owner,
          namedPersonIds: of ? of.named.map((n) => n.id) : [],
          kind,
          language,
          obligationFactId: duty === NONE ? null : duty,
          sharing,
        },
      },
      { onSuccess: () => (setTyped(''), onDone()) },
    );
  };
  const parties = [...read.parties].sort((a, b) => Number(outside(b)) - Number(outside(a)));
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={of ? f.correct : f.add}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={plan.error} w={w} />
          <Go wide onPress={press} waiting={plan.isPending}>
            {of ? f.save : f.add_}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 24, paddingBottom: 12 }}>
        {of ? null : <Words tone="mute">{f.waits}</Words>}
        <Field kind="lines" label={f.what} value={what} onChange={type} focused={!of} error={tried && !what.trim() ? f.whatMissing : null} />
        <Asks label={f.whom}>
          <Answers label={f.whom} answers={[...parties.map((x) => ({ id: x.id, words: isolateName(locale, x.name) })), { id: GROUP, words: f.group }]} chosen={whom} onAnswer={setWhom} />
        </Asks>
        {whom === GROUP ? <Field label={f.groupName} value={group} onChange={(v) => setGroup(v.slice(0, 200))} /> : null}
        <Asks label={f.kind}>
          <Answers label={f.kind} answers={COMMUNICATION_KINDS.map((id) => ({ id, words: p.communication.kinds[id] }))} chosen={kind} onAnswer={setKind} />
        </Asks>
        <Asks label={f.often}>
          <Answers label={f.often} answers={EVERY.map((id) => ({ id, words: f.every[id] }))} chosen={every} onAnswer={setEvery} />
        </Asks>
        {every === 'own' ? <Field label={f.ownOften} value={often} onChange={(v) => setOften(v.slice(0, 200))} /> : null}
        <Asks label={f.who}>
          <WhoPick label={f.who} people={ownersOf(read.parties)} chosen={owner} onChoose={setOwner} others={w.others} />
        </Asks>
        <View style={{ gap: 20 }}>
          <View style={{ alignItems: 'flex-start' }}>
            <Act onPress={() => setMore(!more)} opens={{ id: 'message-more', open: more }}>
              {f.more}
            </Act>
          </View>
          {more ? (
            <View id="message-more" style={{ gap: 20 }}>
              <Field kind="lines" label={f.why} value={purpose} onChange={(v) => setPurpose(v.slice(0, 600))} />
              <Field label={f.how} value={channel} onChange={(v) => setChannel(v.slice(0, 200))} />
              <Asks label={f.language}>
                <Answers label={f.language} answers={(['en', 'ar'] as const).map((id) => ({ id, words: p.communication.languages[id] }))} chosen={language} onAnswer={setLanguage} />
              </Asks>
              {read.duties.length ? <PickField label={f.answers} groups={[[{ id: NONE, words: f.noDuty }], read.duties.map((d) => ({ id: d.id, words: d.words, record: true }))]} chosen={duty} onChoose={setDuty} /> : null}
              <Asks label={f.sharing}>
                <Answers label={f.sharing} answers={(['internal', 'external_safe'] as const).map((id) => ({ id, words: p.sharing[id] }))} chosen={sharing} onAnswer={setSharing} />
              </Asks>
            </View>
          ) : null}
        </View>
      </View>
    </Panel>
  );
}
