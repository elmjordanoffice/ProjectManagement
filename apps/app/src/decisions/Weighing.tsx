/** Adding to what there is to choose between: an option of one's own, or Deputy's, which it lists and never recommends. */
import { useState } from 'react';
import { View } from 'react-native';
import { deputyDoneWords, keptDroppedText, type DecisionPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, Field, Go, Panel, useEnded, useLook, useTell, Words } from '../kit';
import { ByDeputy } from '../registers/log/Part';
import { useTurn } from '../state/goOn';
import { Refused } from './parts';
import type { DecisionActs, DecisionRead } from './useDecision';

/** The most options a decision holds. */
const MOST = 8;

export function Weighing({ read, acts, w }: { read: DecisionRead; acts: DecisionActs; w: DecisionPageWords }) {
  const { locale, m } = useLook();
  const [writing, setWriting] = useState(false);
  const turn = useTurn(writing, setWriting);
  const { decision, deputy, options, ask, canManage } = read.of;
  const wrote = options.filter((o) => o.origin === 'deputy').length;
  useEnded(!!deputy?.running, deputy?.failed ? w.deputy.failed : deputyDoneWords(locale).options(wrote));
  // A question that was sent, or that asks for an approval, has its answers already; a slip's and a request's are Almodeer's own.
  if (!canManage || decision.status !== 'open' || decision.kind !== 'general' || ask?.askedAt || (ask && ask.asks !== 'decide')) return null;
  const { askDeputy } = acts;
  return (
    <View style={{ marginTop: 8, gap: 8 }}>
      {options.length < MOST || deputy?.available ? (
        <Acts>
          {options.length < MOST ? (
            <Act small onPress={() => setWriting(true)}>
              {options.length ? w.another : w.option.first}
            </Act>
          ) : null}
          {deputy?.available && !deputy.running ? (
            <Act small onPress={() => askDeputy.mutate()} waiting={askDeputy.isPending} landing="deputy">
              {wrote ? w.deputy.again : w.deputy.ask}
            </Act>
          ) : null}
        </Acts>
      ) : null}
      {deputy?.running ? (
        <View role="status" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ByDeputy size={12} />
          <Words as="note">{w.deputy.busy}</Words>
        </View>
      ) : deputy?.failed ? (
        <Words as="note">{w.deputy.failed}</Words>
      ) : null}
      <Refused error={askDeputy.error} />
      {deputy?.questions.length ? (
        <View style={{ marginTop: 8, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ByDeputy size={12} />
            <Words as="note" weight="600" heading={2}>
              {w.deputy.first}
            </Words>
          </View>
          <View role="list" style={{ gap: 4 }}>
            {deputy.questions.map((q) => (
              <View key={q} role="listitem">
                <Words record="whole">{q}</Words>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {deputy?.kept !== null && deputy?.kept !== undefined ? (
        <Words as="note" tone="mute">
          {[keptDroppedText(locale, deputy.kept, deputy.dropped ?? 0), m.money.decisions.deputyNever, ...(deputy.handWritten ? [m.drafting.handWritten] : [])].map((x) => x.replace(/[.]$/, '')).join('. ')}.
        </Words>
      ) : null}
      {writing ? <OptionPanel of={read.of.decision} acts={acts} w={w} onClose={() => turn(false)} /> : null}
    </View>
  );
}

function OptionPanel({ of, acts, w, onClose }: { of: DecisionRead['of']['decision']; acts: DecisionActs; w: DecisionPageWords; onClose: () => void }) {
  const tell = useTell();
  const form = useForm('decisionOption', of.id, { label: '', then: '' });
  const { label, then } = form.written;
  const add = () => label.trim() && void acts.addOption.mutateAsync({ label: label.trim(), consequence: then.trim() || null }, { onSuccess: () => (tell(label.trim()), onClose()) }).then(form.letGo, () => undefined);
  return (
    <Panel
      open
      onClose={onClose}
      title={w.option.title}
      about={of.question}
      foot={
        <View style={{ gap: 10 }}>
          <Refused error={acts.addOption.error} />
          <Go wide onPress={add} waiting={acts.addOption.isPending} notYet={label.trim() ? null : w.option.missing}>
            {w.option.add}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 20, paddingBottom: 12 }}>
        <Brought of={form} />
        <Field kind="lines" label={w.option.words} value={label} onChange={(v) => form.set({ label: v.slice(0, 500) })} focused />
        <Field kind="lines" label={w.option.then} value={then} onChange={(v) => form.set({ then: v.slice(0, 1000) })} help={w.optional} />
      </View>
    </Panel>
  );
}
