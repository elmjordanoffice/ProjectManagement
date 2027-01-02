import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { Act, Acts, Choices, Field, Go, LeadFoot, LeadLine, Loading, NotLoaded, NotSaved, Panel, Second, Third, Tile, useLook, Words } from '../../kit';
import { UNDECIDED, WHY_MOST } from '../../decisions/draft';
import { Refused } from '../../decisions/parts';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { useTRPC } from '../../lib/trpc';
import type { DecisionPage } from '../../money/data';
import { optionConsequence, optionLabel } from '../../money/decisionWords';
import { faceOf } from '../faces';
import { useDayPage } from '../day';
import { HandEnds, HandSays, NextTile } from '../hand/Parts';
import { leaving } from '../leave';

type DecisionMatter = Extract<Matter, { kind: 'decision' }>;

const hrefOf = (id: string) => `/run/decisions/${id}`;

function useRead(id: string) {
  const { projectId } = useDayPage();
  return useQuery(useTRPC().decisions.get.queryOptions({ projectId, id }));
}

/** Whether it is made here: by whoever decides it, between options that say all there is to choose. A client's request and a date that moves are decided on their own page. */
const isMadeHere = ({ canDecide, decision, options }: DecisionPage) => canDecide && decision.kind === 'general' && options.length > 0;

/** A decision the reader has to make: what is asked, what there is to choose from and by when. It is made in a panel over the page. */
export function DecisionLead({ matter }: { matter: DecisionMatter }) {
  const { layout, locale } = useLook();
  const { acts, go, hand, me, open, over, say, visit } = useDayPage();
  const { decisionId, question, decideBy } = matter.decision;
  const read = useRead(decisionId);
  const phone = layout === 'phone';
  const { busy, error } = visit.of(matter.key);
  const by = decideBy ? hand.byDay(decideBy) : null;
  const options = read.data?.options ?? [];
  const asked = (read.data?.decision.involved ?? []).filter((p) => p.name !== me);
  const page = go({ href: hrefOf(decisionId) });
  const here = !read.data || isMadeHere(read.data);
  const leave = leaving(matter, { acts, say });
  const deciding = over !== null && typeof over === 'object' && 'decide' in over;
  return (
    <Tile tone="lead" size="lead">
      <HandSays>
        <LeadLine {...hand.toDecide(decideBy)} open={here && !phone ? { words: say.matter.openDecision, ...page } : undefined} />
        <Words as="name" record="whole" heading={3} balance style={{ marginTop: phone ? 14 : 22 }}>
          {question}
        </Words>
        {options.length ? (
          <Words as="note" tone="mute" style={{ marginTop: 6 }}>
            {options.map((o) => optionLabel(locale, o)).join(' · ')}
          </Words>
        ) : null}
        {by ? (
          <Words weight="600" tone={by.late ? 'lateInk' : 'ink'} style={{ marginTop: 6 }}>
            {by.words}
          </Words>
        ) : null}
      </HandSays>
      {/* What the decision itself was refused with stands in its panel. */}
      {error && !deciding ? <NotSaved error={error} /> : null}
      <LeadFoot behind={asked.length ? { people: asked.map((p) => faceOf({ name: p.name, side: 'internal' }, me)), more: 0, words: hand.asked(asked.map((p) => p.name)) } : undefined}>
        <Go arrow wide={phone} {...(here ? { onPress: () => open({ decide: decisionId }) } : page)}>
          {here ? hand.decision.decide : say.matter.openDecision}
        </Go>
        {here && phone ? (
          <Second wide {...page}>
            {say.matter.openDecision}
          </Second>
        ) : null}
        {leave ? <Third onPress={() => (busy ? undefined : void visit.act(matter.key, leave.does))}>{leave.words}</Third> : null}
      </LeadFoot>
      <HandEnds />
    </Tile>
  );
}

/** The same behind the thing in hand. */
export function DecisionTile({ matter, size }: { matter: DecisionMatter; size: TileSize }) {
  const { locale } = useLook();
  const { hand } = useDayPage();
  const { decisionId, question, decideBy } = matter.decision;
  const options = useRead(decisionId).data?.options ?? [];
  return (
    <NextTile of={matter.key} size={size} name={hand.decision.toMake} what={question} choices={options.map((o) => optionLabel(locale, o))} on={decideBy} by={decideBy && hand.byDay(decideBy).words} does={hand.decision.decide} />
  );
}

/** What each option leads to, why it is the one, and who can read that, before the press that decides. Once it is kept it stands. */
export function DecidePanel({ id }: { id: string }) {
  const { m } = useLook();
  const { go, hand, say, shut } = useDayPage();
  const read = useRead(id);
  if (read.data && isMadeHere(read.data)) return <Deciding of={read.data} />;
  return (
    <Panel open onClose={shut} title={read.data?.decision.question ?? say.matter.openDecision} named={!!read.data}>
      {read.data ? (
        <>
          <Words>{read.data.decision.status === 'decided' ? m.money.errors.alreadyDecided : read.data.decision.status === 'closed' ? m.money.errors.workDone : read.data.ask?.askedAt ? m.money.errors.askedOfSponsor : hand.decision.toMake}</Words>
          <Act {...go({ href: hrefOf(id) })}>{say.matter.openDecision}</Act>
        </>
      ) : read.isError ? (
        <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'rows', count: 3 }]} />
      )}
    </Panel>
  );
}

function Deciding({ of: { decision, options, readers } }: { of: DecisionPage }) {
  const { layout, locale } = useLook();
  const { acts, hand, shut, visit } = useDayPage();
  const form = useForm('decisionReason', decision.id, UNDECIDED);
  const { why, agreed, look } = form.written;
  // What was chosen before may be an option no more.
  const chosen = options.find((o) => o.id === form.written.chosen) ?? null;
  const key = visit.shown.find((one) => one.kind === 'decision' && one.decision.decisionId === decision.id)?.key ?? `decision:${decision.id}`;
  const { busy, error } = visit.of(key);
  const missing = !chosen ? hand.decision.first : why.trim() ? undefined : hand.decision.whyFirst;
  const decide = () => {
    if (!chosen || missing) return;
    const words = hand.decided(optionLabel(locale, chosen));
    // The panel holds what was written until the server has it.
    void visit.act(key, async () => {
      await acts.settle({ id: decision.id, version: decision.version, optionId: chosen.id, reason: why.trim(), agreedWith: agreed, lookBackOn: look, language: locale });
      form.letGo();
      shut();
      return { words };
    });
  };
  return (
    <Panel
      open
      onClose={shut}
      title={decision.question}
      named
      fills
      foot={
        <>
          <Acts>
            <Go wide={layout === 'phone'} onPress={decide} waiting={busy} notYet={missing}>
              {chosen ? hand.deciding(optionLabel(locale, chosen)) : hand.decision.decide}
            </Go>
          </Acts>
          <Refused error={error} />
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Brought of={form} />
        <Choices label={decision.question} whole chosen={chosen?.id ?? null} onChoose={(one) => form.set({ chosen: one })} choices={options.map((o) => ({ id: o.id, words: optionLabel(locale, o), note: optionConsequence(locale, o) }))} />
        <Field label={hand.decision.why} value={why} onChange={(next) => form.set({ why: next.slice(0, WHY_MOST) })} />
        <Words as="note" tone="mute">
          {hand.readers(readers)}
        </Words>
      </View>
    </Panel>
  );
}
