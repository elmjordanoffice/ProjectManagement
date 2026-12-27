/**
 * A lesson of another project made into a risk of this one: what may happen here, in the manager's words, and what to do about
 * it, which is the lesson's advice until it is changed. What happened there stays with the lesson, which the risk names.
 */
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { ENTRY_WORDS } from '@almodeer/domain';
import { interpolate, isolateName, knowledgePageWords, riskPageWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Acts, Field, Go, NotSaved, Panel, useLook, Words } from '../../kit';
import { useTRPCClient } from '../../lib/trpc';
import { useRefreshKnowledge } from '../data';
import { sameTitle } from './ways';

export interface RiskPanelProps {
  of: { lessonId: string; title: string; nextTime: string | null; projectName: string };
  /** The project it becomes a risk of. */
  projectId: string;
  onClose: () => void;
  onMade: (riskId: string) => void;
}

export function RiskPanel({ of, projectId, onClose, onMade }: RiskPanelProps) {
  const { locale } = useLook();
  const words = knowledgePageWords(locale);
  const w = words.risk;
  const { panel, record } = riskPageWords(locale, '');
  const { lessons } = useTRPCClient();
  const refresh = useRefreshKnowledge();
  const form = useForm('lessonRisk', `${projectId} ${of.lessonId}`, { title: interpolate(w.starts, { title: of.title }).slice(0, ENTRY_WORDS.title), response: of.nextTime ?? '' });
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
  return (
    <Panel
      open
      fills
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
      <View style={{ marginTop: 24, gap: 22 }}>
        <Brought of={form} />
        <Field kind="lines" focused label={panel.first.risk} value={title} onChange={(x) => form.set({ title: x.slice(0, ENTRY_WORDS.title) })} />
        <Field kind="lines" label={panel.response} value={response} onChange={(x) => form.set({ response: x.slice(0, ENTRY_WORDS.text) })} />
      </View>
    </Panel>
  );
}
