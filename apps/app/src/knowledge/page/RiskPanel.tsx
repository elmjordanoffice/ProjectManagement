/**
 * A lesson of another project made into a risk of this one: what may happen here, in the manager's words, and what to do about
 * it, which is the lesson's advice until it is changed. What happened there stays with the lesson, which the risk names. Where
 * a risk of this project speaks of it already, the advice can go to that one instead of a second.
 */
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { ENTRY_WORDS } from '@almodeer/domain';
import { interpolate, isolateName, knowledgePageWords, pluralise, riskPageWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Act, Acts, Field, Go, NotSaved, Panel, Row, Rows, useLook, Words, type PanelProps } from '../../kit';
import { useTRPCClient } from '../../lib/trpc';
import { useRefreshKnowledge } from '../data';
import { useAddAdvice } from './useOfferSteps';
import { sameTitle, type Touch } from './ways';

/** The most risks that are named before a new one. */
const HERE = 3;

export interface RiskPanelProps {
  /** `touches`: the records of the project that the lesson speaks of, where the page knows them. */
  of: { lessonId: string; title: string; nextTime: string | null; projectName: string; touches?: readonly Touch[] | undefined };
  /** The project it becomes a risk of. */
  projectId: string;
  /** The way back to the panel whose place it took. */
  back?: PanelProps['back'];
  onClose: () => void;
  onMade: (riskId: string) => void;
  /** Its advice went to a risk that was here already. */
  onAdded?: () => void;
}

export function RiskPanel({ of, projectId, back, onClose, onMade, onAdded }: RiskPanelProps) {
  const { locale } = useLook();
  const words = knowledgePageWords(locale);
  const w = words.risk;
  const { panel, record } = riskPageWords(locale, '');
  const { lessons } = useTRPCClient();
  const refresh = useRefreshKnowledge();
  // What is written into a field is only what somebody could have typed there, without the marks that turn a sentence's parts.
  const starts = w.starts.replace('{title}', () => of.title);
  const form = useForm('lessonRisk', `${projectId} ${of.lessonId}`, { title: starts.slice(0, ENTRY_WORDS.title), response: of.nextTime ?? '' });
  const { title, response } = form.written;
  const make = useMutation({
    meta: { saysWhy: true },
    mutationFn: () => lessons.makeRisk.mutate({ projectId, lessonId: of.lessonId, title: title.trim(), response: response.trim() }),
    onSuccess: async ({ riskId }) => {
      form.letGo();
      onMade(riskId);
      await refresh();
    },
  });
  // The lesson's own words say what happened in another project, not what may happen in this one.
  const lacks = !title.trim() || sameTitle(title, of.title) ? w.needs : null;
  const here = (of.touches ?? []).filter((t) => t.kind === 'risk').slice(0, HERE);
  return (
    <Panel
      open
      fills
      back={back}
      onClose={onClose}
      title={words.makeRisk}
      foot={
        <>
          <Acts>
            <Go waiting={make.isPending} notYet={lacks} onPress={() => make.mutate()}>
              {panel.add.risk}
            </Go>
          </Acts>
          {make.error ? <NotSaved error={make.error} /> : null}
        </>
      }
    >
      <Words as="note" tone="mute">
        {interpolate(record.lesson, { project: isolateName(locale, of.projectName) })}
      </Words>
      <Words record="whole">{of.title}</Words>
      {onAdded && of.nextTime && here.length ? <Here risks={here} lessonId={of.lessonId} projectId={projectId} advice={of.nextTime.trim()} onAdded={onAdded} /> : null}
      <View style={{ marginTop: 24, gap: 22 }}>
        <Brought of={form} />
        <Field kind="lines" focused label={panel.first.risk} value={title} onChange={(x) => form.set({ title: x.slice(0, ENTRY_WORDS.title) })} />
        <Field kind="lines" label={panel.response} value={response} onChange={(x) => form.set({ response: x.slice(0, ENTRY_WORDS.text) })} />
      </View>
    </Panel>
  );
}

/** The risks of this project that speak of it already, each with the press that puts the lesson's advice there. */
function Here({ risks, lessonId, projectId, advice, onAdded }: { risks: readonly Touch[]; lessonId: string; projectId: string; advice: string; onAdded: () => void }) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale).risk;
  const add = useAddAdvice(lessonId, projectId, advice, onAdded);
  const label = pluralise(locale, w.here, risks.length);
  return (
    <View style={{ marginTop: 24, gap: 6 }}>
      <Words as="note" weight="600">
        {label}
      </Words>
      <Rows label={label}>
        {risks.map((risk) => (
          <Row
            key={risk.entryId}
            plain
            name={risk.title}
            acts={
              <Act small said={interpolate(w.addToSaid, { title: isolateName(locale, risk.title) })} waiting={add.isPending && add.variables === risk.entryId} onPress={() => !add.isPending && add.mutate(risk.entryId)}>
                {w.addTo}
              </Act>
            }
          />
        ))}
      </Rows>
      {add.error ? <NotSaved error={add.error} /> : null}
      <Words as="note" weight="600" style={{ marginTop: 18 }}>
        {w.orNew}
      </Words>
    </View>
  );
}
