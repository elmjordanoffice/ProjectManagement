import { View } from 'react-native';
import type { Matter } from '@almodeer/domain';
import { OptionRows, useDecisionWords } from '../../decisions/parts';
import { useDecision } from '../../decisions/useDecision';
import { Face } from '../../drawings';
import { Act, Acts, Facts, Go, Loading, NotLoaded, NotSaved, Panel, Row, Rows, useLook, Words, type SecondProps } from '../../kit';
import { faceOf } from '../faces';
import { useDayPage } from '../day';
import { reminding } from '../hand/done';
import { RecordTile, type Placed } from './Record';

type SponsorMatter = Extract<Matter, { kind: 'sponsor' }>;

/** Reminding whoever was asked, which can be done once a day: null once it was. */
function useRemind({ key, decision: { decisionId } }: SponsorMatter): SecondProps | null {
  const { acts, say, visit } = useDayPage();
  const asked = reminding(key);
  const { did, busy } = visit.of(asked);
  if (did) return null;
  return { onPress: () => void visit.act(asked, async () => ({ words: say.matter.reminded, still: true, undo: await acts.remind(decisionId) })), waiting: busy, landing: asked, children: say.matter.remind };
}

/** What the sponsor was asked and hasn't answered: they are reminded where it stands, and what they were asked is read over the page. */
export function SponsorTile({ matter, place }: { matter: SponsorMatter; place: Placed }) {
  const { open, over, say, visit } = useDayPage();
  const remind = useRemind(matter);
  const reminded = visit.of(reminding(matter.key));
  const inPanel = over !== null && typeof over === 'object' && 'asked' in over;
  return (
    <RecordTile
      matter={matter}
      place={place}
      acts={remind ? [remind] : []}
      record={{ onPress: () => open({ asked: matter.key }), words: say.matter.openDecision }}
      error={visit.of(matter.key).error ?? (inPanel ? null : reminded.error)}
      told={reminded.did?.words}
    />
  );
}

const COMING = [{ kind: 'title' }, { kind: 'rows', count: 3 }] as const;

/** What was asked, who has it and since when, and what each answer leads to. */
export function AskedPanel({ matter }: { matter: SponsorMatter }) {
  const { layout } = useLook();
  const { go, hand, me, say, shut, today, visit } = useDayPage();
  const w = useDecisionWords(today);
  const { decisionId, question } = matter.decision;
  const { read, error, retry } = useDecision(decisionId);
  const remind = useRemind(matter);
  const reminded = visit.of(reminding(matter.key));
  const ask = read?.of.ask;
  return (
    <Panel
      open
      onClose={shut}
      title={question}
      named
      foot={
        <>
          <Acts>
            {remind ? (
              <Go wide={layout === 'phone'} {...remind}>
                {ask ? w.remindOf(ask.person.name) : say.matter.remind}
              </Go>
            ) : null}
            <Act {...go({ href: `/run/decisions/${decisionId}` })}>{hand.decision.page}</Act>
          </Acts>
          {reminded.error ? <NotSaved error={reminded.error} /> : null}
        </>
      }
    >
      {read && ask ? (
        <View style={{ gap: 14 }}>
          <Rows>
            <Row
              face={<Face {...faceOf({ name: ask.person.name, side: 'internal' }, me)} size="medium" />}
              name={<Words weight="500">{w.withName(ask.person.name)}</Words>}
              note={<Facts of={[w.sinceOf({ me: ask.askedByMe, name: ask.askedBy }, ask.askedOn ?? read.of.decision.raisedOn), ask.remindedOn && w.remindedOf(ask.remindedOn)]} />}
            />
          </Rows>
          {read.of.options.length ? <OptionRows read={read} options={read.of.options} w={w} /> : null}
        </View>
      ) : error ? (
        <NotLoaded error={error} onRetry={retry} />
      ) : (
        <Loading blocks={COMING} />
      )}
    </Panel>
  );
}
